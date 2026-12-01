import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import VenueCard from "../../components/VenueCard";
import Chip from "../../components/Chip";
import ErrorMessage from "../../components/ErrorMessage";
import EmptyState from "../../components/EmptyState";
import LoadingView from "../../components/LoadingView";
import useFetch from "../../hooks/useFetch";
import { useVenues } from "../../hooks/useVenues";
import { getRegions } from "../../api/lookupApi";
import { colors, radius, spacing, typography } from "../../theme";

// a description takes longer to type than a name, so wait a little longer
const SEARCH_DELAY_MS = 700;

// tap one to try it; they also show couples what kind of text works
const EXAMPLES = [
    "nature and outdoor",
    "sea view sunset wedding in the north",
    "elegant historic palace for 300 guests",
    "small modern rooftop in Beirut, budget 20k"
];

// Browse approved venues. Couples (and guests) describe what they want in
// their own words; the API reads the description, filters and ranks venues
// (GET /venues?q=...), and says what it understood.
const ExploreScreen = ({ navigation }) => {
    const [text, setText] = useState("");
    const [query, setQuery] = useState("");
    const [region, setRegion] = useState(null);
    const { data: regions } = useFetch(getRegions, []);

    // wait until typing pauses before searching, instead of one request per letter
    useEffect(() => {
        const timer = setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS);
        return () => clearTimeout(timer);
    }, [text]);

    const filters = useMemo(() => ({ q: query, region }), [query, region]);
    const { items, total, meta, loading, refreshing, loadingMore, error, refresh, loadMore } = useVenues(filters);
    const understood = query ? meta.understood ?? [] : [];

    const runExample = (example) => {
        setText(example);
        setQuery(example);
    };

    const clear = () => {
        setText("");
        setQuery("");
    };

    const header = (
        <View>
            <Text style={styles.prompt}>Describe your dream venue</Text>
            <View style={styles.searchBox}>
                <TextInput
                    style={styles.search}
                    value={text}
                    onChangeText={setText}
                    placeholder="e.g. an outdoor garden near the mountains for 200 guests, with parking"
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel="Describe your dream venue"
                    multiline
                    maxLength={500}
                    // Return searches right away instead of adding a new line
                    submitBehavior="blurAndSubmit"
                    returnKeyType="search"
                    onSubmitEditing={() => setQuery(text.trim())}
                />
                {text.length > 0 && (
                    <Pressable onPress={clear} accessibilityRole="button" accessibilityLabel="Clear description" hitSlop={10} style={styles.clear}>
                        <Text style={styles.clearText}>Clear</Text>
                    </Pressable>
                )}
            </View>

            {!query && (
                <View style={styles.examples}>
                    <Text style={styles.examplesLabel}>Try:</Text>
                    <View style={styles.wrap}>
                        {EXAMPLES.map((example) => <Chip key={example} label={example} onPress={() => runExample(example)} />)}
                    </View>
                </View>
            )}

            {understood.length > 0 && (
                <View style={styles.understood} accessibilityLabel={`Looking for ${understood.map((item) => item.label).join(", ")}`}>
                    <Text style={styles.understoodLabel}>Looking for:</Text>
                    <Text style={styles.understoodText}>{understood.map((item) => item.label).join(" · ")}</Text>
                </View>
            )}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
                <Chip label="All regions" selected={!region} onPress={() => setRegion(null)} />
                {regions.map((name) => (
                    <Chip key={name} label={name} selected={region === name} onPress={() => setRegion(name)} />
                ))}
            </ScrollView>
            <ErrorMessage message={error} onRetry={refresh} />
            {!loading && !error && total > 0 && (
                <Text style={styles.count}>
                    {total} {total === 1 ? "venue" : "venues"}{query ? ", best match first" : ""}
                </Text>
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
                <VenueCard venue={item} onPress={() => navigation.navigate("VenueDetails", { id: item.id, name: item.name })} />
            )}
            ListHeaderComponent={header}
            ListEmptyComponent={
                loading ? <LoadingView /> : !error && (
                    <EmptyState
                        title="No venues match"
                        message={query
                            ? "No venue has all of that. Try fewer details, a bigger budget or another region."
                            : "Try another region."}
                    />
                )
            }
            ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.primary} style={styles.footer} /> : null}
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
            keyboardShouldPersistTaps="handled"
        />
    );
};

const styles = StyleSheet.create({
    list: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg },
    prompt: { ...typography.subheading, marginBottom: spacing.sm },
    searchBox: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        backgroundColor: colors.surface
    },
    search: {
        minHeight: 72,
        maxHeight: 140,
        paddingHorizontal: spacing.md,
        paddingTop: spacing.md,
        paddingBottom: spacing.md,
        fontSize: 16,
        lineHeight: 22,
        color: colors.text,
        textAlignVertical: "top"
    },
    clear: { alignSelf: "flex-end", paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
    clearText: { fontSize: 14, fontWeight: "600", color: colors.primary },
    examples: { marginTop: spacing.md },
    examplesLabel: { ...typography.caption, marginBottom: spacing.xs },
    wrap: { flexDirection: "row", flexWrap: "wrap" },
    understood: {
        marginTop: spacing.md,
        backgroundColor: colors.chip,
        borderRadius: radius.md,
        padding: spacing.md
    },
    understoodLabel: { fontSize: 12, fontWeight: "700", color: colors.accent, textTransform: "uppercase", letterSpacing: 0.5 },
    understoodText: { ...typography.body, fontSize: 14, marginTop: 2 },
    chips: { marginTop: spacing.md, marginBottom: spacing.sm },
    count: { ...typography.caption, marginBottom: spacing.md },
    footer: { marginVertical: spacing.lg }
});

export default ExploreScreen;
