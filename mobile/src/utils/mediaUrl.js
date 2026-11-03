import { API_ORIGIN } from "../config";

// The API stores photos it saved itself as paths like "/uploads/venues/…/x.jpg"
// (and, later with cloud storage, full CDN links). Paths are turned into full
// addresses here, using whatever address the app is using for the API, so
// photos keep loading when the laptop's IP changes.
const mediaUrl = (url) => {
    if (!url) {
        return null;
    }
    return /^https?:\/\//i.test(url) ? url : `${API_ORIGIN}${url}`;
};

export default mediaUrl;
