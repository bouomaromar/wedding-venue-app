import { Alert, Platform } from "react-native";

// A short message with an OK button (React Native's Alert shows nothing in a
// web browser, so web uses window.alert, like confirm.js).
const notify = (title, message) => {
    if (Platform.OS === "web") {
        window.alert(message ? `${title}\n\n${message}` : title);
        return;
    }
    Alert.alert(title, message);
};

export default notify;
