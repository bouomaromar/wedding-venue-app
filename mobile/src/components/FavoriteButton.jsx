import { Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import useFavorites from "../store/useFavorites";
import notify from "../utils/notify";
import { colors } from "../theme";

// The heart that saves a venue. Shows only for couples (renders nothing for
// guests, owners and admins). `onImage` gives it a white circle so it stays
// visible on top of a photo.
const FavoriteButton = ({ venueId, venueName, onImage = false, size = 22, style }) => {
    const { enabled, isFavorite, toggleFavorite } = useFavorites();
    if (!enabled) {
        return null;
    }

    const saved = isFavorite(venueId);
    const handlePress = () => {
        toggleFavorite(venueId).catch((error) => notify("Couldn't update your favorites", error.message));
    };

    return (
        <Pressable
            onPress={handlePress}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityState={{ selected: saved }}
            accessibilityLabel={saved ? `Remove ${venueName ?? "venue"} from favorites` : `Save ${venueName ?? "venue"} to favorites`}
            style={({ pressed }) => [onImage && styles.circle, pressed && styles.pressed, style]}
        >
            <Ionicons name={saved ? "heart" : "heart-outline"} size={size} color={saved ? colors.primary : onImage ? colors.text : colors.primary} />
        </Pressable>
    );
};

const styles = StyleSheet.create({
    circle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.92)"
    },
    pressed: { opacity: 0.6 }
});

export default FavoriteButton;
