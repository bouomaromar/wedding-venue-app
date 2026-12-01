import Constants from "expo-constants";

const API_PORT = 3000;
const API_PATH = "/api/v1";

// While developing, the API runs on the same laptop as `npx expo start`, and
// Expo already knows that laptop's address (it's the one in the QR code, e.g.
// "192.168.1.14:8081"). Reusing it means the app keeps working when the
// router gives the laptop a new IP, without editing .env.
// Returns null in tunnel mode (a *.exp.direct address can't reach port 3000)
// and in store builds, where there's no dev server.
const apiUrlFromDevServer = () => {
    const hostUri = Constants.expoConfig?.hostUri;
    const host = hostUri?.split(":")[0];

    const isLocalAddress = host && (host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host));
    return isLocalAddress ? `http://${host}:${API_PORT}${API_PATH}` : null;
};

// Order: the laptop Expo is running on, then EXPO_PUBLIC_API_URL from
// mobile/.env (needed for tunnel mode, an API on another machine, or a
// deployed API), then localhost (web browser on the same laptop).
// Expo only inlines variables written exactly as process.env.EXPO_PUBLIC_*.
export const API_URL =
    apiUrlFromDevServer() || process.env.EXPO_PUBLIC_API_URL || `http://localhost:${API_PORT}${API_PATH}`;

// The API's address without /api/v1, for files it serves such as /uploads/...
export const API_ORIGIN = API_URL.replace(/\/api\/v\d+\/?$/, "");
