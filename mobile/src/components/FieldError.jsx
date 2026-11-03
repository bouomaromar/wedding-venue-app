import { StyleSheet, Text } from "react-native";
import { colors, spacing } from "../theme";

// Small red message under a form field; renders nothing when there's no error.
const FieldError = ({ message }) =>
    message ? <Text style={styles.text} accessibilityRole="alert">{message}</Text> : null;

const styles = StyleSheet.create({
    text: { color: colors.danger, fontSize: 13, marginTop: -spacing.sm, marginBottom: spacing.md }
});

export default FieldError;
