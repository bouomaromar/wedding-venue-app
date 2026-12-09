import { useCallback, useRef } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Button from "../../components/Button";
import EmptyState from "../../components/EmptyState";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import VenueCard from "../../components/VenueCard";
import { useFavoriteVenues } from "../../hooks/useBookings";
import useFavorites from "../../store/useFavorites";
import { colors, spacing } from "../../theme";

// The venues the couple saved with the heart, most recent first. Un-hearting
// one here hides it at once; venues hearted elsewhere show up when the tab opens.
// A venue an admin takes down disappears until it's approved again (an
// owner's edits don't take it down: couples keep the approved version).
const FavoritesScreen = ({ navigation }) => {
    const { items, loading, refreshing, loadingMore, error, refresh, loadMore } = useFavoriteVenues();
    const { isFavorite } = useFavorites();

    const firstFocus = useRef(true);
    useFocusEffect(useCallback(() => {
        if (firstFocus.current) {
            firstFocus.current = false;
            return;
        }
        refresh();
    }, [refresh]));

    const saved = items.filter((venue) => isFavorite(venue.id));

    return (
        <FlatList
            style={styles.list}
            contentContainerStyle={styles.content}
            data={loading ? [] : saved}
            keyExtractor={(venue) => venue.id}
            renderItem={({ item }) => (
                <VenueCard venue={item} onPress={() => navigation.navigate("VenueDetails", { id: item.id, name: item.name })} />
            )}
            ListHeaderComponent={<ErrorMessage message={error} onRetry={refresh} />}
            ListEmptyComponent={
                loading ? <LoadingView /> : !error && (
                    <EmptyState title="No favorites yet" message="Tap the heart on any venue to save it here and come back to it later.">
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
    footer: { marginVertical: spacing.lg }
});

export default FavoritesScreen;
