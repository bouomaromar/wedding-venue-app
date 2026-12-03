import { useLayoutEffect, useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import Button from "../../components/Button";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import EmptyState from "../../components/EmptyState";
import TextField from "../../components/TextField";
import ReviewNotice from "../../components/ReviewNotice";
import useAsyncAction from "../../hooks/useAsyncAction";
import { useVenue } from "../../hooks/useVenues";
import * as venueApi from "../../api/venueApi";
import mediaUrl from "../../utils/mediaUrl";
import preparePhoto, { PANORAMA_MAX_SIDE } from "../../utils/preparePhoto";
import confirm from "../../utils/confirm";
import { colors, radius, spacing, typography } from "../../theme";

// Same rules as the API (media.service.js). The API is what enforces them;
// checking here too just saves the owner a slow upload that would be refused.
const MAX_ROOMS = 10;
const MAX_TITLE = 60;
const isPanoramaShape = ({ width, height }) => {
    if (!width || !height) {
        return true; // size unknown: let the API decide
    }
    const ratio = width / height;
    return ratio >= 1.95 && ratio <= 2.05;
};

// The owner's 360° tour manager: each 360° photo is one room of the tour.
// Add rooms, rename them, choose the room the tour starts in, delete, preview.
//   navigation.navigate("VenueTourEdit", { id, name })
const VenueTourEditScreen = ({ route, navigation }) => {
    const { id, name } = route.params;
    const { data: venue, loading, error, reload } = useVenue(id);

    useLayoutEffect(() => {
        navigation.setOptions({ title: "360° tour" });
    }, [navigation]);

    if (loading) {
        return <LoadingView />;
    }

    if (error) {
        return (
            <View style={styles.padded}>
                <ErrorMessage message={error} onRetry={reload} />
            </View>
        );
    }

    return (
        <TourManager
            venueId={id}
            venueName={venue?.name ?? name}
            initialMedia={venue.media}
            initialStatus={venue.status}
            isLive={venue.isLive}
            onPreview={() => navigation.navigate("VenueTour", { id, name: venue?.name ?? name })}
            onConnect={() => navigation.navigate("VenueTourArrows", { id, name: venue?.name ?? name })}
        />
    );
};

const TourManager = ({ venueId, venueName, initialMedia, initialStatus, isLive, onPreview, onConnect }) => {
    // every API call answers with the full, ordered media list, so it replaces this state
    const [media, setMedia] = useState(initialMedia);
    // a new room or room name sends an approved or rejected venue back for
    // review (the API does that); kept here so the notice stops warning after
    const [status, setStatus] = useState(initialStatus);
    const [newTitle, setNewTitle] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [error, setError] = useState("");
    const { run, pending } = useAsyncAction(setError);

    const rooms = media.filter((item) => item.type === "360");
    const remaining = MAX_ROOMS - rooms.length;
    const title = newTitle.trim();

    const handleAddRoom = () => run(async () => {
        if (!title) {
            throw new Error("Type the room's name first, for example \"Garden\".");
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsMultipleSelection: false,
            quality: 0.9,
            // 360° photos must not be cropped, or the sphere no longer closes
            allowsEditing: false,
            preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible
        });

        if (result.canceled || result.assets.length === 0) {
            return;
        }

        const asset = result.assets[0];
        if (!isPanoramaShape(asset)) {
            throw new Error(
                "That isn't a 360° photo. 360° photos are exactly twice as wide as they are tall " +
                "(for example 6000 × 3000). Take one with a 360° camera or a 360° camera app."
            );
        }

        setMedia(await venueApi.uploadVenuePanorama(
            venueId,
            await preparePhoto(asset, { maxSide: PANORAMA_MAX_SIDE }),
            title
        ));
        setNewTitle("");
        setStatus("pending");
    });

    const handleRename = (room, nextTitle) => run(async () => {
        const trimmed = nextTitle.trim();
        if (!trimmed) {
            throw new Error("A room needs a name.");
        }
        if (trimmed !== room.title) {
            setMedia(await venueApi.renameVenueMedia(venueId, room.id, trimmed));
            setStatus("pending");
        }
        setEditingId(null);
    });

    // Only the rooms move: photos keep their order, so the cover doesn't change.
    const handleMakeStart = (room) => run(async () => {
        const roomIds = [room.id, ...rooms.map((item) => item.id).filter((itemId) => itemId !== room.id)];
        const order = [...media.filter((item) => item.type !== "360").map((item) => item.id), ...roomIds];
        setMedia(await venueApi.reorderVenueMedia(venueId, order));
    });

    const handleDelete = async (room) => {
        if (!(await confirm(`Delete "${room.title}"?`, "This room will be removed from the tour.", "Delete"))) {
            return;
        }
        run(async () => setMedia(await venueApi.deleteVenueMedia(venueId, room.id)));
    };

    const header = (
        <View>
            <Text style={styles.hint}>
                Couples can walk through {venueName} from their phone. Add one 360° photo for each spot a
                guest could stand (entrance, garden, ballroom, terrace…), then connect them with arrows.
                A 360° photo is twice as wide as it is tall; take it with a 360° camera. Up to {MAX_ROOMS} rooms.
            </Text>

            <ReviewNotice status={status} isLive={isLive} action="Adding or renaming rooms" style={styles.hint} />
            <ErrorMessage message={error} />

            {remaining > 0 ? (
                <View style={styles.addBox}>
                    <TextField
                        label="Room name"
                        value={newTitle}
                        onChangeText={setNewTitle}
                        placeholder="e.g. Garden"
                        maxLength={MAX_TITLE}
                        autoCapitalize="words"
                        returnKeyType="done"
                        style={styles.noMargin}
                    />
                    <Button
                        title="Choose 360° photo"
                        onPress={handleAddRoom}
                        loading={pending && !editingId}
                        disabled={pending || !title}
                        style={styles.gap}
                    />
                </View>
            ) : (
                <Text style={styles.hint}>This tour has the maximum number of rooms.</Text>
            )}

            {rooms.length > 1 && (
                <Button title="Connect the rooms with arrows" onPress={onConnect} style={styles.preview} />
            )}
            {rooms.length > 0 && (
                <Button title="Preview the tour" variant="secondary" onPress={onPreview} style={styles.preview} />
            )}
        </View>
    );

    return (
        <FlatList
            style={styles.screen}
            contentContainerStyle={styles.content}
            data={rooms}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={header}
            ListEmptyComponent={
                <EmptyState title="No rooms yet" message="Add your first 360° photo to start the tour." />
            }
            renderItem={({ item, index }) => (
                <RoomRow
                    room={item}
                    isStart={index === 0}
                    editing={editingId === item.id}
                    disabled={pending}
                    onStartRename={() => setEditingId(item.id)}
                    onCancelRename={() => setEditingId(null)}
                    onRename={(nextTitle) => handleRename(item, nextTitle)}
                    onMakeStart={() => handleMakeStart(item)}
                    onDelete={() => handleDelete(item)}
                />
            )}
        />
    );
};

const RoomRow = ({ room, isStart, editing, disabled, onStartRename, onCancelRename, onRename, onMakeStart, onDelete }) => {
    const [draft, setDraft] = useState(room.title);

    return (
        <View style={styles.row}>
            <View>
                {/* the whole panorama squeezed into a strip: enough to recognise the room */}
                <Image source={{ uri: mediaUrl(room.url) }} style={styles.strip} accessibilityIgnoresInvertColors />
                {isStart && (
                    <View style={styles.startBadge}>
                        <Text style={styles.startText}>Tour starts here</Text>
                    </View>
                )}
            </View>

            {editing ? (
                <View style={styles.renameBox}>
                    <TextField
                        label="Room name"
                        value={draft}
                        onChangeText={setDraft}
                        maxLength={MAX_TITLE}
                        autoFocus
                        autoCapitalize="words"
                        onSubmitEditing={() => onRename(draft)}
                        style={styles.noMargin}
                    />
                    <View style={styles.rowActions}>
                        <RowAction label="Save" onPress={() => onRename(draft)} disabled={disabled} />
                        <RowAction label="Cancel" onPress={() => { setDraft(room.title); onCancelRename(); }} disabled={disabled} />
                    </View>
                </View>
            ) : (
                <>
                    <Text style={styles.roomTitle}>{room.title}</Text>
                    {(room.isPending || room.renamePending) && (
                        <Text style={styles.pendingNote}>
                            {room.isPending ? "New room, waiting for approval" : "New name, waiting for approval"}
                        </Text>
                    )}
                    <View style={styles.rowActions}>
                        <RowAction label="Rename" onPress={onStartRename} disabled={disabled} />
                        {!isStart && <RowAction label="Start here" onPress={onMakeStart} disabled={disabled} />}
                        <RowAction label="Delete" onPress={onDelete} disabled={disabled} danger />
                    </View>
                </>
            )}
        </View>
    );
};

const RowAction = ({ label, onPress, disabled, danger }) => (
    <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={8}
        style={({ pressed }) => [styles.action, (pressed || disabled) && styles.actionDimmed]}
    >
        <Text style={[styles.actionText, danger && styles.danger]}>{label}</Text>
    </Pressable>
);

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxl },
    padded: { padding: spacing.lg },
    hint: { ...typography.caption, lineHeight: 20, marginBottom: spacing.md },
    addBox: {
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.md,
        marginBottom: spacing.lg
    },
    noMargin: { marginBottom: 0 },
    gap: { marginTop: spacing.md },
    preview: { marginBottom: spacing.lg },
    row: { marginBottom: spacing.xl },
    strip: { width: "100%", aspectRatio: 2, borderRadius: radius.md, backgroundColor: colors.chip },
    startBadge: {
        position: "absolute",
        top: spacing.sm,
        left: spacing.sm,
        backgroundColor: colors.primary,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2
    },
    startText: { color: colors.onPrimary, fontSize: 12, fontWeight: "700" },
    roomTitle: { ...typography.subheading, marginTop: spacing.sm },
    pendingNote: { ...typography.caption, color: colors.warning, marginTop: 2 },
    renameBox: { marginTop: spacing.sm },
    rowActions: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.sm, minHeight: 24 },
    action: { paddingVertical: 2 },
    actionDimmed: { opacity: 0.5 },
    actionText: { fontSize: 14, fontWeight: "600", color: colors.primary },
    danger: { color: colors.danger }
});

export default VenueTourEditScreen;
