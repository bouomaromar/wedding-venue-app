import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import EmptyState from "../../components/EmptyState";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import ReviewItem from "../../components/ReviewItem";
import StarRating from "../../components/StarRating";
import useAsyncAction from "../../hooks/useAsyncAction";
import { useVenueReviews } from "../../hooks/useReviews";
import { removeReview } from "../../api/reviewApi";
import useAuth from "../../store/useAuth";
import confirm from "../../utils/confirm";
import { colors, radius, spacing, typography } from "../../theme";

// Every review of a venue, newest first. Admins can remove abusive ones.
const VenueReviewsScreen = ({ route }) => {
    const { venueId, ratingAvg = 0, ratingCount = 0 } = route.params;
    const { user } = useAuth();
    const isAdmin = user?.role === "admin";
    const { items, total, loading, refreshing, loadingMore, error, refresh, loadMore } = useVenueReviews(venueId);
    const [actionError, setActionError] = useState("");
    const { run, pending } = useAsyncAction(setActionError);

    const handleRemove = async (review) => {
        if (await confirm("Remove this review?", `${review.author.name}'s review will be deleted and the rating recalculated.`, "Remove")) {
            run(async () => {
                await removeReview(venueId, review.id);
                await refresh();
            });
        }
    };

    return (
        <FlatList
            style={styles.list}
            contentContainerStyle={styles.content}
            data={loading ? [] : items}
            keyExtractor={(review) => review.id}
            renderItem={({ item, index }) => (
                <ReviewItem
                    review={item}
                    last={index === items.length - 1}
                    onRemove={isAdmin ? handleRemove : undefined}
                    removing={pending}
                />
            )}
            ListHeaderComponent={
                <>
                    {ratingCount > 0 && (
                        <View style={styles.summary}>
                            <Text style={styles.average}>{ratingAvg.toFixed(1)}</Text>
                            <View>
                                <StarRating value={ratingAvg} size={20} />
                                <Text style={typography.caption}>
                                    {total || ratingCount} {(total || ratingCount) === 1 ? "review" : "reviews"}
                                </Text>
                            </View>
                        </View>
                    )}
                    <ErrorMessage message={error || actionError} onRetry={error ? refresh : undefined} />
                </>
            }
            ListEmptyComponent={loading ? <LoadingView /> : !error && <EmptyState title="No reviews yet" />}
            ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.primary} style={styles.footer} /> : null}
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        />
    );
};

const styles = StyleSheet.create({
    list: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, flexGrow: 1 },
    summary: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.md,
        marginBottom: spacing.sm
    },
    average: { fontSize: 36, fontWeight: "700", color: colors.text },
    footer: { marginVertical: spacing.lg }
});

export default VenueReviewsScreen;
