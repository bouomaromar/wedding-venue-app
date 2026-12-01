import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Button from "../../components/Button";
import EmptyState from "../../components/EmptyState";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import StatusBadge from "../../components/StatusBadge";
import { useMyBookingRequests } from "../../hooks/useBookings";
import useAsyncAction from "../../hooks/useAsyncAction";
import { cancelBookingRequest } from "../../api/bookingApi";
import confirm from "../../utils/confirm";
import mediaUrl from "../../utils/mediaUrl";
import { formatDayShort, formatSentDate, todayIso } from "../../utils/dates";
import { colors, formatPrice, radius, spacing, typography } from "../../theme";

const METHOD_WORDS = { call: "a phone call", whatsapp: "WhatsApp", email: "email" };

// What each status means for the couple.
const explain = (request) => ({
    new: `Sent. ${request.venue.name}'s team will contact you by ${METHOD_WORDS[request.contactMethod]}.`,
    contacted: "The venue got in touch. Arrange the details with them directly.",
    booked: canReview(request)
        ? "Booked. We hope it was a wonderful day!"
        : "Booked. Congratulations!",
    declined: "The venue can't take this one. Try another venue, or send a new request with another date.",
    cancelled: "You cancelled this request."
}[request.status]);

// "New" means new to the venue; to the couple it's a request they've sent
const COUPLE_LABELS = { new: "Sent" };

// reviews open once a booked wedding day has come (the API checks this too)
const canReview = (request) => request.status === "booked" && request.eventDate <= todayIso();

const isOpen = (status) => status === "new" || status === "contacted";

// The couple's booking requests and how each one is going.
const MyBookingsScreen = ({ navigation }) => {
    const { items, loading, refreshing, loadingMore, error, refresh, loadMore } = useMyBookingRequests();
    const [actionError, setActionError] = useState("");
    const { run, pending } = useAsyncAction(setActionError);

    // statuses change on the venue's side, so refresh each time the tab opens
    const firstFocus = useRef(true);
    useFocusEffect(useCallback(() => {
        if (firstFocus.current) {
            firstFocus.current = false;
            return;
        }
        refresh();
    }, [refresh]));

    const handleCancel = async (request) => {
        const confirmed = await confirm(
            "Cancel this request?",
            `${request.venue.name} will see that you cancelled. You can send a new request later.`,
            "Cancel request"
        );
        if (confirmed) {
            run(async () => {
                await cancelBookingRequest(request.id);
                await refresh();
            });
        }
    };

    return (
        <FlatList
            style={styles.list}
            contentContainerStyle={styles.content}
            data={loading ? [] : items}
            keyExtractor={(request) => request.id}
            renderItem={({ item }) => (
                <View style={styles.card}>
                    <Pressable
                        onPress={() => navigation.navigate("VenueDetails", { id: item.venue.id, name: item.venue.name })}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${item.venue.name}`}
                        style={styles.venueRow}
                    >
                        {item.venue.coverUrl ? (
                            <Image source={{ uri: mediaUrl(item.venue.coverUrl) }} style={styles.thumb} accessibilityIgnoresInvertColors />
                        ) : (
                            <View style={[styles.thumb, styles.thumbEmpty]} />
                        )}
                        <View style={styles.flex}>
                            <Text style={styles.venueName} numberOfLines={1}>{item.venue.name}</Text>
                            <Text style={typography.caption}>{item.venue.region}</Text>
                        </View>
                        <StatusBadge status={item.status} labels={COUPLE_LABELS} />
                    </Pressable>

                    <Text style={styles.details}>
                        {formatDayShort(item.eventDate)} · {item.guestCount} guests · budget {formatPrice(item.budget)}
                    </Text>
                    <Text style={styles.explain}>{explain(item)}</Text>
                    <Text style={styles.sent}>Sent {formatSentDate(item.createdAt)}</Text>

                    {canReview(item) && (
                        <Button
                            title="Write or edit your review"
                            variant="secondary"
                            onPress={() => navigation.navigate("ReviewForm", { venueId: item.venue.id, venueName: item.venue.name })}
                            style={styles.review}
                        />
                    )}

                    {isOpen(item.status) && (
                        <Button
                            title="Cancel request"
                            variant="link"
                            onPress={() => handleCancel(item)}
                            disabled={pending}
                            style={styles.cancel}
                        />
                    )}
                </View>
            )}
            ListHeaderComponent={<ErrorMessage message={error || actionError} onRetry={error ? refresh : undefined} />}
            ListEmptyComponent={
                loading ? <LoadingView /> : !error && (
                    <EmptyState
                        title="No requests yet"
                        message="Found a venue you like? Open it and tap “Request to book”. The venue's team will contact you."
                    >
                        <Button title="Explore venues" onPress={() => navigation.navigate("Explore")} />
                    </EmptyState>
                )
            }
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
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.md,
        marginBottom: spacing.md
    },
    venueRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    thumb: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.chip },
    thumbEmpty: { borderWidth: 1, borderColor: colors.border },
    flex: { flex: 1 },
    venueName: { ...typography.subheading },
    details: { fontSize: 14, color: colors.text, marginTop: spacing.md },
    explain: { ...typography.caption, lineHeight: 19, marginTop: spacing.xs },
    sent: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
    cancel: { alignSelf: "flex-start", marginTop: spacing.xs },
    review: { marginTop: spacing.md },
    footer: { marginVertical: spacing.lg }
});

export default MyBookingsScreen;
