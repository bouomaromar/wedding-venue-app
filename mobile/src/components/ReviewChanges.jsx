import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import mediaUrl from "../utils/mediaUrl";
import { colors, radius, spacing, typography } from "../theme";

// For the admin, above Approve / Reject on a pending venue: what changed since
// they last approved or rejected it, from the API's `venue.review`
// (api/src/services/venueChanges.js lists every kind of change).
const ReviewChanges = ({ review }) => {
    if (!review) {
        return null;
    }

    if (review.isNew) {
        return (
            <View style={styles.box}>
                <Text style={styles.title}>New venue</Text>
                <Text style={styles.caption}>It hasn't been reviewed before, so check everything on this page.</Text>
            </View>
        );
    }

    const decision = review.lastDecision === "rejected" ? "rejected" : "approved";
    const when = review.lastReviewedAt ? ` on ${formatDate(review.lastReviewedAt)}` : "";

    return (
        <View style={styles.box}>
            <Text style={styles.title}>What changed since you {decision} it{when}</Text>
            {review.lastDecision === "rejected" && review.lastReason ? (
                <Text style={styles.caption}>You asked: “{review.lastReason}”</Text>
            ) : null}

            {review.changes.length === 0 ? (
                <Text style={[styles.caption, styles.gap]}>
                    Nothing couples see has changed (the owner may have undone their edits).
                </Text>
            ) : (
                review.changes.map((change, index) => <Change key={`${change.kind}-${change.label ?? index}`} change={change} />)
            )}
        </View>
    );
};

const Change = ({ change }) => {
    switch (change.kind) {
        case "field":
            return (
                <Row label={change.label}>
                    <Text style={styles.before} numberOfLines={4}>{change.before}</Text>
                    <Text style={styles.after} numberOfLines={6}>{change.after}</Text>
                </Row>
            );
        case "list":
            return (
                <Row label={change.label}>
                    {change.added.length > 0 && <Text style={styles.added}>Added: {change.added.join(", ")}</Text>}
                    {change.removed.length > 0 && <Text style={styles.removed}>Removed: {change.removed.join(", ")}</Text>}
                </Row>
            );
        case "photos":
            return (
                <Row label="Photos">
                    {change.added.length > 0 && (
                        <>
                            <Text style={styles.added}>{plural(change.added.length, "new photo")}</Text>
                            <Thumbnails urls={change.added.map((photo) => photo.url)} />
                        </>
                    )}
                    {change.removedCount > 0 && <Text style={styles.removed}>{plural(change.removedCount, "photo")} removed</Text>}
                </Row>
            );
        case "cover":
            return (
                <Row label="Cover photo (first in search results)">
                    <Text style={styles.added}>New cover</Text>
                    <Thumbnails urls={[change.url]} />
                </Row>
            );
        case "rooms":
            return (
                <Row label="360° tour">
                    {change.added.map((room) => (
                        <View key={room.id}>
                            <Text style={styles.added}>New room: {room.title}</Text>
                            <Thumbnails urls={[room.url]} wide />
                        </View>
                    ))}
                    {change.renamed.map((room) => (
                        <Text key={room.id} style={styles.after}>Renamed: {room.from} → {room.to}</Text>
                    ))}
                    {change.removed.map((title) => (
                        <Text key={title} style={styles.removed}>Removed room: {title}</Text>
                    ))}
                </Row>
            );
        default:
            return null; // a kind this version of the app doesn't know yet
    }
};

const Row = ({ label, children }) => (
    <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        {children}
    </View>
);

// New pictures, so the admin can look at them without leaving the review.
// 360° photos are shown as a wide strip (the whole panorama).
const Thumbnails = ({ urls, wide = false }) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbs}>
        {urls.map((url) => (
            <Image
                key={url}
                source={{ uri: mediaUrl(url) }}
                style={[styles.thumb, wide && styles.thumbWide]}
                accessibilityIgnoresInvertColors
            />
        ))}
    </ScrollView>
);

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

const formatDate = (iso) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const styles = StyleSheet.create({
    box: {
        backgroundColor: colors.warningBackground,
        borderRadius: radius.md,
        padding: spacing.md,
        marginBottom: spacing.md
    },
    title: { fontSize: 15, fontWeight: "700", color: colors.warning },
    caption: { ...typography.caption, lineHeight: 19, marginTop: 2 },
    gap: { marginTop: spacing.sm },
    row: { marginTop: spacing.md },
    label: { fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 2 },
    before: { fontSize: 14, lineHeight: 20, color: colors.textMuted, textDecorationLine: "line-through" },
    after: { fontSize: 14, lineHeight: 20, color: colors.text },
    added: { fontSize: 14, lineHeight: 20, color: colors.success },
    removed: { fontSize: 14, lineHeight: 20, color: colors.danger },
    thumbs: { marginTop: spacing.xs },
    thumb: { width: 96, height: 72, borderRadius: radius.sm, marginRight: spacing.sm, backgroundColor: colors.chip },
    thumbWide: { width: 192, height: 96 }
});

export default ReviewChanges;
