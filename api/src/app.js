const express = require("express");
const cors = require("cors");
const env = require("./config/env");
const { pool } = require("./config/db");
const storage = require("./storage");
const v1Routes = require("./routes");
const { notFoundHandler, errorHandler } = require("./middleware/error.middleware");
const requestLog = require("./middleware/requestLog.middleware");

// Builds the Express app without starting it (server.js listens), so tests
// can import the app directly.
const app = express();

if (env.nodeEnv !== "test") {
    app.use(requestLog);
}

// Browsers may only call the API from the origins listed in CORS_ORIGINS.
// Requests without an Origin header (the mobile app, curl) are not affected.
app.use(cors({ origin: env.corsOrigins.length > 0 ? env.corsOrigins : false }));
app.use(express.json({ limit: "100kb" }));

// For the load balancer / uptime monitor: is the API up and can it reach the database?
app.get("/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.status(200).json({ status: "ok", database: "up" });
    } catch {
        res.status(503).json({ status: "degraded", database: "down" });
    }
});

// Uploaded photos. File names are random and never reused, so phones can
// cache them for a week. nosniff stops browsers treating a file as anything
// other than the image type its extension says.
app.use(storage.PUBLIC_PREFIX, express.static(storage.UPLOADS_DIR, {
    dotfiles: "deny",
    index: false,
    maxAge: "7d",
    immutable: true,
    setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff")
}));

app.use("/api/v1", v1Routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
