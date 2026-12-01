import { Alert, Platform } from "react-native";

// Asks the user to confirm something destructive. Resolves true or false.
//   if (await confirm("Delete venue?", "This can't be undone.", "Delete")) { ... }
// React Native's Alert has no buttons in a web browser, so web uses window.confirm.
const confirm = (title, message, confirmLabel = "OK") => {
    if (Platform.OS === "web") {
        return Promise.resolve(window.confirm(`${title}\n\n${message}`));
    }

    return new Promise((resolve) => {
        Alert.alert(title, message, [
            { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
            { text: confirmLabel, style: "destructive", onPress: () => resolve(true) }
        ], { cancelable: true, onDismiss: () => resolve(false) });
    });
};

export default confirm;
