import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Button from "../../components/Button";
import ChipSelect from "../../components/ChipSelect";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import TourViewer, { buildTour } from "../../components/TourViewer";
import useAsyncAction from "../../hooks/useAsyncAction";
import { useVenue } from "../../hooks/useVenues";
import * as venueApi from "../../api/venueApi";
import confirm from "../../utils/confirm";
import { colors, spacing, typography } from "../../theme";

// Where the owner connects the rooms of the 360° tour with arrows, so couples
// can walk from one room to the next. In the room they're "standing in", the
// owner turns until the circle sits on the doorway or path to another room,
// taps "Place arrow here" (in the viewer), then picks where the arrow leads.
//   navigation.navigate("VenueTourArrows", { id, name })
const VenueTourArrowsScreen = ({ route }) => {
    const { id } = route.params;
    const { data: venue, loading, error, reload } = useVenue(id);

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

    return <ArrowEditor venueId={id} media={venue.media} initialLinks={venue.tourLinks ?? []} />;
};

const ArrowEditor = ({ venueId, media, initialLinks }) => {
    const rooms = useMemo(() => media.filter((item) => item.type === "360"), [media]);
    const names = useMemo(() => new Map(rooms.map((room) => [room.id, room.title])), [rooms]);

    // every API call answers with all of the venue's arrows, so it replaces this state
    const [links, setLinks] = useState(initialLinks);
    const [spotId, setSpotId] = useState(rooms[0]?.id);
    // where the viewer looks when it reloads: stays on the arrow just placed
    const [view, setView] = useState(null);
    // set while the owner picks where a new arrow leads: { yaw, pitch }
    const [placing, setPlacing] = useState(null);
    const [error, setError] = useState("");
    const { run, pending } = useAsyncAction(setError);

    const tour = useMemo(
        () => ({ ...buildTour(media, links), mode: "edit", spot: spotId, ...(view && { view }) }),
        [media, links, spotId, view]
    );

    if (rooms.length < 2) {
        return (
            <View style={styles.padded}>
                <Text style={styles.hint}>Add at least two rooms to the tour first, then connect them with arrows here.</Text>
            </View>
        );
    }

    const arrowsHere = links.filter((link) => link.fromMediaId === spotId);
    const otherRooms = rooms.filter((room) => room.id !== spotId);
    const hasWayBack = (link) => links.some((other) => other.fromMediaId === link.toMediaId && other.toMediaId === spotId);

    const changeSpot = (nextId) => {
        setPlacing(null);
        setView(null);
        setSpotId(nextId);
    };

    const handleViewerMessage = (message) => {
        if (message.type === "place") {
            setError("");
            setPlacing({ yaw: message.yaw, pitch: message.pitch });
        } else if (message.type === "link-tap") {
            const link = links.find((item) => item.id === message.linkId);
            if (link) {
                handleRemove(link);
            }
        }
    };

    const handlePlace = (toMediaId) => run(async () => {
        const position = placing;
        setLinks(await venueApi.placeTourLink(venueId, { fromMediaId: spotId, toMediaId, ...position }));
        setView(position);
        setPlacing(null);
    });

    const handleRemove = async (link) => {
        if (!(await confirm(`Remove the arrow to "${names.get(link.toMediaId)}"?`, "Couples won't be able to walk there from this room.", "Remove"))) {
            return;
        }
        run(async () => setLinks(await venueApi.removeTourLink(venueId, link.id)));
    };

    return (
        <View style={styles.screen}>
            <TourViewer tour={tour} onMessage={handleViewerMessage} style={styles.viewer} />

            <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent} keyboardShouldPersistTaps="handled">
                <ErrorMessage message={error} />

                {placing ? (
                    <View>
                        <Text style={styles.heading}>Where does this arrow lead?</Text>
                        <View style={styles.choices}>
                            {otherRooms.map((room) => (
                                <Button
                                    key={room.id}
                                    title={room.title}
                                    onPress={() => handlePlace(room.id)}
                                    disabled={pending}
                                    style={styles.choice}
                                />
                            ))}
                        </View>
                        <Button title="Cancel" variant="link" onPress={() => setPlacing(null)} disabled={pending} />
                    </View>
                ) : (
                    <View>
                        <Text style={styles.label}>You're standing in</Text>
                        <ChipSelect options={rooms.map((room) => ({ id: room.id, name: room.title }))} value={spotId} onChange={changeSpot} />

                        <Text style={styles.hint}>
                            Turn the view until the circle sits on the floor at the doorway or path to another room,
                            then tap "Place arrow here". Tap an arrow in the view to remove it.
                        </Text>

                        <Text style={styles.label}>Arrows in {names.get(spotId)}</Text>
                        {arrowsHere.length === 0 ? (
                            <Text style={styles.empty}>No arrows yet. Couples can't walk anywhere from this room.</Text>
                        ) : (
                            arrowsHere.map((link) => (
                                <View key={link.id} style={styles.arrowRow}>
                                    <View style={styles.arrowText}>
                                        <Text style={styles.arrowName}>➜ {names.get(link.toMediaId)}</Text>
                                        {!hasWayBack(link) && (
                                            <Text style={styles.caption}>
                                                No way back yet: in {names.get(link.toMediaId)}, add an arrow to {names.get(spotId)}.
                                            </Text>
                                        )}
                                    </View>
                                    <Pressable
                                        onPress={() => handleRemove(link)}
                                        disabled={pending}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Remove the arrow to ${names.get(link.toMediaId)}`}
                                        hitSlop={8}
                                    >
                                        <Text style={styles.remove}>Remove</Text>
                                    </Pressable>
                                </View>
                            ))
                        )}
                    </View>
                )}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    padded: { padding: spacing.lg },
    viewer: { flex: 3 },
    panel: { flex: 2, borderTopWidth: 1, borderTopColor: colors.border },
    panelContent: { padding: spacing.lg, paddingBottom: spacing.xxl },
    heading: { ...typography.subheading, marginBottom: spacing.md },
    label: { ...typography.subheading, marginBottom: spacing.sm, marginTop: spacing.sm },
    hint: { ...typography.caption, lineHeight: 19, marginVertical: spacing.md },
    caption: { ...typography.caption, marginTop: 2 },
    empty: { ...typography.caption },
    choices: { gap: spacing.sm, marginBottom: spacing.sm },
    choice: { alignSelf: "stretch" },
    arrowRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.border
    },
    arrowText: { flex: 1 },
    arrowName: { ...typography.body, fontWeight: "600" },
    remove: { fontSize: 14, fontWeight: "600", color: colors.danger }
});

export default VenueTourArrowsScreen;
