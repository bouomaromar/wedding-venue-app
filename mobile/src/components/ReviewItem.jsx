import { StyleSheet, Text, View } from "react-native";
import Button from "./Button";
import StarRating from "./StarRating";
import { formatSentDate } from "../utils/dates";
import { colors, spacing, typography } from "../theme";

// changed more than a minute after it was first written
const wasEdited = (review) => new Date(review.updatedAt) - new Date(review.createdAt) > 60 * 1000;

// One review: who, how many stars, when, and what they wrote.
// `onRemove` (admins only) adds a "Remove review" link.
const ReviewItem = ({ review, onRemove, removing = false, last = false }) => (
    <View style={[styles.item, last && styles.last]}>
        <View style={styles.top}>
            <Text style={styles.author}>{review.author.name}</Text>
            <Text style={styles.date}>
                {formatSentDate(review.createdAt)}
                {wasEdited(review) ? " · edited" : ""}
            </Text>
        </View>
        <StarRating value={review.rating} size={15} style={styles.stars} />
        {review.comment ? <Text style={styles.comment}>{review.comment}</Text> : null}
        {onRemove && (
            <Button title="Remove review" variant="link" onPress={() => onRemove(review)} disabled={removing} style={styles.remove} />
        )}
    </View>
);

const styles = StyleSheet.create({
    item: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    last: { borderBottomWidth: 0 },
    top: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: spacing.sm },
    author: { fontSize: 15, fontWeight: "600", color: colors.text, flexShrink: 1 },
    date: { fontSize: 12, color: colors.textMuted },
    stars: { marginTop: 4 },
    comment: { ...typography.body, marginTop: spacing.xs },
    remove: { alignSelf: "flex-start", marginTop: spacing.xs }
});

export default ReviewItem;
