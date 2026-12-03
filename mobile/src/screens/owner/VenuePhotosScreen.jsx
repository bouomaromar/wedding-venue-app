import { useLayoutEffect, useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import Button from "../../components/Button";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import EmptyState from "../../components/EmptyState";
import ReviewNotice from "../../components/ReviewNotice";
import useAsyncAction from "../../hooks/useAsyncAction";
import { useVenue } from "../../hooks/useVenues";
import * as venueApi from "../../api/venueApi";
import mediaUrl from "../../utils/mediaUrl";
import preparePhoto from "../../utils/preparePhoto";
import confirm from "../../utils/confirm";
import { colors, radius, spacing, typography } from "../../theme";

// Same limit as the API (media.service.js); the API is what enforces it.
const MAX_PHOTOS = 20;

// The owner's photo manager for one venue: add photos from the phone, pick the
// cover, delete. Opened from the venue's details, and right after creating a venue.
//   navigation.navigate("VenuePhotos", { id, name })
const VenuePhotosScreen = ({ route, navigation }) => {
    const { id, name, justCreated } = route.params;
    const { data: venue, loading, error, reload } = useVenue(id);

    useLayoutEffect(() => {
        navigation.setOptions({ title: "Photos" });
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
        <PhotoManager
            venueId={id}
            venueName={venue?.name ?? name}
            initialMedia={venue.media}
            initialStatus={venue.status}
            isLive={venue.isLive}
            justCreated={justCreated}
            onDone={() => navigation.goBack()}
        />
    );
};

const PhotoManager = ({ venueId, venueName, initialMedia, initialStatus, isLive, justCreated, onDone }) => {
    // every API call answers with the full, ordered list, so it replaces this state
    const [media, setMedia] = useState(initialMedia);
    // a new photo sends an approved or rejected venue back for review (the API
    // does that); kept here so the notice stops warning once it has happened
    const [status, setStatus] = useState(initialStatus);
    const [error, setError] = useState("");
    const [progress, setProgress] = useState(null); // e.g. { done: 1, total: 4 }
    const { run, pending } = useAsyncAction(setError);

    const photos = media.filter((item) => item.type === "photo");
    const remaining = MAX_PHOTOS - photos.length;

    const handleAddPhotos = () => run(async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsMultipleSelection: true,
            selectionLimit: remaining,
            orderedSelection: true,
            quality: 0.8,
            // iPhones store photos as HEIC; ask for JPEG so they show everywhere
            preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible
        });

        if (result.canceled || result.assets.length === 0) {
            return;
        }

        const assets = result.assets.slice(0, remaining);
        let uploaded = 0;
        try {
            // one at a time: simpler to report, and one failure doesn't lose the rest
            for (const asset of assets) {
                setProgress({ done: uploaded, total: assets.length });
                setMedia(await venueApi.uploadVenuePhoto(venueId, await preparePhoto(asset)));
                uploaded += 1;
            }
        } catch (uploadError) {
            const note = uploaded > 0 ? ` (${uploaded} of ${assets.length} were added)` : "";
            throw new Error(`${uploadError.message}${note}`);
        } finally {
            setProgress(null);
            if (uploaded > 0) {
                setStatus("pending");
            }
        }
    });

    const handleMakeCover = (photo) => run(async () => {
        const order = [photo.id, ...media.map((item) => item.id).filter((itemId) => itemId !== photo.id)];
        setMedia(await venueApi.reorderVenueMedia(venueId, order));
    });

    const handleDelete = async (photo) => {
        if (!(await confirm("Delete this photo?", "It will be removed from the venue.", "Delete"))) {
            return;
        }
        run(async () => setMedia(await venueApi.deleteVenueMedia(venueId, photo.id)));
    };

    const header = (
        <View>
            {justCreated && (
                <View style={styles.success}>
                    <Text style={styles.successText}>
                        {venueName} was saved. Add photos so couples can picture it, then an admin will review it.
                    </Text>
                </View>
            )}
            <Text style={styles.hint}>
                The first photo is the cover couples see in search results. Up to {MAX_PHOTOS} photos.
            </Text>
            <ReviewNotice status={status} isLive={isLive} action="Adding photos" style={styles.hint} />
            <ErrorMessage message={error} />
            <Button
                title={progress ? `Uploading ${progress.done + 1} of ${progress.total}…` : "Add photos"}
                onPress={handleAddPhotos}
                loading={pending && !progress}
                disabled={pending || remaining <= 0}
                style={styles.add}
            />
            {remaining <= 0 && <Text style={styles.hint}>This venue has the maximum number of photos.</Text>}
        </View>
    );

    return (
        <FlatList
            style={styles.screen}
            contentContainerStyle={styles.content}
            data={photos}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={styles.columns}
            ListHeaderComponent={header}
            ListEmptyComponent={
                <EmptyState title="No photos yet" message="Venues with photos get far more booking requests." />
            }
            renderItem={({ item, index }) => (
                <PhotoTile
                    photo={item}
                    isCover={index === 0}
                    disabled={pending}
                    onMakeCover={() => handleMakeCover(item)}
                    onDelete={() => handleDelete(item)}
                />
            )}
            ListFooterComponent={
                justCreated ? <Button title="Done" variant="secondary" onPress={onDone} style={styles.done} /> : null
            }
        />
    );
};

const PhotoTile = ({ photo, isCover, disabled, onMakeCover, onDelete }) => (
    <View style={styles.tile}>
        <View>
            <Image source={{ uri: mediaUrl(photo.url) }} style={styles.image} accessibilityIgnoresInvertColors />
            {isCover && (
                <View style={styles.coverBadge}>
                    <Text style={styles.coverText}>Cover</Text>
                </View>
            )}
            {photo.isPending && (
                <View style={styles.pendingBadge}>
                    <Text style={styles.pendingText}>Waiting for approval</Text>
                </View>
            )}
        </View>
        <View style={styles.tileActions}>
            {!isCover && <TileAction label="Make cover" onPress={onMakeCover} disabled={disabled} />}
            <TileAction label="Delete" onPress={onDelete} disabled={disabled} danger />
        </View>
    </View>
);

const TileAction = ({ label, onPress, disabled, danger }) => (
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
    success: {
        backgroundColor: colors.successBackground,
        borderRadius: radius.md,
        padding: spacing.md,
        marginBottom: spacing.lg
    },
    successText: { color: colors.success, fontSize: 14, lineHeight: 20 },
    hint: { ...typography.caption, lineHeight: 20, marginBottom: spacing.md },
    add: { marginBottom: spacing.lg },
    columns: { gap: spacing.md },
    tile: { flex: 1, maxWidth: "50%", marginBottom: spacing.lg },
    image: { width: "100%", aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.chip },
    coverBadge: {
        position: "absolute",
        top: spacing.sm,
        left: spacing.sm,
        backgroundColor: colors.primary,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2
    },
    coverText: { color: colors.onPrimary, fontSize: 12, fontWeight: "700" },
    // a photo added to a live venue: couples see it once an admin approves it
    pendingBadge: {
        position: "absolute",
        bottom: spacing.sm,
        left: spacing.sm,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        borderRadius: radius.sm,
        backgroundColor: colors.warningBackground
    },
    pendingText: { color: colors.warning, fontSize: 12, fontWeight: "700" },
    tileActions: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.sm, minHeight: 24 },
    action: { paddingVertical: 2 },
    actionDimmed: { opacity: 0.5 },
    actionText: { fontSize: 14, fontWeight: "600", color: colors.primary },
    danger: { color: colors.danger },
    done: { marginTop: spacing.md }
});

export default VenuePhotosScreen;
