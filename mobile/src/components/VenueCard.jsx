import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import StatusBadge from "./StatusBadge";
import FavoriteButton from "./FavoriteButton";
import mediaUrl from "../utils/mediaUrl";
import { colors, formatPriceRange, radius, spacing, typography } from "../theme";

// One venue in a list. Set showStatus on the owner's screen to see approval
// status; `note` adds a short line under it (e.g. "New venue" in the admin queue).
// When the venue comes from a description search it carries `match`
// ({ percent, reasons }), shown as "83% match · Garden, Parking".
const VenueCard = ({ venue, onPress, showStatus = false, note }) => (
    <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${venue.name}, ${venue.region}`}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
        <View>
            {venue.coverUrl ? (
                <Image source={{ uri: mediaUrl(venue.coverUrl) }} style={styles.cover} accessibilityIgnoresInvertColors />
            ) : (
                <View style={[styles.cover, styles.coverPlaceholder]}>
                    <Text style={typography.caption}>No photo yet</Text>
                </View>
            )}
            {/* couples only: renders nothing for guests, owners and admins */}
            <FavoriteButton venueId={venue.id} venueName={venue.name} onImage style={styles.heart} />
        </View>

        <View style={styles.body}>
            <View style={styles.titleRow}>
                <Text style={styles.name} numberOfLines={1}>{venue.name}</Text>
                {venue.isFeatured && <Text style={styles.featured}>Featured</Text>}
            </View>

            <Text style={typography.caption}>
                {venue.region} · {venue.capacityMin}–{venue.capacityMax} guests
                {venue.ratingCount > 0 && (
                    <Text style={styles.rating}>  ★ {venue.ratingAvg.toFixed(1)} ({venue.ratingCount})</Text>
                )}
            </Text>
            {/* hidden prices arrive as null: "Price on request", never "$0 – $0" */}
            <Text style={styles.price}>{formatPriceRange(venue.priceMin, venue.priceMax)}</Text>

            {venue.match?.reasons?.length > 0 && (
                <Text style={styles.match} numberOfLines={2}>
                    {venue.match.percent != null && <Text style={styles.matchPercent}>{venue.match.percent}% match · </Text>}
                    {venue.match.reasons.join(", ")}
                </Text>
            )}

            {showStatus && <View style={styles.status}><StatusBadge status={venue.status} /></View>}
            {note ? <Text style={styles.note}>{note}</Text> : null}
        </View>
    </Pressable>
);

const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: "hidden",
        marginBottom: spacing.lg
    },
    pressed: { opacity: 0.85 },
    cover: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.chip },
    coverPlaceholder: { alignItems: "center", justifyContent: "center" },
    body: { padding: spacing.md },
    titleRow: { flexDirection: "row", alignItems: "center", marginBottom: spacing.xs },
    name: { ...typography.subheading, flexShrink: 1 },
    featured: {
        marginLeft: spacing.sm,
        fontSize: 11,
        fontWeight: "700",
        color: colors.accent,
        textTransform: "uppercase"
    },
    price: { marginTop: spacing.xs, fontSize: 14, fontWeight: "600", color: colors.primary },
    rating: { color: colors.text, fontWeight: "600" },
    status: { marginTop: spacing.sm },
    heart: { position: "absolute", top: spacing.sm, right: spacing.sm },
    note: { marginTop: spacing.xs, fontSize: 13, fontWeight: "600", color: colors.warning },
    match: { marginTop: spacing.sm, fontSize: 13, lineHeight: 18, color: colors.textMuted },
    matchPercent: { fontWeight: "700", color: colors.success }
});

export default VenueCard;
