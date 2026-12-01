import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Button from "../../components/Button";
import Chip from "../../components/Chip";
import EmptyState from "../../components/EmptyState";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import StatusBadge from "../../components/StatusBadge";
import { useReceivedRequests } from "../../hooks/useBookings";
import useAsyncAction from "../../hooks/useAsyncAction";
import { updateRequestStatus } from "../../api/bookingApi";
import { callLink, emailLink, openLink, whatsAppLink } from "../../utils/contactLinks";
import { formatDayLong, formatDayShort, formatSentDate } from "../../utils/dates";
import { colors, formatPrice, radius, spacing, typography } from "../../theme";

const FILTERS = [
    { id: "", name: "All" },
    { id: "new", name: "New" },
    { id: "contacted", name: "Contacted" },
    { id: "booked", name: "Booked" },
    { id: "declined", name: "Declined" },
    { id: "cancelled", name: "Cancelled" }
];

const METHOD_LABELS = { call: "a phone call", whatsapp: "WhatsApp", email: "email" };

// What the owner can mark next, from the current status. Any order is allowed
// (plans change), except a request the couple cancelled.
const NEXT_STATUSES = [
    { status: "contacted", title: "Contacted" },
    { status: "booked", title: "Booked" },
    { status: "declined", title: "Declined" }
];

// Booking requests from couples for any of the owner's venues. The team
// contacts the couple privately (call, WhatsApp or email straight from here)
// and records how it went, which the couple sees in their Bookings tab.
const RequestsScreen = ({ navigation }) => {
    const [filter, setFilter] = useState("");
    const { items, meta, loading, refreshing, loadingMore, error, refresh, loadMore } = useReceivedRequests(filter);
    const [actionError, setActionError] = useState("");
    const { run, pending } = useAsyncAction(setActionError);

    // the tab's badge: requests nobody has handled yet
    useEffect(() => {
        if (meta.newCount !== undefined) {
            navigation.setOptions({ tabBarBadge: meta.newCount > 0 ? meta.newCount : undefined });
        }
    }, [navigation, meta.newCount]);

    // new requests arrive while the owner is elsewhere
    const firstFocus = useRef(true);
    useFocusEffect(useCallback(() => {
        if (firstFocus.current) {
            firstFocus.current = false;
            return;
        }
        refresh();
    }, [refresh]));

    const handleStatus = (request, status) => run(async () => {
        await updateRequestStatus(request.id, status);
        await refresh();
    });

    return (
        <FlatList
            style={styles.list}
            contentContainerStyle={styles.content}
            data={loading ? [] : items}
            keyExtractor={(request) => request.id}
            renderItem={({ item }) => (
                <RequestCard request={item} onStatus={handleStatus} pending={pending} />
            )}
            ListHeaderComponent={
                <>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                        {FILTERS.map((option) => (
                            <Chip
                                key={option.id || "all"}
                                label={option.id === "new" && meta.newCount ? `New (${meta.newCount})` : option.name}
                                selected={filter === option.id}
                                onPress={() => setFilter(option.id)}
                            />
                        ))}
                    </ScrollView>
                    <ErrorMessage message={error || actionError} onRetry={error ? refresh : undefined} />
                </>
            }
            ListEmptyComponent={
                loading ? <LoadingView /> : !error && (
                    <EmptyState
                        title={filter ? "Nothing here" : "No requests yet"}
                        message={filter
                            ? "No requests with this status."
                            : "When a couple asks for one of your approved venues, their date, guests, budget and contact details show up here."}
                    />
                )
            }
            ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.primary} style={styles.footer} /> : null}
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        />
    );
};

const RequestCard = ({ request, onStatus, pending }) => {
    const { couple, contactPhone, contactMethod } = request;
    const greeting = `Hello ${couple.name}, this is ${request.venue.name} about your wedding on ${formatDayLong(request.eventDate)}.`;
    const subject = `Your wedding at ${request.venue.name}`;

    const contacts = {
        call: { title: `Call ${contactPhone}`, url: callLink(contactPhone) },
        whatsapp: { title: "WhatsApp", url: whatsAppLink(contactPhone, greeting) },
        email: { title: "Email", url: emailLink(couple.email, subject) }
    };
    const others = Object.keys(contacts).filter((method) => method !== contactMethod);

    return (
        <View style={styles.card}>
            <View style={styles.top}>
                <View style={styles.flex}>
                    <Text style={styles.coupleName}>{couple.name}</Text>
                    <Text style={typography.caption}>for {request.venue.name}</Text>
                </View>
                <StatusBadge status={request.status} />
            </View>

            <View style={styles.facts}>
                <Fact label="Date" value={formatDayShort(request.eventDate)} />
                <Fact label="Guests" value={String(request.guestCount)} />
                <Fact label="Budget" value={formatPrice(request.budget)} />
            </View>

            {request.message ? <Text style={styles.message}>“{request.message}”</Text> : null}

            <Text style={styles.contactInfo}>
                {contactPhone} · {couple.email}
                {"\n"}Prefers {METHOD_LABELS[contactMethod]}
            </Text>

            {request.status === "cancelled" ? (
                <Text style={styles.cancelled}>The couple cancelled this request.</Text>
            ) : (
                <>
                    <Button title={contacts[contactMethod].title} onPress={() => openLink(contacts[contactMethod].url)} />
                    <View style={styles.row}>
                        {others.map((method) => (
                            <Button
                                key={method}
                                title={contacts[method].title}
                                variant="link"
                                onPress={() => openLink(contacts[method].url)}
                                style={styles.flex}
                            />
                        ))}
                    </View>
                    <Text style={styles.updateLabel}>Update status</Text>
                    <View style={styles.statusRow}>
                        {NEXT_STATUSES.filter((next) => next.status !== request.status).map((next) => (
                            <Button
                                key={next.status}
                                title={next.title}
                                variant="secondary"
                                onPress={() => onStatus(request, next.status)}
                                disabled={pending}
                                style={styles.statusButton}
                            />
                        ))}
                    </View>
                </>
            )}
            <Text style={styles.sent}>Sent {formatSentDate(request.createdAt)}</Text>
        </View>
    );
};

const Fact = ({ label, value }) => (
    <View style={styles.fact}>
        <Text style={styles.factLabel}>{label}</Text>
        <Text style={styles.factValue}>{value}</Text>
    </View>
);

const styles = StyleSheet.create({
    list: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, flexGrow: 1 },
    filters: { gap: spacing.sm, paddingBottom: spacing.md },
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.md,
        marginBottom: spacing.md
    },
    top: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
    flex: { flex: 1 },
    coupleName: { ...typography.subheading },
    facts: { flexDirection: "row", marginTop: spacing.md, marginBottom: spacing.sm },
    fact: { flex: 1 },
    factLabel: { fontSize: 12, color: colors.textMuted },
    factValue: { fontSize: 15, fontWeight: "600", color: colors.text, marginTop: 2 },
    message: { ...typography.body, fontStyle: "italic", marginBottom: spacing.sm },
    contactInfo: { ...typography.caption, lineHeight: 19, marginBottom: spacing.md },
    row: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
    updateLabel: { fontSize: 12, fontWeight: "600", color: colors.textMuted, marginTop: spacing.md },
    statusRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xs },
    statusButton: { flexGrow: 1, minWidth: 96 },
    cancelled: { ...typography.caption, fontStyle: "italic" },
    sent: { fontSize: 12, color: colors.textMuted, marginTop: spacing.md },
    footer: { marginVertical: spacing.lg }
});

export default RequestsScreen;
