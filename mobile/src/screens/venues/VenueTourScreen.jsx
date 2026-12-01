import { useLayoutEffect, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import TourViewer, { TOUR_DARK, buildTour } from "../../components/TourViewer";
import { useVenue } from "../../hooks/useVenues";
import { colors, spacing } from "../../theme";

// The 360° virtual tour of a venue, for everyone (guests, couples, owners).
// Drag to look around, pinch to zoom, tap an arrow on the floor to walk to
// the next room, open the strip of rooms to jump anywhere, or turn on motion
// to look around by moving the phone.
//   navigation.navigate("VenueTour", { id, name })
const VenueTourScreen = ({ route, navigation }) => {
    const { id, name } = route.params;
    const { data: venue, loading, error, reload } = useVenue(id);

    useLayoutEffect(() => {
        navigation.setOptions({ title: venue?.name ?? name ?? "Virtual tour" });
    }, [navigation, venue?.name, name]);

    const tour = useMemo(
        () => (venue ? { ...buildTour(venue.media, venue.tourLinks), start: 0 } : null),
        [venue]
    );

    if (loading) {
        return <LoadingView />;
    }

    if (error || !venue) {
        return (
            <View style={styles.padded}>
                <ErrorMessage message={error || "Venue not found"} onRetry={reload} />
            </View>
        );
    }

    if (tour.scenes.length === 0) {
        return (
            <View style={[styles.screen, styles.centered]}>
                <Text style={styles.lightText}>This venue has no 360° tour yet.</Text>
            </View>
        );
    }

    return <TourViewer tour={tour} />;
};

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: TOUR_DARK },
    padded: { padding: spacing.lg },
    centered: { alignItems: "center", justifyContent: "center", padding: spacing.xl },
    lightText: { color: colors.background, fontSize: 16, lineHeight: 22, textAlign: "center" }
});

export default VenueTourScreen;
