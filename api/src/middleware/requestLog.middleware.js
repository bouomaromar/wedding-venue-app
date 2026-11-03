// Prints one line per request once it finishes, e.g.
//   POST /api/v1/venues/1b2c…/media 201 420ms 0.8 MB
// so you can see in the terminal what the app is doing and what failed.
// (The design document plans structured JSON logs with Pino for production.)
const requestLog = (req, res, next) => {
    const started = process.hrtime.bigint();

    res.on("finish", () => {
        const ms = Number(process.hrtime.bigint() - started) / 1e6;
        const bytes = Number(req.headers["content-length"]) || 0;
        const size = bytes > 100 * 1024 ? ` ${(bytes / 1024 / 1024).toFixed(1)} MB` : "";
        // never log query strings or bodies: they can hold personal data
        console.log(`${req.method} ${req.originalUrl.split("?")[0]} ${res.statusCode} ${Math.round(ms)}ms${size}`);
    });

    next();
};

module.exports = requestLog;
