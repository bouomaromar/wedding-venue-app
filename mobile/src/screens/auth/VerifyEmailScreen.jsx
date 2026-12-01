import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import Button from "../../components/Button";
import ErrorMessage from "../../components/ErrorMessage";
import FormLayout from "../../components/FormLayout";
import useAuth from "../../store/useAuth";
import { resendCode } from "../../api/authApi";
import { colors, radius, spacing, typography } from "../../theme";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60; // same as the API's cooldown

// New accounts confirm their email with the 6-digit code it was sent.
// Opened after signing up (route params: email, emailSent) or after signing in
// to an account that isn't confirmed yet (email, sendNewCode: a fresh code is
// sent, as the first may have expired). The right code signs the person in,
// and the navigator switches to their tabs by itself.
const VerifyEmailScreen = ({ route, navigation }) => {
    const { email, emailSent = true, sendNewCode = false } = route.params;
    const { verifyEmail } = useAuth();
    const [code, setCode] = useState("");
    const [error, setError] = useState(emailSent ? "" : "We couldn't send the email. Tap “Resend code” to try again.");
    const [notice, setNotice] = useState("");
    const [verifying, setVerifying] = useState(false);
    const [resending, setResending] = useState(false);
    const [waitSeconds, setWaitSeconds] = useState(emailSent && !sendNewCode ? RESEND_SECONDS : 0);
    const inputRef = useRef(null);

    // countdown before "Resend code" can be tapped again
    useEffect(() => {
        if (waitSeconds <= 0) {
            return undefined;
        }
        const timer = setTimeout(() => setWaitSeconds((seconds) => seconds - 1), 1000);
        return () => clearTimeout(timer);
    }, [waitSeconds]);

    const handleResend = useCallback(async () => {
        setResending(true);
        setError("");
        setNotice("");
        try {
            await resendCode(email);
            setNotice(`A new code is on its way to ${email}.`);
            setCode("");
            setWaitSeconds(RESEND_SECONDS);
        } catch (resendError) {
            setError(resendError.message);
        } finally {
            setResending(false);
        }
    }, [email]);

    // signing in to an unconfirmed account: send a fresh code right away
    const sentOnOpen = useRef(false);
    useEffect(() => {
        if (sendNewCode && !sentOnOpen.current) {
            sentOnOpen.current = true;
            handleResend();
        }
    }, [sendNewCode, handleResend]);

    const submit = async (value) => {
        if (value.length !== CODE_LENGTH || verifying) {
            return;
        }
        setVerifying(true);
        setError("");
        try {
            await verifyEmail(email, value);
            // signed in: the navigator replaces this screen
        } catch (verifyError) {
            setError(verifyError.message);
            setCode("");
            inputRef.current?.focus();
            setVerifying(false);
        }
    };

    const handleChange = (text) => {
        const digits = text.replace(/\D/g, "").slice(0, CODE_LENGTH);
        setCode(digits);
        setNotice("");
        if (digits.length === CODE_LENGTH) {
            submit(digits); // no need to tap Confirm
        }
    };

    return (
        <FormLayout>
            <Text style={typography.heading}>Check your email</Text>
            <Text style={styles.intro}>
                We sent a 6-digit code to <Text style={styles.email}>{email}</Text>. Enter it to finish creating your account.
            </Text>

            <TextInput
                ref={inputRef}
                value={code}
                onChangeText={handleChange}
                keyboardType="number-pad"
                maxLength={CODE_LENGTH}
                autoFocus
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                placeholder="••••••"
                placeholderTextColor={colors.border}
                editable={!verifying}
                accessibilityLabel="6-digit code from the email"
                style={styles.codeInput}
            />

            <ErrorMessage message={error} />
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}

            <Button
                title="Confirm"
                onPress={() => submit(code)}
                loading={verifying}
                disabled={code.length !== CODE_LENGTH}
            />
            <Button
                title={waitSeconds > 0 ? `Resend code in ${waitSeconds}s` : "Resend code"}
                variant="link"
                onPress={handleResend}
                disabled={waitSeconds > 0 || resending}
                style={styles.gap}
            />

            <View style={styles.help}>
                <Text style={styles.helpText}>
                    Can't find it? Check your spam folder. The code expires after 15 minutes.
                </Text>
                <Button title="Wrong email? Go back" variant="link" onPress={() => navigation.goBack()} />
            </View>
        </FormLayout>
    );
};

const styles = StyleSheet.create({
    intro: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.xl },
    email: { color: colors.text, fontWeight: "600" },
    codeInput: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        paddingVertical: spacing.md,
        fontSize: 32,
        fontWeight: "700",
        letterSpacing: 12,
        textAlign: "center",
        color: colors.text,
        marginBottom: spacing.lg
    },
    notice: { ...typography.caption, color: colors.success, textAlign: "center", marginBottom: spacing.md },
    gap: { marginTop: spacing.sm },
    help: { marginTop: spacing.xl, alignItems: "center" },
    helpText: { ...typography.caption, textAlign: "center", lineHeight: 19 }
});

export default VerifyEmailScreen;
