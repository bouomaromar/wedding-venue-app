import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fromIsoDay, todayIso, toIsoDay } from "../utils/dates";
import { colors, radius, spacing } from "../theme";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Pick one day. Plain React Native (no date-picker library to install), so it
// looks the same on iPhone, Android and the web.
//   <MonthCalendar value="2027-06-12" onChange={setDate} minDate={todayIso()} />
// value / minDate / onChange use "YYYY-MM-DD". Days before minDate can't be picked.
const MonthCalendar = ({ value, onChange, minDate = todayIso() }) => {
    // the month on screen: the chosen day's month, else this month
    const [month, setMonth] = useState(() => {
        const start = fromIsoDay(value || todayIso());
        return new Date(start.getFullYear(), start.getMonth(), 1);
    });

    const minMonth = fromIsoDay(minDate);
    const canGoBack = month > new Date(minMonth.getFullYear(), minMonth.getMonth(), 1);
    const shift = (months) => setMonth(new Date(month.getFullYear(), month.getMonth() + months, 1));

    // Monday-first grid: blanks before the 1st, then every day of the month
    const blanks = (month.getDay() + 6) % 7;
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells = [
        ...Array.from({ length: blanks }, () => null),
        ...Array.from({ length: daysInMonth }, (_, index) => toIsoDay(new Date(month.getFullYear(), month.getMonth(), index + 1)))
    ];

    return (
        <View style={styles.calendar}>
            <View style={styles.header}>
                <ArrowButton icon="chevron-back" label="Previous month" onPress={() => shift(-1)} disabled={!canGoBack} />
                <Text style={styles.monthName}>
                    {month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
                </Text>
                <ArrowButton icon="chevron-forward" label="Next month" onPress={() => shift(1)} />
            </View>

            <View style={styles.grid}>
                {WEEKDAYS.map((day) => (
                    <Text key={day} style={[styles.cell, styles.weekday]}>{day}</Text>
                ))}
                {cells.map((iso, index) => {
                    if (!iso) {
                        return <View key={`blank-${index}`} style={styles.cell} />;
                    }
                    const disabled = iso < minDate;
                    const selected = iso === value;
                    return (
                        <Pressable
                            key={iso}
                            onPress={() => onChange(iso)}
                            disabled={disabled}
                            accessibilityRole="button"
                            accessibilityState={{ selected, disabled }}
                            accessibilityLabel={fromIsoDay(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
                            style={styles.cell}
                        >
                            <View style={[styles.day, selected && styles.daySelected]}>
                                <Text style={[styles.dayText, disabled && styles.dayDisabled, selected && styles.daySelectedText]}>
                                    {Number(iso.slice(8))}
                                </Text>
                            </View>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
};

const ArrowButton = ({ icon, label, onPress, disabled = false }) => (
    <Pressable
        onPress={onPress}
        disabled={disabled}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.arrow, disabled && styles.arrowDisabled]}
    >
        <Ionicons name={icon} size={20} color={colors.primary} />
    </Pressable>
);

const styles = StyleSheet.create({
    calendar: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        padding: spacing.sm
    },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.xs },
    monthName: { fontSize: 16, fontWeight: "600", color: colors.text },
    arrow: { padding: spacing.sm },
    arrowDisabled: { opacity: 0.25 },
    grid: { flexDirection: "row", flexWrap: "wrap" },
    cell: { width: `${100 / 7}%`, alignItems: "center", justifyContent: "center", paddingVertical: 3 },
    weekday: { fontSize: 12, fontWeight: "600", color: colors.textMuted, textAlign: "center", paddingVertical: spacing.xs },
    day: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
    daySelected: { backgroundColor: colors.primary },
    dayText: { fontSize: 15, color: colors.text },
    dayDisabled: { color: colors.border },
    daySelectedText: { color: colors.onPrimary, fontWeight: "700" }
});

export default MonthCalendar;
