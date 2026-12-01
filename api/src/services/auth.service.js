const bcrypt = require("bcryptjs");
const { pool, withTransaction } = require("../config/db");
const { ROLES } = require("../config/constants");
const userRepository = require("../repositories/user.repository");
const venueOwnerRepository = require("../repositories/venueOwner.repository");
const refreshTokenRepository = require("../repositories/refreshToken.repository");
const tokenService = require("./token.service");
const emailVerification = require("./emailVerification.service");
const emailVerificationRepository = require("../repositories/emailVerification.repository");
const PG = require("../utils/pgErrors");
const { AppError, conflict, unauthorized, forbidden } = require("../utils/AppError");

const SALT_ROUNDS = 10;

// compared against when the email doesn't exist, so a wrong email takes as
// long as a wrong password and attackers can't tell which emails are registered
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", SALT_ROUNDS);

const invalidCredentials = () => unauthorized("Invalid email or password");

// Owners get their venue_owners profile attached; other roles get null.
const withOwnerProfile = async (user, db = pool) => ({
    ...user,
    ownerProfile: user.role === ROLES.OWNER ? (await venueOwnerRepository.findByUserId(user.id, db)) ?? null : null
});

// Creates the account and emails it a verification code. No session yet:
// the account works once the code is entered (verifyEmail).
// Answers { verificationRequired: true, email, emailSent }.
//
// An email that was signed up but never verified doesn't block anyone: that
// sign-up is replaced, so a stranger can't keep the real owner out.
const register = async ({ name, email, phone, password, role, companyName }) => {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    let created;
    try {
        // user + owner profile + code are saved together or not at all
        created = await withTransaction(async (client) => {
            const existing = await userRepository.findByEmailForUpdate(email, client);
            if (existing?.emailVerified) {
                throw conflict("An account with this email already exists. Sign in instead.");
            }
            if (existing) {
                await userRepository.removeUnverified(existing.id, client);
            }

            const user = await userRepository.create({ name, email, phone, passwordHash, role }, client);
            if (role === ROLES.OWNER) {
                await venueOwnerRepository.create({
                    userId: user.id,
                    companyName,
                    contactEmail: email,
                    contactPhone: phone
                }, client);
            }

            const code = await emailVerification.createCode(client, user.id);
            return { user, code };
        });
    } catch (error) {
        if (error.code === PG.UNIQUE_VIOLATION) {
            throw conflict("An account with this email already exists. Sign in instead.");
        }
        throw error;
    }

    // sent after saving: if sending fails the account is still there, and
    // the app offers "Resend code"
    let emailSent = true;
    try {
        await emailVerification.sendCode(created.user, created.code);
    } catch (error) {
        emailSent = false;
        console.error(`Couldn't send the verification email to ${email}: ${error.message}`);
    }
    return { verificationRequired: true, email, emailSent };
};

const login = async ({ email, password }) => {
    const found = await userRepository.findByEmailWithPassword(email);
    const passwordMatches = await bcrypt.compare(password, found?.passwordHash ?? DUMMY_HASH);

    if (!found || !passwordMatches) {
        throw invalidCredentials();
    }

    if (!found.isActive) {
        throw forbidden("This account has been disabled");
    }

    // only said after the right password, so it doesn't reveal which emails exist
    if (!found.emailVerified) {
        throw new AppError(403, "EMAIL_NOT_VERIFIED", "Please confirm your email first: enter the code we sent you.");
    }

    const { passwordHash, ...user } = found;
    const tokens = await tokenService.issueTokenPair(user);
    return { user: await withOwnerProfile(user), ...tokens };
};

const codeError = (status, code, message) => new AppError(status, code, message);

// Checks the code from the email. Right: the account is verified and signed in
// (answers like login). Wrong: one try fewer. The outcome is decided inside a
// transaction (the code row is locked) and errors are thrown after it commits,
// so a wrong guess is always counted.
const verifyEmail = async ({ email, code }) => {
    const outcome = await withTransaction(async (client) => {
        const user = await userRepository.findByEmailForUpdate(email, client);
        if (!user) {
            return { error: "wrong" }; // same answer as a wrong code: no hint which emails exist
        }
        if (user.emailVerified) {
            return { error: "already" };
        }

        const row = await emailVerificationRepository.findForUpdate(client, user.id);
        const check = emailVerification.checkCode(user.id, code, row);
        if (check.result === "wrong") {
            await emailVerificationRepository.countAttempt(client, user.id);
            return { error: "wrong", triesLeft: check.triesLeft };
        }
        if (check.result !== "ok") {
            return { error: check.result };
        }

        await userRepository.markEmailVerified(user.id, client);
        await emailVerificationRepository.remove(client, user.id);
        const tokens = await tokenService.issueTokenPair(user, client);
        return { user: { ...user, emailVerified: true }, tokens };
    });

    if (outcome.error === "already") {
        throw conflict("This email is already confirmed. You can sign in.");
    }
    if (outcome.error === "expired") {
        throw codeError(400, "CODE_EXPIRED", "This code has expired. Tap “Resend code” to get a new one.");
    }
    if (outcome.error === "locked") {
        throw codeError(429, "TOO_MANY_ATTEMPTS", "Too many wrong codes. Tap “Resend code” to get a new one.");
    }
    if (outcome.error === "wrong") {
        const left = outcome.triesLeft;
        throw codeError(400, "CODE_INVALID", left > 0
            ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.`
            : "That code isn't right. Tap “Resend code” to get a new one.");
    }

    return { user: await withOwnerProfile(outcome.user), ...outcome.tokens };
};

// Sends a new code to an account that isn't verified yet. Always answers the
// same way, whether or not the email has an account, so it can't be used to
// find out who signed up. At most one email a minute per account.
const resendCode = async ({ email }) => {
    const pending = await withTransaction(async (client) => {
        const user = await userRepository.findByEmailForUpdate(email, client);
        if (!user || user.emailVerified) {
            return null;
        }
        const sentAt = await emailVerificationRepository.findSentAt(user.id, client);
        if (emailVerification.secondsUntilResend(sentAt) > 0) {
            return null;
        }
        return { user, code: await emailVerification.createCode(client, user.id) };
    });

    if (pending) {
        try {
            await emailVerification.sendCode(pending.user, pending.code);
        } catch (error) {
            console.error(`Couldn't send the verification email to ${email}: ${error.message}`);
            throw codeError(502, "EMAIL_NOT_SENT", "We couldn't send the email right now. Please try again in a minute.");
        }
    }
    return {
        message: "If this email is waiting to be confirmed, a new code is on its way.",
        resendAfterSeconds: emailVerification.RESEND_COOLDOWN_SECONDS
    };
};

// Swaps a valid refresh token for a new pair. The old one is revoked (rotation).
// If a revoked token is used again it was probably stolen, so every session of
// that user is ended.
const refresh = async ({ refreshToken }) => {
    const tokenHash = tokenService.hashToken(refreshToken);

    const outcome = await withTransaction(async (client) => {
        const stored = await refreshTokenRepository.findByHashForUpdate(tokenHash, client);

        if (!stored) {
            return { error: "invalid" };
        }
        if (stored.revokedAt) {
            await refreshTokenRepository.revokeAllForUser(stored.userId, client);
            return { error: "reused" };
        }
        if (new Date(stored.expiresAt) <= new Date() || !stored.isActive) {
            return { error: "invalid" };
        }

        await refreshTokenRepository.revoke(stored.id, client);
        const user = { id: stored.userId, role: stored.role };
        return { tokens: await tokenService.issueTokenPair(user, client) };
    });

    // thrown after the transaction so the "revoke everything" above is committed
    if (outcome.error) {
        throw unauthorized("Your session has expired, please log in again");
    }

    return outcome.tokens;
};

const logout = async ({ refreshToken }) => {
    await refreshTokenRepository.revokeByHash(tokenService.hashToken(refreshToken));
};

const getCurrentUser = async (userId) => {
    const user = await userRepository.findById(userId);
    if (!user || !user.isActive) {
        throw unauthorized("Your account is no longer available");
    }
    return withOwnerProfile(user);
};

module.exports = {
    register,
    login,
    verifyEmail,
    resendCode,
    refresh,
    logout,
    getCurrentUser
};
