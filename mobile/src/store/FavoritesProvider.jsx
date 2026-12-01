import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import FavoritesContext from "./FavoritesContext";
import useAuth from "./useAuth";
import * as favoriteApi from "../api/favoriteApi";

// Which venues the signed-in couple saved, shared by every heart in the app
// (Explore cards, venue details, the Favorites tab), so tapping one updates all.
// Loaded once at sign-in; a tap shows at once and is undone if the API fails.
// For everyone else (guests, owners, admins) it's empty and `enabled` is false.
const FavoritesProvider = ({ children }) => {
    const { user } = useAuth();
    const enabled = user?.role === "couple";
    const [ids, setIds] = useState(() => new Set());
    // the latest set, for toggle() to read without being recreated on every tap
    const idsRef = useRef(ids);
    idsRef.current = ids;

    useEffect(() => {
        setIds(new Set());
        if (!enabled) {
            return undefined;
        }
        let active = true;
        favoriteApi.getFavoriteIds()
            .then((list) => active && setIds(new Set(list)))
            .catch(() => {}); // hearts just start empty; the Favorites tab shows any error
        return () => {
            active = false;
        };
    }, [enabled, user?.id]);

    const setSaved = (venueId, saved) => setIds((previous) => {
        const next = new Set(previous);
        if (saved) {
            next.add(venueId);
        } else {
            next.delete(venueId);
        }
        return next;
    });

    // Rejects with the API's error after undoing the tap, so the caller can say why.
    const toggleFavorite = useCallback(async (venueId) => {
        const wasSaved = idsRef.current.has(venueId);
        setSaved(venueId, !wasSaved);
        try {
            await (wasSaved ? favoriteApi.removeFavorite(venueId) : favoriteApi.addFavorite(venueId));
        } catch (error) {
            setSaved(venueId, wasSaved);
            throw error;
        }
    }, []);

    const value = useMemo(() => ({
        enabled,
        isFavorite: (venueId) => ids.has(venueId),
        toggleFavorite
    }), [enabled, ids, toggleFavorite]);

    return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
};

export default FavoritesProvider;
