import { API_URL } from "../config";
import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from "./tokenStorage";

// Lets the auth state know when the session can't be renewed, so the app
// returns to the login screen. (Like the course repo's SESSION_EXPIRED_EVENT,
// but React Native has no window events.)
const sessionExpiredListeners = new Set();

export const onSessionExpired = (listener) => {
    sessionExpiredListeners.add(listener);
    return () => sessionExpiredListeners.delete(listener);
};

const notifySessionExpired = () => sessionExpiredListeners.forEach((listener) => listener());

// If several requests fail at once, they all wait for the same refresh call.
let refreshInFlight = null;

const refreshTokens = () => {
    if (!refreshInFlight) {
        refreshInFlight = (async () => {
            const refreshToken = await getRefreshToken();
            if (!refreshToken) {
                return false;
            }

            const response = await fetch(`${API_URL}/auth/refresh`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ refreshToken })
            });

            if (!response.ok) {
                await clearTokens();
                return false;
            }

            await saveTokens(await response.json());
            return true;
        })()
            .catch(() => false)
            .finally(() => {
                refreshInFlight = null;
            });
    }
    return refreshInFlight;
};

// Seconds left before a JWT expires (its "exp" claim), or 0 if unreadable.
// Only used to renew early; the API still checks every token itself.
const secondsLeft = (token) => {
    try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        return payload.exp - Date.now() / 1000;
    } catch {
        return 0;
    }
};

// Renews the access token when it has under 30 seconds left. Uploads need
// this: if the API rejects an upload half-way (expired token), the phone
// reports a broken connection instead of the 401.
const ensureFreshToken = async () => {
    const accessToken = await getAccessToken();
    if (accessToken && secondsLeft(accessToken) < 30 && (await getRefreshToken())) {
        if (!(await refreshTokens())) {
            notifySessionExpired();
        }
    }
};

// fetch for the API: prefixes the base URL, sends JSON and the access token,
// and when the access token has expired (401), refreshes it once and retries.
// `body` can be a plain object (sent as JSON) or a FormData (file uploads);
// for FormData, fetch sets the multipart Content-Type itself.
const apiFetch = async (path, { body, headers, ...options } = {}) => {
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;

    const send = async () => {
        const accessToken = await getAccessToken();
        return fetch(`${API_URL}${path}`, {
            ...options,
            headers: {
                Accept: "application/json",
                ...(body !== undefined && !isForm && { "Content-Type": "application/json" }),
                ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
                ...headers
            },
            body: body === undefined ? undefined : isForm ? body : JSON.stringify(body)
        });
    };

    try {
        await ensureFreshToken();
        let response = await send();

        if (response.status === 401 && (await getRefreshToken())) {
            if (await refreshTokens()) {
                response = await send();
            } else {
                notifySessionExpired();
            }
        }

        return response;
    } catch (error) {
        // fetch only throws when the request never got an answer
        const detail = __DEV__ ? ` (${error.message}, API: ${API_URL})` : "";
        throw new Error(`Can't reach the server. Check the API is running and the phone is on the same Wi-Fi.${detail}`);
    }
};

export default apiFetch;
