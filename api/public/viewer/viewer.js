// 360° virtual tour viewer, built on Photo Sphere Viewer (MIT licence,
// https://photo-sphere-viewer.js.org). Each 360° photo is one "spot" someone
// can stand at; arrows between spots let them walk through the venue.
//
// Input (URL hash, set by the app), all angles in radians:
//   {
//     "mode": "tour" | "edit",                         (default "tour")
//     "scenes": [{ "id", "title", "url" }],            the spots
//     "links":  [{ "id", "from", "to", "yaw", "pitch" }], arrows (from spot -> to spot)
//     "start": 0,                                      tour: index of the first spot
//     "spot": "<scene id>",                            edit: the spot being edited
//     "view": { "yaw", "pitch" }                       optional: where to look first
//   }
// Output (to the app; inside a WebView, or the parent page when in an iframe):
//   { type: "ready" }                once the first spot is shown
//   { type: "error", message }       on failure
//   { type: "spot", id }             tour: the visitor moved to another spot
//   { type: "place", yaw, pitch }    edit: "Place arrow here" was tapped
//   { type: "link-tap", linkId }     edit: an existing arrow was tapped

import { Viewer } from "@photo-sphere-viewer/core";
import { GalleryPlugin } from "@photo-sphere-viewer/gallery-plugin";
import { GyroscopePlugin } from "@photo-sphere-viewer/gyroscope-plugin";
import { MarkersPlugin } from "@photo-sphere-viewer/markers-plugin";
import { VirtualTourPlugin } from "@photo-sphere-viewer/virtual-tour-plugin";

const tellApp = (message) => {
    const text = JSON.stringify(message);
    if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(text);
    } else if (window.parent !== window) {
        window.parent.postMessage(text, "*"); // the app checks where messages come from
    }
};

const showMessage = (text) => {
    const box = document.getElementById("message");
    box.textContent = text;
    box.hidden = false;
};

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const isAngle = (value) => typeof value === "number" && Number.isFinite(value);

// Reads and checks the tour from the hash. Only http(s) image URLs are
// accepted, so a crafted link can't make the page load anything else.
const readTour = () => {
    let raw;
    try {
        raw = JSON.parse(decodeURIComponent(window.location.hash.slice(1)));
    } catch {
        raw = {};
    }

    const scenes = (Array.isArray(raw.scenes) ? raw.scenes : [])
        .filter((scene) => typeof scene?.url === "string" && /^https?:\/\//i.test(scene.url))
        .map((scene, index) => ({
            id: String(scene.id ?? index),
            // Photo Sphere Viewer shows captions and gallery names as HTML, and
            // room names are typed by owners, so they're escaped once, here
            title: escapeHtml(String(scene.title ?? `Spot ${index + 1}`).slice(0, 60)),
            url: scene.url
        }));
    const ids = new Set(scenes.map((scene) => scene.id));

    const links = (Array.isArray(raw.links) ? raw.links : [])
        .filter((link) => ids.has(String(link?.from)) && ids.has(String(link?.to))
            && isAngle(link.yaw) && isAngle(link.pitch))
        .map((link) => ({ id: String(link.id), from: String(link.from), to: String(link.to), yaw: link.yaw, pitch: link.pitch }));

    const start = Number.isInteger(raw.start) && raw.start >= 0 && raw.start < scenes.length ? raw.start : 0;
    const view = isAngle(raw.view?.yaw) && isAngle(raw.view?.pitch) ? { yaw: raw.view.yaw, pitch: raw.view.pitch } : null;

    return {
        mode: raw.mode === "edit" ? "edit" : "tour",
        scenes,
        links,
        start,
        spot: ids.has(String(raw.spot)) ? String(raw.spot) : scenes[start]?.id,
        view
    };
};

// The tour couples see: look around, tap an arrow on the floor to walk to the
// next spot, or pick a spot from the strip at the bottom.
const startTour = ({ scenes, links, start, view }) => {
    const nodes = scenes.map((scene) => ({
        id: scene.id,
        panorama: scene.url,
        thumbnail: scene.url,
        name: scene.title,
        caption: scene.title,
        links: links
            .filter((link) => link.from === scene.id)
            .map((link) => ({ nodeId: link.to, position: { yaw: link.yaw, pitch: link.pitch } }))
    }));
    const hasSpots = scenes.length > 1;

    const viewer = new Viewer({
        container: "viewer",
        loadingTxt: "Loading…",
        defaultZoomLvl: 0,
        ...(view && { defaultYaw: view.yaw, defaultPitch: view.pitch }),
        touchmoveTwoFingers: false,
        mousewheelCtrlKey: false,
        navbar: ["zoom", ...(hasSpots ? ["gallery"] : []), "gyroscope", "caption"],
        lang: { gallery: "Spots", gyroscope: "Move your phone to look around" },
        plugins: [
            // the strip of spots starts closed: the arrows are the main way around
            [GalleryPlugin, { visibleOnLoad: false, hideOnClick: true }],
            [GyroscopePlugin, {}],
            [VirtualTourPlugin, {
                nodes,
                startNodeId: scenes[start].id,
                renderMode: "3d", // arrows lie on the floor, like a street view
                preload: true, // load the next spots in the background
                transitionOptions: { showLoader: true, effect: "fade", speed: "20rpm", rotation: true }
            }]
        ]
    });

    const tour = viewer.getPlugin(VirtualTourPlugin);
    viewer.addEventListener("ready", () => tellApp({ type: "ready" }), { once: true });
    viewer.addEventListener("panorama-error", () => tellApp({ type: "error", message: "This spot couldn't be loaded" }));
    tour.addEventListener("node-changed", ({ node }) => tellApp({ type: "spot", id: node.id }));
};

// What the owner sees while placing arrows in one spot: a crosshair in the
// middle and a button. Existing arrows show as labels; tapping one asks the
// app to remove it. The app saves everything through the API.
const startEditor = ({ scenes, links, spot, view }) => {
    const scene = scenes.find((item) => item.id === spot);
    const names = new Map(scenes.map((item) => [item.id, item.title]));

    const viewer = new Viewer({
        container: "viewer",
        panorama: scene.url,
        caption: `Editing: ${scene.title}`,
        loadingTxt: "Loading…",
        defaultZoomLvl: 0,
        ...(view && { defaultYaw: view.yaw, defaultPitch: view.pitch }),
        touchmoveTwoFingers: false,
        mousewheelCtrlKey: false,
        navbar: ["zoom", "caption"],
        plugins: [
            [MarkersPlugin, {
                markers: links
                    .filter((link) => link.from === spot)
                    .map((link) => ({
                        id: link.id,
                        position: { yaw: link.yaw, pitch: link.pitch },
                        html: `<span class="arrow-label">➜ ${names.get(link.to)}</span>`, // already escaped
                        anchor: "center center",
                        tooltip: "Tap to remove this arrow"
                    }))
            }]
        ]
    });

    document.getElementById("editor").hidden = false;
    document.getElementById("place").addEventListener("click", () => {
        const { yaw, pitch } = viewer.getPosition();
        tellApp({ type: "place", yaw, pitch });
    });

    viewer.getPlugin(MarkersPlugin).addEventListener("select-marker", ({ marker }) => {
        tellApp({ type: "link-tap", linkId: marker.id });
    });
    viewer.addEventListener("ready", () => tellApp({ type: "ready" }), { once: true });
    viewer.addEventListener("panorama-error", () => tellApp({ type: "error", message: "This spot couldn't be loaded" }));
};

const start = () => {
    const tour = readTour();

    if (tour.scenes.length === 0) {
        showMessage("This venue has no 360° tour yet.");
        tellApp({ type: "error", message: "No 360° photos" });
        return;
    }

    if (tour.mode === "edit") {
        startEditor(tour);
    } else {
        startTour(tour);
    }
};

// The app changes the hash to show new data (e.g. after placing an arrow).
window.addEventListener("hashchange", () => window.location.reload());

start();
