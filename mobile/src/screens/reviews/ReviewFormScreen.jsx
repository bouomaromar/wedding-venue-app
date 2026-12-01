import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Button from "../../components/Button";
import ErrorMessage from "../../components/ErrorMessage";
import FormLayout from "../../components/FormLayout";
import LoadingView from "../../components/LoadingView";
import StarRating from "../../components/StarRating";
import TextField from "../../components/TextField";
import useAsyncAction from "../../hooks/useAsyncAction";
import { useMyReview } from "../../hooks/useReviews";
import { deleteMyReview, saveMyReview } from "../../api/reviewApi";
import confirm from "../../utils/confirm";
import { formatDayLong } from "../../utils/dates";
import { colors, spacing, typography } from "../../theme";

const WORDS = { 1: "Poor", 2: "Fair", 3: "Good", 4: "Very good", 5: "Excellent" };

// Write or edit the couple's review of a venue. It loads their current review
// (and whether they may write one), so it opens the same way from the venue
// page and from the Bookings tab.
const ReviewFormScreen = ({ route, navigation }) => {
    const { venueId, venueName } = route.params;
    const { data: mine, loading, error, reload } = useMyReview(venueId);
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");
    const [formError, setFormError] = useState("");
    const { run, pending } = useAsyncAction(setFormError);

    // start from their current review when editing
    useEffect(() => {
        if (mine?.review) {
            setRating(mine.review.rating);
            setComment(mine.review.comment ?? "");
        }
    }, [mine?.review]);

    useEffect(() => {
        navigation.setOptions({ title: mine?.review ? "Edit your review" : "Write a review" });
    }, [navigation, mine?.review]);

    if (loading) {
        return <LoadingView />;
    }
    if (error || !mine) {
        return (
            <View style={styles.padded}>
                <ErrorMessage message={error || "Couldn't load your review"} onRetry={reload} />
            </View>
        );
    }
    if (!mine.canReview) {
        return (
            <FormLayout>
                <Text style={typography.heading}>Not yet</Text>
                <Text style={styles.intro}>
                    {mine.waitUntil
                        ? `You can review ${venueName} after your wedding on ${formatDayLong(mine.waitUntil)}.`
                        : `Reviews come from couples whose wedding ${venueName} booked, after the wedding day.`}
                </Text>
                <Button title="Back" variant="secondary" onPress={() => navigation.goBack()} />
            </FormLayout>
        );
    }

    const handleSave = () => {
        if (rating < 1) {
            setFormError("Tap a star to choose your rating");
            return;
        }
        run(async () => {
            await saveMyReview(venueId, { rating, comment: comment.trim() || undefined });
            navigation.goBack();
        });
    };

    const handleDelete = async () => {
        if (await confirm("Delete your review?", `Your review of ${venueName} will be removed.`, "Delete")) {
            run(async () => {
                await deleteMyReview(venueId);
                navigation.goBack();
            });
        }
    };

    return (
        <FormLayout>
            <Text style={typography.heading}>{venueName}</Text>
            <Text style={styles.intro}>How was your wedding there? Your review helps other couples choose.</Text>

            <Text style={styles.label}>Your rating</Text>
            <StarRating
                value={rating}
                onChange={(value) => {
                    setRating(value);
                    setFormError("");
                }}
                size={38}
            />
            <Text style={styles.ratingWord}>{rating > 0 ? WORDS[rating] : " "}</Text>

            <TextField
                label="Tell other couples about it (optional)"
                value={comment}
                onChangeText={setComment}
                placeholder="The setting, the team, the food, anything they should know"
                multiline
                maxLength={1000}
            />

            <ErrorMessage message={formError} />
            <Button title={mine.review ? "Save changes" : "Post review"} onPress={handleSave} loading={pending} />
            {mine.review && (
                <Button title="Delete my review" variant="link" onPress={handleDelete} disabled={pending} style={styles.delete} />
            )}
            <Text style={styles.hint}>Your review shows your name as it is on your account.</Text>
        </FormLayout>
    );
};

const styles = StyleSheet.create({
    padded: { padding: spacing.lg },
    intro: { ...typography.caption, lineHeight: 20, marginTop: spacing.xs, marginBottom: spacing.xl },
    label: { fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: spacing.sm },
    ratingWord: { fontSize: 15, fontWeight: "600", color: colors.primary, marginTop: spacing.sm, marginBottom: spacing.lg },
    delete: { marginTop: spacing.sm },
    hint: { ...typography.caption, textAlign: "center", marginTop: spacing.md }
});

export default ReviewFormScreen;
