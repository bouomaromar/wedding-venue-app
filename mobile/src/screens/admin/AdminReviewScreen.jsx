import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import VenueCard from "../../components/VenueCard";
import Chip from "../../components/Chip";
import ErrorMessage from "../../components/ErrorMessage";
import EmptyState from "../../components/EmptyState";
import LoadingView from "../../components/LoadingView";
import { useVenues } from "../../hooks/useVenues";
import { colors, spacing, typography } from "../../theme";

const TABS = [
    { status: "pending", label: "Waiting for review", empty: "Nothing to review. New venues from owners will appear here." },
    { status: "approved", label: "Approved", empty: "No approved venues yet." },
    { status: "rejected", label: "Rejected", empty: "No rejected venues." }
];

// The admin's moderation queue: venues by status. Tapping one opens its
// details, where the Approve / Reject / Feature buttons are.
// (The API only honours ?status= for admins; everyone else always gets approved venues.)
const AdminReviewScreen = ({ navigation }) => {
    const [status, setStatus] = useState("pending");
    const filters = useMemo(() => ({ status }), [status]);
    const { items, total, loading, refreshing, loadingMore, error, refresh, loadMore } = useVenues(filters);
    const tab = TABS.find((item) => item.status === status);

    // the tab's badge shows how many venues are waiting
    useLayoutEffect(() => {
        if (status === "pending" && !loading) {
            navigation.setOptions({ tabBarBadge: total > 0 ? total : undefined });
        }
    }, [navigation, status, total, loading]);

    // coming back from a venue the admin just approved: reload the list
    const firstFocus = useRef(true);
    useFocusEffect(useCallback(() => {
        if (firstFocus.current) {
            firstFocus.current = false;
            return;
        }
        refresh();
    }, [refresh]));

    const header = (
        <View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
                {TABS.map((item) => (
                    <Chip key={item.status} label={item.label} selected={status === item.status} onPress={() => setStatus(item.status)} />
                ))}
            </ScrollView>
            <ErrorMessage message={error} onRetry={refresh} />
            {!loading && !error && total > 0 && (
                <Text style={styles.count}>{total} {total === 1 ? "venue" : "venues"}</Text>
            )}
        </View>
    );

    return (
        <FlatList
            style={styles.list}
            contentContainerStyle={styles.content}
            data={loading ? [] : items}
            keyExtractor={(venue) => venue.id}
            renderItem={({ item }) => (
                <VenueCard
                    venue={item}
                    showStatus
                    // in the queue: a first review, or changes to a venue reviewed before
                    note={status === "pending" ? (item.wasReviewed ? "Changes to review" : "New venue") : undefined}
                    onPress={() => navigation.navigate("VenueDetails", { id: item.id, name: item.name })}
                />
            )}
            ListHeaderComponent={header}
            ListEmptyComponent={loading ? <LoadingView /> : !error && <EmptyState title="All clear" message={tab.empty} />}
            ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.primary} style={styles.footer} /> : null}
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        />
    );
};

const styles = StyleSheet.create({
    list: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg },
    chips: { marginBottom: spacing.sm },
    count: { ...typography.caption, marginBottom: spacing.md },
    footer: { marginVertical: spacing.lg }
});

export default AdminReviewScreen;
