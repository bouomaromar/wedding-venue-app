import { useLayoutEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import FormLayout from "../../components/FormLayout";
import TextField from "../../components/TextField";
import ChipSelect from "../../components/ChipSelect";
import FieldError from "../../components/FieldError";
import Button from "../../components/Button";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import useForm from "../../hooks/useForm";
import useAsyncAction from "../../hooks/useAsyncAction";
import { useVenueFormData } from "../../hooks/useVenues";
import * as venueApi from "../../api/venueApi";
import * as lookupApi from "../../api/lookupApi";
import { emptyVenueForm, toFormValues, toPayload, validateVenueForm } from "./venueForm";
import { colors, spacing, typography } from "../../theme";

// One screen for both adding and editing a venue.
//   navigation.navigate("VenueForm")            -> add a new venue
//   navigation.navigate("VenueForm", { id })    -> edit that venue
//
// It's split in two components:
//   VenueFormScreen loads what the form needs (regions, styles, amenities, and
//   the venue itself when editing), showing a spinner or error meanwhile.
//   VenueForm only renders once everything is loaded, so it can start with the
//   right values instead of having to sync them in later.
const VenueFormScreen = ({ route, navigation }) => {
    const id = route.params?.id;
    const isEditing = Boolean(id);

    useLayoutEffect(() => {
        navigation.setOptions({ title: isEditing ? "Edit venue" : "Add venue" });
    }, [navigation, isEditing]);

    const { data, loading, error, reload } = useVenueFormData(id);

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
        <VenueForm
            venueId={id}
            initialValues={data.venue ? toFormValues(data.venue) : emptyVenueForm}
            venueStatus={data.venue?.status}
            options={data}
            onSaved={(saved) => {
                if (isEditing) {
                    // the details screen reloads itself when it comes back into focus
                    navigation.goBack();
                } else {
                    // a new venue goes straight to adding photos; "back" from
                    // there returns to My Venues, not to this form
                    navigation.replace("VenuePhotos", { id: saved.id, name: saved.name, justCreated: true });
                }
            }}
        />
    );
};

// Shown above "Save changes": an owner's real changes to a reviewed venue send
// it back to an admin (the API decides; this just says so up front).
const REVIEW_NOTES = {
    approved: "Saving changes sends this venue back for review. Couples won't see it until an admin approves it again.",
    rejected: "Saving your changes sends this venue for review again."
};

const VenueForm = ({ venueId, initialValues, venueStatus, options, onSaved }) => {
    const { form, handleChange } = useForm(initialValues);
    const [error, setError] = useState("");
    const { run, pending } = useAsyncAction(setError);

    // Show field errors only after the first save attempt, then update them
    // live as the owner fixes each field.
    const [triedToSave, setTriedToSave] = useState(false);
    const fieldErrors = triedToSave ? validateVenueForm(form) : {};
    const hasFieldErrors = Object.keys(fieldErrors).length > 0;

    const handleSave = () => {
        setTriedToSave(true);
        if (Object.keys(validateVenueForm(form)).length > 0) {
            return;
        }

        run(async () => {
            const payload = toPayload(form);
            const saved = venueId
                ? await venueApi.updateVenue(venueId, payload)
                : await venueApi.createVenue(payload);
            onSaved(saved);
        });
    };

    // amenities can grow while the form is open (the owner adds their own)
    const [amenityOptions, setAmenityOptions] = useState(options.amenities);
    const handleAmenityAdded = (amenity) => {
        setAmenityOptions((prev) => (prev.some((item) => item.id === amenity.id)
            ? prev
            : [...prev, amenity].sort((a, b) => a.name.localeCompare(b.name))));
        // select it, unless it already was (e.g. typed the name of a picked one)
        if (!form.amenityIds.includes(amenity.id)) {
            handleChange("amenityIds")([...form.amenityIds, amenity.id]);
        }
    };

    return (
        <FormLayout>
            {!venueId && (
                <Text style={styles.intro}>
                    New venues are checked by an admin before couples can see them. You can edit them any time.
                </Text>
            )}

            <TextField
                label="Venue name"
                value={form.name}
                onChangeText={handleChange("name")}
                placeholder="e.g. Cedar Garden Estate"
                maxLength={150}
            />
            <FieldError message={fieldErrors.name} />

            <Text style={styles.label}>Region</Text>
            <ChipSelect options={options.regions} value={form.region} onChange={handleChange("region")} />
            <FieldError message={fieldErrors.region} />

            <TextField
                label="Address (optional)"
                value={form.address}
                onChangeText={handleChange("address")}
                placeholder="Town or street"
                maxLength={255}
                style={styles.afterChips}
            />

            <Text style={styles.label}>Number of guests</Text>
            <View style={styles.row}>
                <TextField
                    label="Minimum"
                    value={form.capacityMin}
                    onChangeText={handleChange("capacityMin")}
                    keyboardType="number-pad"
                    placeholder="50"
                    style={styles.half}
                />
                <TextField
                    label="Maximum"
                    value={form.capacityMax}
                    onChangeText={handleChange("capacityMax")}
                    keyboardType="number-pad"
                    placeholder="300"
                    style={styles.half}
                />
            </View>
            <FieldError message={fieldErrors.capacity} />

            <Text style={styles.label}>Price for the event (USD)</Text>
            <View style={styles.row}>
                <TextField
                    label="From"
                    value={form.priceMin}
                    onChangeText={handleChange("priceMin")}
                    keyboardType="number-pad"
                    placeholder="10000"
                    style={styles.half}
                />
                <TextField
                    label="Up to"
                    value={form.priceMax}
                    onChangeText={handleChange("priceMax")}
                    keyboardType="number-pad"
                    placeholder="25000"
                    style={styles.half}
                />
            </View>
            <FieldError message={fieldErrors.price} />

            <View style={styles.switchRow}>
                <View style={styles.switchText}>
                    <Text style={styles.switchLabel}>Show my price to couples</Text>
                    <Text style={styles.switchHint}>
                        {form.showPrice
                            ? "Couples see your price range."
                            : "Couples see \"Price on request\". Your venue still appears when their budget fits your price."}
                    </Text>
                </View>
                <Switch
                    value={form.showPrice}
                    onValueChange={handleChange("showPrice")}
                    trackColor={{ true: colors.primary, false: colors.border }}
                    accessibilityLabel="Show my price to couples"
                />
            </View>

            <TextField
                label="Description (optional)"
                value={form.description}
                onChangeText={handleChange("description")}
                placeholder="What makes this venue special?"
                multiline
                maxLength={2000}
                style={styles.description}
            />
            <FieldError message={fieldErrors.description} />

            <Text style={styles.label}>Style</Text>
            <Text style={styles.hint}>Pick all that fit. Couples filter and get recommendations by style.</Text>
            <ChipSelect multiple options={options.styleTags} value={form.styleIds} onChange={handleChange("styleIds")} />

            <Text style={[styles.label, styles.afterChips]}>Amenities</Text>
            <ChipSelect multiple options={amenityOptions} value={form.amenityIds} onChange={handleChange("amenityIds")} />
            <AddAmenity onAdded={handleAmenityAdded} />

            <View style={styles.footer}>
                {/* field problems first; otherwise whatever the API answered */}
                <ErrorMessage message={hasFieldErrors ? "Please fix the fields marked in red." : error} />
                {REVIEW_NOTES[venueStatus] ? <Text style={styles.reviewNote}>{REVIEW_NOTES[venueStatus]}</Text> : null}
                <Button title={venueId ? "Save changes" : "Save and add photos"} onPress={handleSave} loading={pending} />
            </View>
        </FormLayout>
    );
};

// "Missing something?" input under the amenities. The API reuses an existing
// amenity when the name matches one (in any upper/lower case), so typing
// "parking" just selects Parking instead of creating a duplicate.
const AddAmenity = ({ onAdded }) => {
    const [name, setName] = useState("");
    const [error, setError] = useState("");
    const { run, pending } = useAsyncAction(setError);

    const handleAdd = () => {
        const trimmed = name.trim();
        if (trimmed.length < 2 || trimmed.length > 50) {
            setError("Amenity name must be between 2 and 50 characters");
            return;
        }
        run(async () => {
            onAdded(await lookupApi.addAmenity(trimmed));
            setName("");
        });
    };

    return (
        <View style={styles.addAmenity}>
            <View style={styles.addRow}>
                <TextField
                    label="Missing something? Add your own amenity"
                    value={name}
                    onChangeText={(text) => {
                        setName(text);
                        setError("");
                    }}
                    placeholder="e.g. Infinity pool"
                    maxLength={50}
                    returnKeyType="done"
                    onSubmitEditing={handleAdd}
                    style={styles.addInput}
                />
                <Button title="Add" variant="secondary" onPress={handleAdd} loading={pending} style={styles.addButton} />
            </View>
            <FieldError message={error} />
        </View>
    );
};

const styles = StyleSheet.create({
    padded: { padding: spacing.lg },
    intro: { ...typography.caption, lineHeight: 20, marginBottom: spacing.xl },
    label: { fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: spacing.sm },
    hint: { ...typography.caption, marginTop: -spacing.xs, marginBottom: spacing.sm },
    afterChips: { marginTop: spacing.md },
    row: { flexDirection: "row", gap: spacing.md },
    half: { flex: 1 },
    switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.lg },
    switchText: { flex: 1 },
    switchLabel: { fontSize: 15, fontWeight: "600", color: colors.text },
    switchHint: { ...typography.caption, lineHeight: 18, marginTop: 2 },
    description: { marginBottom: spacing.lg },
    footer: { marginTop: spacing.xl, marginBottom: spacing.xxl },
    reviewNote: { ...typography.caption, lineHeight: 20, marginBottom: spacing.md },
    addAmenity: { marginTop: spacing.md },
    addRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
    addInput: { flex: 1 },
    addButton: { marginBottom: spacing.lg, minWidth: 72 }
});

export default VenueFormScreen;
