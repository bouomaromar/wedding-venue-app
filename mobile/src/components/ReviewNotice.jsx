import { StyleSheet, Text } from "react-native";
import { typography } from "../theme";

// Tells an owner, before they change a venue, that the change goes to an
// admin first (the API decides; this just says so up front).
//   <ReviewNotice status={venue.status} isLive={venue.isLive} action="Adding photos" />
// `action` starts the sentence: "Saving changes", "Adding photos"...
// A live venue stays visible: couples keep the approved version until the
// changes are approved. A venue that isn't live yet just goes (back) to review.
const ReviewNotice = ({ status, isLive, action, style }) => {
    const text = isLive
        ? `${action} goes to an admin first. Couples keep seeing the approved version until then.`
        : { rejected: `${action} sends this venue for review again.` }[status];

    return text ? <Text style={[styles.note, style]}>{text}</Text> : null;
};

const styles = StyleSheet.create({
    note: { ...typography.caption, lineHeight: 20 }
});

export default ReviewNotice;
