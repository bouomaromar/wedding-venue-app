import { createElement, useLayoutEffect, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import Button from "../../components/Button";
import ErrorMessage from "../../components/ErrorMessage";
import LoadingView from "../../components/LoadingView";
import { useVenue } from "../../hooks/useVenues";
import { API_ORIGIN } from "../../config";
import mediaUrl from "../../utils/mediaUrl";
import { colors, spacing } from "../../theme";

const VIEWER_URL = `${API_ORIGIN}/viewer/`;
const DARK = "#1F1A17";

// Builds the viewer page address. The rooms travel in the part after "#",
// which the browser never sends to the server (see api/public/viewer/viewer.js).
const tourUrl = (rooms) => {
    const tour = {
        scenes: rooms.map((room) => ({ id: room.id, title: room.title, url: mediaUrl(room.url) })),
        start: 0
    };
    return `${VIEWER_URL}#${encodeURIComponent(JSON.stringify(tour))}`;
};

// The 360° virtual tour of a venue, for everyone (guests, couples, owners).
// The 3D work happens in a web page served by the API (Photo Sphere Viewer),
// shown here in a WebView: drag to look around, pinch to zoom, pick a room
// from the strip at the bottom, or turn on motion to look around by moving the phone.
//   navigation.navigate("VenueTour", { id, name })
const VenueTourScreen = ({ route, navigation }) => {
    const { id, name } = route.params;
    const { data: venue, loading, error, reload } = useVenue(id);

    useLayoutEffect(() => {
        navigation.setOptions({ title: venue?.name ?? name ?? "Virtual tour" });
    }, [navigation, venue?.name, name]);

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

    const rooms = venue.media.filter((item) => item.type === "360");
    if (rooms.length === 0) {
        return (
            <View style={[styles.screen, styles.centered]}>
                <Text style={styles.lightText}>This venue has no 360° tour yet.</Text>
            </View>
        );
    }

    return <TourView url={tourUrl(rooms)} />;
};

const TourView = ({ url }) => {
    const [status, setStatus] = useState("loading"); // loading | ready | error
    const [attempt, setAttempt] = useState(0); // changing the key reloads the viewer

    // messages the viewer page posts: { type: "ready" } or { type: "error", message }
    const handleMessage = (event) => {
        try {
            const message = JSON.parse(event.nativeEvent.data);
            if (message.type === "ready") {
                setStatus("ready");
            } else if (message.type === "error") {
                setStatus("error");
            }
        } catch {
            // not one of ours; ignore
        }
    };

    const retry = () => {
        setStatus("loading");
        setAttempt((value) => value + 1);
    };

    // Only the viewer page may load inside the WebView; any other link is blocked.
    const allowOnlyViewer = (request) => request.url.startsWith(VIEWER_URL) || request.url === "about:blank";

    return (
        <View style={styles.screen}>
            {Platform.OS === "web" ? (
                <WebFrame key={attempt} url={url} onLoad={() => setStatus("ready")} />
            ) : (
                <WebView
                    key={attempt}
                    source={{ uri: url }}
                    style={styles.webview}
                    originWhitelist={["http://*", "https://*"]}
                    onShouldStartLoadWithRequest={allowOnlyViewer}
                    onMessage={handleMessage}
                    onError={() => setStatus("error")}
                    onHttpError={() => setStatus("error")}
                    // dark while loading instead of a white flash
                    containerStyle={styles.webview}
                    javaScriptEnabled
                    setSupportMultipleWindows={false}
                    allowsBackForwardNavigationGestures={false}
                    bounces={false}
                    overScrollMode="never"
                />
            )}

            {status === "loading" && (
                <View style={[StyleSheet.absoluteFill, styles.centered, styles.screen]} pointerEvents="none">
                    <ActivityIndicator color={colors.accent} size="large" />
                    <Text style={[styles.lightText, styles.gap]}>Loading the tour…</Text>
                </View>
            )}

            {status === "error" && (
                <View style={[StyleSheet.absoluteFill, styles.centered, styles.screen]}>
                    <Text style={styles.lightText}>The tour couldn't be loaded. Check your connection and try again.</Text>
                    <Button title="Try again" onPress={retry} style={styles.gap} />
                </View>
            )}
        </View>
    );
};

// Expo web (browser) has no WebView; a plain iframe shows the same page.
const WebFrame = ({ url, onLoad }) => createElement("iframe", {
    src: url,
    title: "Virtual tour",
    onLoad,
    allow: "fullscreen; accelerometer; gyroscope",
    style: { border: 0, width: "100%", height: "100%", backgroundColor: DARK }
});

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: DARK },
    webview: { flex: 1, backgroundColor: DARK },
    padded: { padding: spacing.lg },
    centered: { alignItems: "center", justifyContent: "center", padding: spacing.xl },
    lightText: { color: colors.background, fontSize: 16, lineHeight: 22, textAlign: "center" },
    gap: { marginTop: spacing.lg }
});

export default VenueTourScreen;
