import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme";

const STARS = [1, 2, 3, 4, 5];
const STAR_COLOR = "#C9971C"; // gold that stays readable on white and ivory

// Five stars.
//   showing a rating:  <StarRating value={4.5} />          (halves shown)
//   picking a rating:  <StarRating value={rating} onChange={setRating} size={36} />
const StarRating = ({ value = 0, onChange, size = 16, style }) => {
    if (!onChange) {
        const rounded = Math.round(value * 2) / 2;
        return (
            <View
                style={[styles.row, style]}
                accessible
                accessibilityRole="image"
                accessibilityLabel={`${rounded} out of 5 stars`}
            >
                {STARS.map((star) => {
                    const name = rounded >= star ? "star" : rounded >= star - 0.5 ? "star-half" : "star-outline";
                    return <Ionicons key={star} name={name} size={size} color={STAR_COLOR} />;
                })}
            </View>
        );
    }

    return (
        <View style={[styles.row, styles.gap, style]} accessibilityRole="radiogroup">
            {STARS.map((star) => (
                <Pressable
                    key={star}
                    onPress={() => onChange(star)}
                    hitSlop={6}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: value === star }}
                    accessibilityLabel={`${star} ${star === 1 ? "star" : "stars"}`}
                >
                    <Ionicons name={value >= star ? "star" : "star-outline"} size={size} color={value >= star ? STAR_COLOR : colors.border} />
                </Pressable>
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center" },
    gap: { gap: 6 }
});

export default StarRating;
