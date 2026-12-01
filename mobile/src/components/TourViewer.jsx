import { createElement, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import Button from "./Button";
import { API_ORIGIN } from "../config";
import mediaUrl from "../utils/mediaUrl";
import { colors, spacing } from "../theme";

const VIEWER_URL = `${API_ORIGIN}/viewer/`;
export const TOUR_DARK = "#1F1A17";

// Turns the venue's media and arrows into what the viewer page reads.
// Only 360° photos are spots; their order is the tour order (first = start).
export const buildTour = (media, tourLinks = []) => ({
    scenes: media
        .filter((item) => item.type === "360")
        .map((item) => ({ id: item.id, title: item.title, url: mediaUrl(item.url) })),
    links: tourLinks.map((link) => ({
        id: link.id,
        from: link.fromMediaId,
        to: link.toMediaId,
        yaw: link.yaw,
        pitch: link.pitch
    }))
});

// The tour travels in the part after "#", which is never sent to the server
// (see api/public/viewer/viewer.js for the format).
const viewerUrl = (tour) => `${VIEWER_URL}#${encodeURIComponent(JSON.stringify(tour))}`;

// Shows the 360° viewer page (Photo Sphere Viewer, served by the API): in a
// WebView on phones, in an iframe in the browser build. Handles loading and
// errors, and passes every other message from the page to onMessage
// ({ type: "spot" | "place" | "link-tap", ... }).
const TourViewer = ({ tour, onMessage, style }) => {
    const [status, setStatus] = useState("loading"); // loading | ready | error
    const [attempt, setAttempt] = useState(0); // changing the key reloads the viewer
    const url = viewerUrl(tour);

    // a new tour (e.g. after placing an arrow) reloads the page
    useEffect(() => {
        setStatus("loading");
    }, [url]);

    const handleText = (text) => {
        let message;
        try {
            message = JSON.parse(text);
        } catch {
            return; // not one of ours
        }
        if (message.type === "ready") {
            setStatus("ready");
        } else if (message.type === "error") {
            setStatus("error");
        } else {
            onMessage?.(message);
        }
    };

    const retry = () => {
        setStatus("loading");
        setAttempt((value) => value + 1);
    };

    // Only the viewer page may load inside the WebView; any other link is blocked.
    const allowOnlyViewer = (request) => request.url.startsWith(VIEWER_URL) || request.url === "about:blank";

    return (
        <View style={[styles.screen, style]}>
            {Platform.OS === "web" ? (
                <WebFrame key={attempt} url={url} onText={handleText} />
            ) : (
                <WebView
                    key={attempt}
                    source={{ uri: url }}
                    style={styles.webview}
                    originWhitelist={["http://*", "https://*"]}
                    onShouldStartLoadWithRequest={allowOnlyViewer}
                    onMessage={(event) => handleText(event.nativeEvent.data)}
                    onError={() => setStatus("error")}
                    onHttpError={() => setStatus("error")}
                    // dark while loading instead of a white flash
                    containerStyle={styles.webview}
                    javaScriptEnabled
                    setSupportMultipleWindows={false}
                    allowsBackForwardNavigationGestures={false}
                    // the page never scrolls: drags belong to the 360° view
                    scrollEnabled={false}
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

// Expo web (browser) has no WebView: an iframe shows the same page, and its
// messages arrive through window "message" events. Only messages from this
// iframe are accepted.
const WebFrame = ({ url, onText }) => {
    const frameRef = useRef(null);
    const onTextRef = useRef(onText);
    onTextRef.current = onText;

    useEffect(() => {
        const listener = (event) => {
            if (event.source === frameRef.current?.contentWindow && typeof event.data === "string") {
                onTextRef.current(event.data);
            }
        };
        window.addEventListener("message", listener);
        return () => window.removeEventListener("message", listener);
    }, []);

    return createElement("iframe", {
        ref: frameRef,
        src: url,
        title: "Virtual tour",
        allow: "fullscreen; accelerometer; gyroscope",
        style: { border: 0, width: "100%", height: "100%", backgroundColor: TOUR_DARK }
    });
};

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: TOUR_DARK },
    webview: { flex: 1, backgroundColor: TOUR_DARK },
    centered: { alignItems: "center", justifyContent: "center", padding: spacing.xl },
    lightText: { color: colors.background, fontSize: 16, lineHeight: 22, textAlign: "center" },
    gap: { marginTop: spacing.lg }
});

export default TourViewer;