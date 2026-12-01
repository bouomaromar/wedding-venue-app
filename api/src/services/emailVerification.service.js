const crypto = require("crypto");
const env = require("../config/env");
const mail = require("../mail");
const templates = require("../mail/templates");
const emailVerificationRepository = require("../repositories/emailVerification.repository");

// Verification codes: a new account gets a 6-digit code by email and must
// enter it before it can sign in (auth.service.js: register, login, verifyEmail).
//
// - Codes are random (crypto.randomInt), live 15 minutes and allow 5 tries.
// - Only an HMAC of the code is stored (keyed with JWT_SECRET and tied to the
//   account), so a copy of the database doesn't reveal live codes.
// - A new code can be requested once a minute; asking again replaces the old one.

const CODE_TTL_MINUTES = 15;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;

const generateCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0");

const hashCode = (userId, code) =>
    crypto.createHmac("sha256", env.jwt.secret).update(`${userId}:${code}`).digest("hex");

// Same length hex strings compared in constant time, so timing can't reveal digits.
const codeMatches = (userId, code, storedHash) => {
    const given = Buffer.from(hashCode(userId, code), "hex");
    const stored = Buffer.from(storedHash, "hex");
    return given.length === stored.length && crypto.timingSafeEqual(given, stored);
};

// Creates and stores a new code for the account (inside the caller's
// transaction) and returns it, to send once the transaction has committed.
const createCode = async (db, userId) => {
    const code = generateCode();
    await emailVerificationRepository.save(db, {
        userId,
        codeHash: hashCode(userId, code),
        expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000)
    });
    return code;
};

const sendCode = (user, code) =>
    mail.send({ to: user.email, ...templates.verificationCode({ name: user.name, code, minutes: CODE_TTL_MINUTES }) });

// Seconds until another code may be sent (0 = now).
const secondsUntilResend = (sentAt, now = Date.now()) => {
    if (!sentAt) {
        return 0;
    }
    const waited = (now - new Date(sentAt).getTime()) / 1000;
    return Math.max(0, Math.ceil(RESEND_COOLDOWN_SECONDS - waited));
};

// What a guess means, given the stored code row (or none):
//   "ok" | "expired" | "locked" (too many tries) | "wrong" (with triesLeft)
const checkCode = (userId, code, row, now = Date.now()) => {
    if (!row || new Date(row.expiresAt).getTime() <= now) {
        return { result: "expired" };
    }
    if (row.attempts >= MAX_ATTEMPTS) {
        return { result: "locked" };
    }
    if (codeMatches(userId, code, row.codeHash)) {
        return { result: "ok" };
    }
    return { result: "wrong", triesLeft: MAX_ATTEMPTS - row.attempts - 1 };
};

module.exports = {
    CODE_TTL_MINUTES,
    MAX_ATTEMPTS,
    RESEND_COOLDOWN_SECONDS,
    generateCode,
    hashCode,
    createCode,
    sendCode,
    secondsUntilResend,
    checkCode
};
