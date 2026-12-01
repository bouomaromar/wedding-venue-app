import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Button from "../../components/Button";
import ChipSelect from "../../components/ChipSelect";
import ErrorMessage from "../../components/ErrorMessage";
import FieldError from "../../components/FieldError";
import FormLayout from "../../components/FormLayout";
import MonthCalendar from "../../components/MonthCalendar";
import TextField from "../../components/TextField";
import useForm from "../../hooks/useForm";
import useAsyncAction from "../../hooks/useAsyncAction";
import useAuth from "../../store/useAuth";
import { sendBookingRequest } from "../../api/bookingApi";
import { formatDayLong, todayIso } from "../../utils/dates";
import { colors, formatPrice, radius, spacing, typography } from "../../theme";

// What the couple has in mind, sent to the venue's team. There's no calendar
// of booked dates: the team contacts the couple privately and arranges the rest.
// The checks mirror the API's (bookingRequest.validator.js) so mistakes show
// before sending; the API checks again.

const CONTACT_METHODS = [
    { id: "call", name: "Phone call" },
    { id: "whatsapp", name: "WhatsApp" },
    { id: "email", name: "Email" }
];
const METHOD_WORDS = { call: "a phone call", whatsapp: "WhatsApp", email: "email" };

const isWhole = (text, min, max) => /^\d+$/.test(text.trim()) && Number(text) >= min && Number(text) <= max;

const validate = (form) => {
    const errors = {};
    if (!form.eventDate) {
        errors.eventDate = "Pick your wedding date";
    }
    if (!isWhole(form.guestCount, 1, 10000)) {
        errors.guestCount = "Enter roughly how many guests (a whole number)";
    }
    if (!isWhole(form.budget, 1, 10000000)) {
        errors.budget = "Enter your budget in US dollars (a whole number)";
    }
    if (form.contactPhone.replace(/\D/g, "").length < 6 || !/^\+?[\d\s()-]+$/.test(form.contactPhone.trim())) {
        errors.contactPhone = "Enter a phone number the venue can reach you on";
    }
    return errors;
};

const BookingRequestScreen = ({ route, navigation }) => {
    const { venueId, venueName } = route.params;
    const { user } = useAuth();
    const { form, setForm, handleChange } = useForm({
        eventDate: "",
        guestCount: "",
        budget: "",
        contactPhone: user?.phone ?? "",
        contactMethod: "whatsapp",
        message: ""
    });
    const [errors, setErrors] = useState({});
    const [submitError, setSubmitError] = useState("");
    const [sent, setSent] = useState(null);
    const { run, pending } = useAsyncAction(setSubmitError);

    const change = (name) => (value) => {
        handleChange(name)(value);
        setErrors((previous) => ({ ...previous, [name]: undefined }));
    };

    const handleSubmit = () => {
        const found = validate(form);
        setErrors(found);
        if (Object.keys(found).length > 0) {
            setSubmitError("Please fix the fields marked in red.");
            return;
        }
        run(async () => {
            const request = await sendBookingRequest({
                venueId,
                eventDate: form.eventDate,
                guestCount: Number(form.guestCount),
                budget: Number(form.budget),
                contactPhone: form.contactPhone.trim(),
                contactMethod: form.contactMethod,
                message: form.message.trim() || undefined
            });
            setSent(request);
        });
    };

    if (sent) {
        return (
            <FormLayout>
                <View style={styles.success}>
                    <Ionicons name="checkmark-circle" size={56} color={colors.success} />
                    <Text style={[typography.heading, styles.center]}>Request sent</Text>
                    <Text style={[typography.body, styles.center]}>
                        {venueName}'s team will contact you by {METHOD_WORDS[sent.contactMethod]}
                        {sent.contactMethod === "email" ? "" : ` on ${sent.contactPhone}`} to talk about{" "}
                        {formatDayLong(sent.eventDate)}.
                    </Text>
                    <Text style={[typography.caption, styles.center]}>You can follow it in the Bookings tab.</Text>
                </View>
                <Button title="See my bookings" onPress={() => navigation.navigate("CoupleHome", { screen: "Bookings" })} />
                <Button title={`Back to ${venueName}`} variant="link" onPress={() => navigation.goBack()} style={styles.gap} />
            </FormLayout>
        );
    }

    return (
        <FormLayout>
            <Text style={typography.heading}>Request {venueName}</Text>
            <Text style={styles.intro}>
                Tell the venue what you have in mind. Their team will contact you privately to check the date and arrange the details.
            </Text>

            <Text style={styles.label}>Wedding date</Text>
            <MonthCalendar value={form.eventDate} onChange={change("eventDate")} minDate={todayIso()} />
            <Text style={[styles.picked, !form.eventDate && styles.pickedEmpty]}>
                {form.eventDate ? formatDayLong(form.eventDate) : "Tap a day to choose it"}
            </Text>
            <FieldError message={errors.eventDate} />

            <View style={styles.row}>
                <View style={styles.flex}>
                    <TextField
                        label="Guests"
                        value={form.guestCount}
                        onChangeText={change("guestCount")}
                        placeholder="e.g. 250"
                        keyboardType="number-pad"
                        maxLength={5}
                    />
                    <FieldError message={errors.guestCount} />
                </View>
                <View style={styles.flex}>
                    <TextField
                        label="Budget (USD)"
                        value={form.budget}
                        onChangeText={change("budget")}
                        placeholder="e.g. 30000"
                        keyboardType="number-pad"
                        maxLength={8}
                    />
                    <FieldError message={errors.budget} />
                </View>
            </View>
            {/^\d+$/.test(form.budget) && Number(form.budget) > 0 && (
                <Text style={styles.budgetEcho}>Budget: {formatPrice(Number(form.budget))}</Text>
            )}

            <TextField
                label="Your phone number"
                value={form.contactPhone}
                onChangeText={change("contactPhone")}
                placeholder="+961 3 123 456"
                keyboardType="phone-pad"
                autoComplete="tel"
                maxLength={30}
            />
            <FieldError message={errors.contactPhone} />

            <Text style={[styles.label, styles.spaced]}>How should they contact you?</Text>
            <ChipSelect options={CONTACT_METHODS} value={form.contactMethod} onChange={change("contactMethod")} />
            {form.contactMethod === "email" && <Text style={styles.hint}>They'll write to {user?.email}.</Text>}

            <TextField
                label="Anything else? (optional)"
                value={form.message}
                onChangeText={change("message")}
                placeholder="e.g. We'd love an outdoor ceremony at sunset"
                multiline
                maxLength={1000}
                style={styles.spaced}
            />

            <ErrorMessage message={submitError} />
            <Button title="Send request" onPress={handleSubmit} loading={pending} />
            <Text style={[styles.hint, styles.center]}>
                The venue sees your name, email, phone and these details, nothing else.
            </Text>
        </FormLayout>
    );
};

const styles = StyleSheet.create({
    intro: { ...typography.caption, lineHeight: 20, marginTop: spacing.xs, marginBottom: spacing.lg },
    label: { fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: spacing.xs },
    spaced: { marginTop: spacing.lg },
    picked: { fontSize: 15, fontWeight: "600", color: colors.primary, marginTop: spacing.sm, marginBottom: spacing.lg },
    pickedEmpty: { color: colors.textMuted, fontWeight: "400" },
    row: { flexDirection: "row", gap: spacing.md },
    flex: { flex: 1 },
    hint: { ...typography.caption, marginTop: spacing.xs },
    budgetEcho: { ...typography.caption, marginTop: -spacing.sm, marginBottom: spacing.md },
    gap: { marginTop: spacing.sm },
    center: { textAlign: "center" },
    success: {
        alignItems: "center",
        gap: spacing.sm,
        padding: spacing.xl,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
        marginBottom: spacing.xl
    }
});

export default BookingRequestScreen;
