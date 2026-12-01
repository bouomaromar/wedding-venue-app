import { useCallback, useEffect, useMemo, useState } from "react";
import AuthContext from "./AuthContext";
import * as authApi from "../api/authApi";
import { onSessionExpired } from "../api/apiFetch";
import { getRefreshToken, saveTokens, clearTokens } from "../api/tokenStorage";

// Holds the signed-in user for the whole app. The navigator reads `user.role`
// to decide which tabs to show.
const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // restore the session when the app opens
    useEffect(() => {
        let cancelled = false;

        const restore = async () => {
            try {
                if (await getRefreshToken()) {
                    // apiFetch renews the access token by itself if it expired
                    const currentUser = await authApi.getCurrentUser();
                    if (!cancelled) {
                        setUser(currentUser);
                    }
                }
            } catch (error) {
                // Only forget the session when the API refused it (401/403).
                // A network error (laptop's API not started yet, phone offline)
                // has no status: keep the tokens so the next launch signs in again.
                if (error.status === 401 || error.status === 403) {
                    await clearTokens();
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        restore();

        return () => {
            cancelled = true;
        };
    }, []);

    // the refresh token expired or was revoked: back to login
    useEffect(() => onSessionExpired(() => setUser(null)), []);

    const login = useCallback(async (email, password) => {
        const { user: signedIn, accessToken, refreshToken } = await authApi.login(email.trim(), password);
        await saveTokens({ accessToken, refreshToken });
        setUser(signedIn);
    }, []);

    // Creates the account; nobody is signed in until the email is confirmed.
    // Resolves to { email, emailSent } for the code screen.
    const register = useCallback(async (data) => {
        const { email, emailSent } = await authApi.register(data);
        return { email, emailSent };
    }, []);

    // The right code signs the new account in (like login).
    const verifyEmail = useCallback(async (email, code) => {
        const { user: verified, accessToken, refreshToken } = await authApi.verifyEmail(email.trim(), code);
        await saveTokens({ accessToken, refreshToken });
        setUser(verified);
    }, []);

    const logout = useCallback(async () => {
        const refreshToken = await getRefreshToken();
        try {
            if (refreshToken) {
                await authApi.logout(refreshToken);
            }
        } catch {
            // signing out locally still works if the server can't be reached
        }
        await clearTokens();
        setUser(null);
    }, []);

    const value = useMemo(
        () => ({ user, loading, login, register, verifyEmail, logout }),
        [user, loading, login, register, verifyEmail, logout]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
