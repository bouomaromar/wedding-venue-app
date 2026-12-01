import { useState } from "react";
import { FlatList, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import mediaUrl from "../utils/mediaUrl";
import { radius, spacing } from "../theme";

// Full-screen photos on black, whole (not cropped), opened on the tapped one.
// Swipe sideways between them; close with ✕ or Android's back button.
// On iPhone each photo can also be pinched to zoom: React Native's ScrollView
// zooms natively there (Android would need an extra library, so it doesn't).
//   <PhotoViewer photos={photos} startIndex={2} visible onClose={(lastIndex) => ...} />
// onClose gets the photo the person ended on, so the gallery can follow.
const PhotoViewer = ({ photos, startIndex = 0, visible, onClose }) => {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const [index, setIndex] = useState(startIndex);

    const close = () => onClose(index);

    return (
        <Modal
            visible={visible}
            animationType="fade"
            onRequestClose={close}
            onShow={() => setIndex(startIndex)}
            statusBarTranslucent
            supportedOrientations={["portrait", "landscape"]}
        >
            <View style={styles.screen}>
                <FlatList
                    data={photos}
                    keyExtractor={(photo) => photo.id}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    initialScrollIndex={startIndex}
                    getItemLayout={(data, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
                    onMomentumScrollEnd={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}
                    renderItem={({ item, index: itemIndex }) => (
                        <ZoomablePhoto
                            uri={mediaUrl(item.url)}
                            width={width}
                            height={height}
                            label={`Photo ${itemIndex + 1} of ${photos.length}`}
                        />
                    )}
                />

                <View style={[styles.topBar, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
                    {photos.length > 1 ? (
                        <View style={styles.counter}>
                            <Text style={styles.counterText}>{index + 1} / {photos.length}</Text>
                        </View>
                    ) : <View />}
                    <Pressable
                        onPress={close}
                        hitSlop={12}
                        accessibilityRole="button"
                        accessibilityLabel="Close photos"
                        style={({ pressed }) => [styles.close, pressed && styles.pressed]}
                    >
                        <Ionicons name="close" size={26} color="#FFFFFF" />
                    </Pressable>
                </View>
            </View>
        </Modal>
    );
};

// One page: the whole photo, fitted to the screen.
const ZoomablePhoto = ({ uri, width, height, label }) => {
    const image = (
        <Image
            source={{ uri }}
            style={{ width, height }}
            resizeMode="contain"
            accessibilityLabel={label}
            accessibilityIgnoresInvertColors
        />
    );

    if (Platform.OS !== "ios") {
        return image;
    }
    return (
        <ScrollView
            style={{ width, height }}
            maximumZoomScale={3}
            minimumZoomScale={1}
            centerContent
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
        >
            {image}
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: "#000000" },
    topBar: {
        position: "absolute",
        left: spacing.lg,
        right: spacing.lg,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between"
    },
    counter: {
        backgroundColor: "rgba(255, 255, 255, 0.16)",
        borderRadius: radius.pill,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs
    },
    counterText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
    close: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255, 255, 255, 0.16)"
    },
    pressed: { opacity: 0.6 }
});

export default PhotoViewer;
