import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Button from "../../components/Button";
import Chip from "../../components/Chip";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import StatusBadge from "../../components/StatusBadge";
import PhotoGallery from "../../components/PhotoGallery";
import TextField from "../../components/TextField";
import FieldError from "../../components/FieldError";
import ReviewChanges from "../../components/ReviewChanges";
import FavoriteButton from "../../components/FavoriteButton";
import ReviewItem from "../../components/ReviewItem";
import StarRating from "../../components/StarRating";
import { useMyReview, useVenueReviews } from "../../hooks/useReviews";
import { formatDayLong } from "../../utils/dates";
import { useVenue } from "../../hooks/useVenues";
import useAsyncAction from "../../hooks/useAsyncAction";
import { deleteVenue, moderateVenue } from "../../api/venueApi";
import useAuth from "../../store/useAuth";
import confirm from "../../utils/confirm";
import { colors, formatPrice, formatPriceRange, radius, spacing, typography } from "../../theme";

// Shared by guests, couples and owners (pushed on top of any tab).
const VenueDetailsScreen = ({ route, navigation }) => {
    const { id, name } = route.params;
    const { user } = useAuth();
    const { data: venue, loading, error, reload } = useVenue(id);
    const reviews = useVenueReviews(id);
    const myReview = useMyReview(id, user?.role === "couple");
    const [actionError, setActionError] = useState("");
    const { run, pending: deleting } = useAsyncAction(setActionError);

    // the heart (couples only; it renders nothing for anyone else) sits in the header
    const canSave = venue?.status === "approved";
    useLayoutEffect(() => {
        navigation.setOptions({
            title: venue?.name ?? name ?? "Venue",
            headerRight: canSave ? () => <FavoriteButton venueId={id} venueName={venue?.name ?? name} size={24} /> : undefined
        });
    }, [navigation, venue?.name, name, id, canSave]);

    // reload when coming back from the edit or review screens (but not on first open)
    const firstFocus = useRef(true);
    const { refresh: refreshReviews } = reviews;
    const { reload: reloadMyReview } = myReview;
    useFocusEffect(useCallback(() => {
        if (firstFocus.current) {
            firstFocus.current = false;
            return;
        }
        reload();
        refreshReviews();
        reloadMyReview();
    }, [reload, refreshReviews, reloadMyReview]));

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
    const rooms = venue.media.filter((item) => item.type === "360");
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
            `"${venue.name}", its photos and its past booking requests will be removed. This can't be undone.`,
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
                        <OwnerReviewNote venue={venue} />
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
                            title={rooms.length > 0 ? `360° tour (${rooms.length} ${rooms.length === 1 ? "room" : "rooms"})` : "Add a 360° tour"}
                            variant="secondary"
                            onPress={() => navigation.navigate("VenueTourEdit", { id: venue.id, name: venue.name })}
                            style={styles.tourButton}
                        />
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
                    <Fact label="Price" value={venue.priceMin === null ? "On request" : `${formatPrice(venue.priceMin)}+`} />
                    <Fact
                        label="Rating"
                        value={venue.ratingCount > 0 ? `${venue.ratingAvg.toFixed(1)} ★ (${venue.ratingCount})` : "New"}
                    />
                </View>

                <Text style={styles.priceRange}>
                    {venue.priceMin === null
                        ? "Price on request: contact the venue for a quote."
                        : `Typical event price: ${formatPriceRange(venue.priceMin, venue.priceMax)}`}
                </Text>
                {/* the owner and admins see the real price plus this note */}
                {venue.showPrice === false && (
                    <Text style={styles.priceRange}>Hidden from couples: they see "Price on request".</Text>
                )}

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

                {venue.status === "approved" && (
                    <ReviewsSection
                        venue={venue}
                        reviews={reviews}
                        mine={isCouple ? myReview.data : null}
                        onWrite={() => navigation.navigate("ReviewForm", { venueId: venue.id, venueName: venue.name })}
                        onSeeAll={() => navigation.navigate("VenueReviews", {
                            venueId: venue.id,
                            name: venue.name,
                            ratingAvg: venue.ratingAvg,
                            ratingCount: venue.ratingCount
                        })}
                    />
                )}

                <Section title="Contact">
                    <Text style={typography.body}>{venue.owner.companyName}</Text>
                    {venue.owner.contactPhone ? <Text style={typography.caption}>{venue.owner.contactPhone}</Text> : null}
                    <Text style={typography.caption}>{venue.owner.contactEmail}</Text>
                </Section>

                <View style={styles.actions}>
                    {rooms.length > 0 ? (
                        <Button
                            title={rooms.length === 1 ? "Take the 360° tour" : `Take the 360° tour (${rooms.length} rooms)`}
                            variant="secondary"
                            onPress={() => navigation.navigate("VenueTour", { id: venue.id, name: venue.name })}
                        />
                    ) : (
                        <Button title="No virtual tour yet" variant="secondary" disabled />
                    )}
                    {isCouple && venue.status === "approved" && (
                        <>
                            <Button
                                title="Request to book"
                                onPress={() => navigation.navigate("BookingRequest", { venueId: venue.id, venueName: venue.name })}
                                style={styles.gap}
                            />
                            <Text style={styles.hint}>
                                Share your date, guests and budget. The venue's team contacts you directly to arrange the rest.
                            </Text>
                        </>
                    )}
                    {!user && <Text style={styles.hint}>Sign in to save venues and request a booking.</Text>}
                </View>
            </View>
        </ScrollView>
    );
};

const MIN_REASON = 5; // same as the API's venue.validator.js

// What an admin can do with a venue, depending on its current status.
// Rejecting opens a box for the reason, which the owner will see.
const AdminActions = ({ venue, onModerate, pending, error }) => {
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState("");
    const [reasonError, setReasonError] = useState("");

    const confirmReject = async () => {
        if (reason.trim().length < MIN_REASON) {
            setReasonError("Tell the owner what to fix (at least 5 characters)");
            return;
        }
        // close the box only once the rejection is saved; if it fails (e.g. no
        // Wi-Fi), the reason stays so the admin can just tap again
        if (await onModerate({ status: "rejected", reason: reason.trim() })) {
            setRejecting(false);
            setReason("");
        }
    };

    return (
        <View style={styles.adminBox}>
            <Text style={styles.adminTitle}>Admin review</Text>
            <Text style={styles.adminHint}>
                {venue.status === "pending" && (venue.isLive
                    ? "This venue is live. Couples see the approved version until you approve these changes."
                    : "Couples can't see this venue until you approve it.")}
                {venue.status === "approved" && "This venue is live. Featured venues are shown first."}
                {venue.status === "rejected" && (venue.isLive
                    ? "You rejected these changes. Couples still see the approved version."
                    : "This venue is hidden from couples.")}
            </Text>
            {venue.status === "rejected" && venue.rejectionReason ? (
                <Text style={styles.reasonText}>Reason given: {venue.rejectionReason}</Text>
            ) : null}
            {/* pending venues: what's new since the last approve / reject */}
            <ReviewChanges review={venue.review} />
            <ErrorMessage message={error} />

            {rejecting ? (
                <View>
                    <TextField
                        label="Why is it rejected? The owner will see this."
                        value={reason}
                        onChangeText={(text) => {
                            setReason(text);
                            setReasonError("");
                        }}
                        placeholder="e.g. Please add real photos of the venue"
                        multiline
                        maxLength={500}
                    />
                    <FieldError message={reasonError} />
                    <View style={styles.row}>
                        <Button title={venue.isLive ? "Reject changes" : "Reject venue"} onPress={confirmReject} disabled={pending} style={styles.flex} />
                        <Button title="Cancel" variant="secondary" onPress={() => setRejecting(false)} style={styles.flex} />
                    </View>
                </View>
            ) : (
                <View style={styles.row}>
                    {venue.status !== "approved" && (
                        <Button title={venue.isLive ? "Approve changes" : "Approve"} onPress={() => onModerate({ status: "approved" })} disabled={pending} style={styles.flex} />
                    )}
                    {venue.status !== "rejected" && (
                        <Button title="Reject" variant="secondary" onPress={() => setRejecting(true)} disabled={pending} style={styles.flex} />
                    )}
                </View>
            )}

            {venue.status === "approved" && !rejecting && (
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
};

// What the owner needs to know about their venue's review.
const OwnerReviewNote = ({ venue }) => {
    if (venue.status === "rejected") {
        return (
            <View style={[styles.note, styles.noteRejected]}>
                <Text style={[styles.noteTitle, styles.noteRejectedText]}>
                    {venue.isLive ? "Your changes weren't approved" : "Not approved"}
                </Text>
                {venue.rejectionReason ? (
                    <Text style={[styles.noteText, styles.noteRejectedText]}>{venue.rejectionReason}</Text>
                ) : null}
                <Text style={[styles.noteText, styles.noteRejectedText]}>
                    {venue.isLive
                        ? "Couples still see the approved version. Fix your changes and save to send them again."
                        : "Fix the details with \"Edit details\" and save. It will be sent for review again."}
                </Text>
            </View>
        );
    }
    if (venue.status === "pending") {
        return (
            <View style={[styles.note, styles.notePending]}>
                <Text style={[styles.noteText, styles.notePendingText]}>
                    {venue.isLive
                        ? "Your changes are waiting for an admin. Couples see the approved version until then; this page shows your changes."
                        : "Waiting for an admin to review it. Couples will see it once it's approved."}
                </Text>
            </View>
        );
    }
    return null;
};

const Fact = ({ label, value }) => (
    <View style={styles.fact}>
        <Text style={typography.caption}>{label}</Text>
        <Text style={styles.factValue}>{value}</Text>
    </View>
);

const PREVIEW_COUNT = 3;

// Average, the couple's own review (or how to write one), the newest reviews.
const ReviewsSection = ({ venue, reviews, mine, onWrite, onSeeAll }) => {
    const preview = reviews.items.slice(0, PREVIEW_COUNT);
    const total = venue.ratingCount;

    return (
        <Section title="Reviews">
            {total > 0 ? (
                <View style={styles.ratingSummary}>
                    <Text style={styles.ratingAverage}>{venue.ratingAvg.toFixed(1)}</Text>
                    <StarRating value={venue.ratingAvg} size={18} />
                    <Text style={typography.caption}>{total} {total === 1 ? "review" : "reviews"}</Text>
                </View>
            ) : (
                <Text style={typography.caption}>No reviews yet.</Text>
            )}

            <MyReviewBox mine={mine} onWrite={onWrite} />

            {preview.map((review, index) => (
                <ReviewItem key={review.id} review={review} last={index === preview.length - 1} />
            ))}
            {total > PREVIEW_COUNT && (
                <Button title={`See all ${total} reviews`} variant="link" onPress={onSeeAll} style={styles.seeAll} />
            )}
        </Section>
    );
};

// Couples only: their review with an Edit link, a button to write one once
// their booked wedding day has come, or when they'll be able to.
const MyReviewBox = ({ mine, onWrite }) => {
    if (!mine) {
        return null;
    }
    if (mine.review) {
        return (
            <View style={styles.myReview}>
                <View style={styles.myReviewTop}>
                    <Text style={styles.myReviewTitle}>Your review</Text>
                    <Button title="Edit" variant="link" onPress={onWrite} style={styles.editLink} />
                </View>
                <StarRating value={mine.review.rating} size={16} />
                {mine.review.comment ? <Text style={styles.myReviewText} numberOfLines={3}>{mine.review.comment}</Text> : null}
            </View>
        );
    }
    if (mine.canReview) {
        return (
            <View style={styles.myReview}>
                <Text style={styles.myReviewTitle}>How was your wedding here?</Text>
                <Button title="Write a review" variant="secondary" onPress={onWrite} style={styles.writeButton} />
            </View>
        );
    }
    if (mine.waitUntil) {
        return (
            <Text style={styles.waitNote}>You can review this venue after your wedding on {formatDayLong(mine.waitUntil)}.</Text>
        );
    }
    return null;
};

const Section = ({ title, children }) => (
    <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {children}
    </View>
);

const styles = StyleSheet.create({
    ratingSummary: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    ratingAverage: { fontSize: 22, fontWeight: "700", color: colors.text },
    myReview: {
        backgroundColor: colors.chip,
        borderRadius: radius.md,
        padding: spacing.md,
        marginTop: spacing.md,
        marginBottom: spacing.xs
    },
    myReviewTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    myReviewTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
    myReviewText: { ...typography.body, marginTop: spacing.xs },
    editLink: { paddingVertical: 0, minHeight: 0 },
    writeButton: { marginTop: spacing.sm },
    waitNote: { ...typography.caption, lineHeight: 19, marginTop: spacing.md },
    seeAll: { alignSelf: "flex-start" },
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingBottom: spacing.xxl },
    padded: { padding: spacing.lg },
    badge: { marginBottom: spacing.sm },
    ownerActions: { marginBottom: spacing.lg },
    row: { flexDirection: "row", gap: spacing.md },
    flex: { flex: 1 },
    tourButton: { marginTop: spacing.md },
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
    reasonText: { ...typography.body, fontSize: 14, marginBottom: spacing.md },
    note: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
    noteTitle: { fontSize: 15, fontWeight: "700", marginBottom: spacing.xs },
    noteText: { fontSize: 14, lineHeight: 20, marginTop: 2 },
    noteRejected: { backgroundColor: colors.dangerBackground },
    noteRejectedText: { color: colors.danger },
    notePending: { backgroundColor: colors.warningBackground },
    notePendingText: { color: colors.warning },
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
