import { StyleSheet, Text } from "react-native";
import { typography } from "../theme";

// Tells an owner, before they change an approved or rejected venue, that the
// change goes to an admin first (the API decides; this just says so up front).
//   <ReviewNotice status={venue.status} action="Adding photos" />
// `action` starts the sentence: "Saving changes", "Adding photos"...
// Shows nothing for a pending venue: it's already waiting for review.
const ReviewNotice = ({ status, action, style }) => {
    const text = {
        approved: `${action} sends this venue back for review. Couples won't see it until an admin approves it again.`,
        rejected: `${action} sends this venue for review again.`
    }[status];

    return text ? <Text style={[styles.note, style]}>{text}</Text> : null;
};

const styles = StyleSheet.create({
    note: { ...typography.caption, lineHeight: 20 }
});

export default ReviewNotice;
