require("dotenv").config({ quiet: true });

// Fail at startup with a clear message instead of failing on the first request.
const required = ["DB_HOST", "DB_PORT", "DB_USER", "DB_NAME", "JWT_SECRET"];
const missing = required.filter((name) => !process.env[name]);

if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}. Copy .env.example to .env and fill it in.`);
}

if (process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long");
}

// How emails (verification codes) are sent:
//   console  print them in the API's terminal (default; for development)
//   smtp     send them through an SMTP server: Gmail with an App Password,
//            Brevo, or any other provider (see .env.example)
const mailTransport = process.env.MAIL_TRANSPORT || "console";
if (!["console", "smtp"].includes(mailTransport)) {
    throw new Error("MAIL_TRANSPORT must be console or smtp");
}
if (mailTransport === "smtp") {
    const missingSmtp = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"].filter((name) => !process.env[name]);
    if (missingSmtp.length > 0) {
        throw new Error(`MAIL_TRANSPORT=smtp needs: ${missingSmtp.join(", ")}`);
    }
}
if (process.env.NODE_ENV === "production" && mailTransport !== "smtp") {
    throw new Error("In production, set MAIL_TRANSPORT=smtp: people can't read codes printed in the server's terminal");
}

const env = {
    port: Number(process.env.PORT) || 3000,
    nodeEnv: process.env.NODE_ENV || "development",
    db: {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    },
    jwt: {
        secret: process.env.JWT_SECRET,
        accessExpiresIn: "15m",
        refreshTtlDays: 7
    },
    mail: {
        transport: mailTransport,
        from: process.env.MAIL_FROM || "Wedding Venues <no-reply@localhost>",
        smtp: {
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT) || 587,
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    },
    // comma-separated list of browser origins allowed to call the API.
    // The mobile app is not a browser, so it does not need to be listed.
    corsOrigins: (process.env.CORS_ORIGINS || "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
};

module.exports = env;
