import { useRef, useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import PhotoViewer from "./PhotoViewer";
import mediaUrl from "../utils/mediaUrl";
import { colors, radius, spacing, typography } from "../theme";

// Full-width photos you swipe through sideways, with a "2 / 5" counter.
// Tapping one opens it full screen (PhotoViewer); closing comes back on the
// photo the person ended on.
// `photos` are venue media items ({ id, url }) in display order.
const PhotoGallery = ({ photos, aspectRatio = 4 / 3 }) => {
    const { width } = useWindowDimensions();
    const [index, setIndex] = useState(0);
    const [viewerOpen, setViewerOpen] = useState(false);
    const listRef = useRef(null);
    const height = width / aspectRatio;

    const closeViewer = (lastIndex) => {
        setViewerOpen(false);
        if (lastIndex !== index) {
            setIndex(lastIndex);
            listRef.current?.scrollToIndex({ index: lastIndex, animated: false });
        }
    };

    if (photos.length === 0) {
        return (
            <View style={[styles.placeholder, { height }]}>
                <Text style={typography.caption}>No photos yet</Text>
            </View>
        );
    }

    return (
        <View>
            <FlatList
                ref={listRef}
                data={photos}
                keyExtractor={(photo) => photo.id}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}
                // lets the list jump straight to a page without measuring each one
                getItemLayout={(data, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
                renderItem={({ item, index: itemIndex }) => (
                    <Pressable
                        onPress={() => {
                            setIndex(itemIndex);
                            setViewerOpen(true);
                        }}
                        accessibilityRole="imagebutton"
                        accessibilityLabel={`Photo ${itemIndex + 1} of ${photos.length}`}
                        accessibilityHint="Opens the photo full screen"
                    >
                        <Image
                            source={{ uri: mediaUrl(item.url) }}
                            style={{ width, height, backgroundColor: colors.chip }}
                            accessibilityIgnoresInvertColors
                        />
                    </Pressable>
                )}
            />
            {photos.length > 1 && (
                <View style={styles.counter} pointerEvents="none">
                    <Text style={styles.counterText}>{index + 1} / {photos.length}</Text>
                </View>
            )}
            {viewerOpen && (
                <PhotoViewer photos={photos} startIndex={index} visible onClose={closeViewer} />
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    placeholder: { width: "100%", alignItems: "center", justifyContent: "center", backgroundColor: colors.chip },
    counter: {
        position: "absolute",
        right: spacing.md,
        bottom: spacing.md,
        backgroundColor: "rgba(31, 26, 23, 0.7)",
        borderRadius: radius.pill,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2
    },
    counterText: { color: "#FFFFFF", fontSize: 13, fontWeight: "600" }
});

export default PhotoGallery;
