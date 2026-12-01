import { useContext } from "react";
import FavoritesContext from "./FavoritesContext";

// { isFavorite(venueId), toggleFavorite(venueId), enabled }
const useFavorites = () => {
    const context = useContext(FavoritesContext);
    if (!context) {
        throw new Error("useFavorites must be used inside <FavoritesProvider>");
    }
    return context;
};

export default useFavorites;
