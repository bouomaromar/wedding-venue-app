import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Button from "../../components/Button";
import Chip from "../../components/Chip";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import StatusBadge from "../../components/StatusBadge";
import PhotoGallery from "../../components/PhotoGallery";
import { useVenue } from "../../hooks/useVenues";
import useAsyncAction from "../../hooks/useAsyncAction";
import { deleteVenue, moderateVenue } from "../../api/venueApi";
import useAuth from "../../store/useAuth";
import confirm from "../../utils/confirm";
import { colors, formatPrice, radius, spacing, typography } from "../../theme";

// Shared by guests, couples and owners (pushed on top of any tab).
const VenueDetailsScreen = ({ route, navigation }) => {
    const { id, name } = route.params;
    const { user } = useAuth();
    const { data: venue, loading, error, reload } = useVenue(id);
    const [actionError, setActionError] = useState("");
    const { run, pending: deleting } = useAsyncAction(setActionError);

    useLayoutEffect(() => {
        navigation.setOptions({ title: venue?.name ?? name ?? "Venue" });
    }, [navigation, venue?.name, name]);

    // reload when coming back from the edit screen (but not on first open)
    const firstFocus = useRef(true);
    useFocusEffect(useCallback(() => {
        if (firstFocus.current) {
            firstFocus.current = false;
            return;
        }
        reload();
    }, [reload]));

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

    const photos = venue.media.filter((item) => item.type === "photo");
    const hasTour = venue.media.some((item) => item.type === "360" || item.type === "splat");
    const isCouple = user?.role === "couple";
    const isAdmin = user?.role === "admin";

    // admin: approve / reject / feature, then show the venue as it is now
    const handleModerate = (changes) => run(async () => {
        await moderateVenue(venue.id, changes);
        await reload();
    });
    // the API decides what an owner may change; this only decides which buttons to show
    const isMyVenue = user?.role === "owner" && user.ownerProfile?.id === venue.owner.id;

    const handleDelete = async () => {
        const confirmed = await confirm(
            "Delete this venue?",
            `"${venue.name}" and its photos will be removed. This can't be undone.`,
            "Delete"
        );
        if (!confirmed) {
            return;
        }
        run(async () => {
            await deleteVenue(venue.id);
            navigation.goBack();
        });
    };

    return (
        <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
            <PhotoGallery photos={photos} />

            <View style={styles.padded}>
                {venue.status !== "approved" && <View style={styles.badge}><StatusBadge status={venue.status} /></View>}

                {isAdmin && (
                    <AdminActions venue={venue} onModerate={handleModerate} pending={deleting} error={actionError} />
                )}

                {isMyVenue && (
                    <View style={styles.ownerActions}>
                        <ErrorMessage message={actionError} />
                        <View style={styles.row}>
                            <Button
                                title="Edit details"
                                onPress={() => navigation.navigate("VenueForm", { id: venue.id })}
                                style={styles.flex}
                            />
                            <Button
                                title={photos.length > 0 ? `Photos (${photos.length})` : "Add photos"}
                                variant="secondary"
                                onPress={() => navigation.navigate("VenuePhotos", { id: venue.id, name: venue.name })}
                                style={styles.flex}
                            />
                        </View>
                        <Button
                            title="Delete venue"
                            variant="link"
                            onPress={handleDelete}
                            loading={deleting}
                            style={styles.deleteLink}
                        />
                    </View>
                )}

                <Text style={typography.title}>{venue.name}</Text>
                <Text style={styles.location}>
                    {venue.region}{venue.address ? ` · ${venue.address}` : ""}
                </Text>

                <View style={styles.facts}>
                    <Fact label="Guests" value={`${venue.capacityMin}–${venue.capacityMax}`} />
                    <Fact label="Price" value={`${formatPrice(venue.priceMin)}+`} />
                    <Fact
                        label="Rating"
                        value={venue.ratingCount > 0 ? `${venue.ratingAvg.toFixed(1)} ★ (${venue.ratingCount})` : "New"}
                    />
                </View>

                <Text style={styles.priceRange}>
                    Typical event price: {formatPrice(venue.priceMin)} – {formatPrice(venue.priceMax)}
                </Text>

                {venue.description ? <Text style={styles.description}>{venue.description}</Text> : null}

                {venue.styles.length > 0 && (
                    <Section title="Style">
                        <View style={styles.chips}>
                            {venue.styles.map((style) => <Chip key={style.id} label={style.name} />)}
                        </View>
                    </Section>
                )}

                {venue.amenities.length > 0 && (
                    <Section title="Amenities">
                        <View style={styles.chips}>
                            {venue.amenities.map((amenity) => <Chip key={amenity.id} label={amenity.name} />)}
                        </View>
                    </Section>
                )}

                <Section title="Contact">
                    <Text style={typography.body}>{venue.owner.companyName}</Text>
                    {venue.owner.contactPhone ? <Text style={typography.caption}>{venue.owner.contactPhone}</Text> : null}
                    <Text style={typography.caption}>{venue.owner.contactEmail}</Text>
                </Section>

                {/* placeholders for the next modules: tours and bookings */}
                <View style={styles.actions}>
                    <Button
                        title={hasTour ? "Virtual tour (coming soon)" : "No virtual tour yet"}
                        variant="secondary"
                        disabled
                    />
                    {isCouple && <Button title="Request this venue (coming soon)" disabled style={styles.gap} />}
                    {!user && <Text style={styles.hint}>Sign in to request a booking.</Text>}
                </View>
            </View>
        </ScrollView>
    );
};

// What an admin can do with a venue, depending on its current status.
const AdminActions = ({ venue, onModerate, pending, error }) => (
    <View style={styles.adminBox}>
        <Text style={styles.adminTitle}>Admin review</Text>
        <Text style={styles.adminHint}>
            {venue.status === "pending" && "Couples can't see this venue until you approve it."}
            {venue.status === "approved" && "This venue is live. Featured venues are shown first."}
            {venue.status === "rejected" && "This venue is hidden from couples."}
        </Text>
        <ErrorMessage message={error} />
        <View style={styles.row}>
            {venue.status !== "approved" && (
                <Button title="Approve" onPress={() => onModerate({ status: "approved" })} disabled={pending} style={styles.flex} />
            )}
            {venue.status !== "rejected" && (
                <Button title="Reject" variant="secondary" onPress={() => onModerate({ status: "rejected" })} disabled={pending} style={styles.flex} />
            )}
        </View>
        {venue.status === "approved" && (
            <Button
                title={venue.isFeatured ? "Remove from featured" : "Feature this venue"}
                variant="link"
                onPress={() => onModerate({ isFeatured: !venue.isFeatured })}
                disabled={pending}
                style={styles.featureLink}
            />
        )}
    </View>
);

const Fact = ({ label, value }) => (
    <View style={styles.fact}>
        <Text style={typography.caption}>{label}</Text>
        <Text style={styles.factValue}>{value}</Text>
    </View>
);

const Section = ({ title, children }) => (
    <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {children}
    </View>
);

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingBottom: spacing.xxl },
    padded: { padding: spacing.lg },
    badge: { marginBottom: spacing.sm },
    ownerActions: { marginBottom: spacing.lg },
    row: { flexDirection: "row", gap: spacing.md },
    flex: { flex: 1 },
    deleteLink: { alignSelf: "center", marginTop: spacing.xs },
    adminBox: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        padding: spacing.md,
        marginBottom: spacing.lg
    },
    adminTitle: { ...typography.subheading, marginBottom: spacing.xs },
    adminHint: { ...typography.caption, lineHeight: 20, marginBottom: spacing.md },
    featureLink: { alignSelf: "center", marginTop: spacing.xs },
    location: { ...typography.caption, marginTop: spacing.xs },
    facts: {
        flexDirection: "row",
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        marginTop: spacing.lg,
        paddingVertical: spacing.md
    },
    fact: { flex: 1, alignItems: "center" },
    factValue: { ...typography.subheading, marginTop: 2 },
    priceRange: { ...typography.caption, marginTop: spacing.sm },
    description: { ...typography.body, marginTop: spacing.lg },
    section: { marginTop: spacing.xl },
    sectionTitle: { ...typography.subheading, marginBottom: spacing.sm },
    chips: { flexDirection: "row", flexWrap: "wrap" },
    actions: { marginTop: spacing.xl },
    gap: { marginTop: spacing.sm },
    hint: { ...typography.caption, textAlign: "center", marginTop: spacing.md }
});

export default VenueDetailsScreen;
