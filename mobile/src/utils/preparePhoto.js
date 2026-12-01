import { Platform } from "react-native";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

// Longest side of an uploaded photo. 2048 px is sharp on any phone screen and
// keeps each photo around 0.3–1 MB instead of the 5–12 MB a modern iPhone
// takes, so uploads are fast on mobile data and well under the API's 10 MB limit.
const MAX_SIDE = 2048;
// 360° photos are looked at up close, so they keep more detail. 4096 × 2048
// is what most phones can show as one texture.
export const PANORAMA_MAX_SIDE = 4096;
const JPEG_QUALITY = 0.8;

// Shrinks a picked photo (image-picker asset) and re-saves it as JPEG.
// options.maxSide: longest side to keep (default 2048).
// Returns an asset-like object ({ uri, fileName, mimeType, width, height })
// that venueApi.uploadVenuePhoto accepts. Converting to JPEG also turns
// iPhone HEIC photos into a format every device can show.
const preparePhoto = async (asset, { maxSide = MAX_SIDE } = {}) => {
    // in a web browser the picker already gives a normal file; upload it as is
    if (Platform.OS === "web") {
        return asset;
    }

    const isLandscape = (asset.width ?? 0) >= (asset.height ?? 0);
    const tooBig = Math.max(asset.width ?? 0, asset.height ?? 0) > maxSide;

    const context = ImageManipulator.manipulate(asset.uri);
    if (tooBig) {
        // give only one side; the other keeps the photo's proportions
        context.resize(isLandscape ? { width: maxSide } : { height: maxSide });
    }

    const image = await context.renderAsync();
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });

    // free the native memory the photo used
    image.release?.();
    context.release?.();

    return {
        uri: result.uri,
        width: result.width,
        height: result.height,
        fileName: "photo.jpg",
        mimeType: "image/jpeg"
    };
};

export default preparePhoto;
