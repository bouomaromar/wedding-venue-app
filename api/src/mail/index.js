const env = require("../config/env");

// Sends one email: send({ to, subject, text, html }).
//
// With MAIL_TRANSPORT=console (the default while developing) nothing is
// sent: the email is printed in the API's terminal, so sign-up can be tested
// without any email account. With MAIL_TRANSPORT=smtp it goes out through the
// SMTP server in .env (Gmail with an App Password, Brevo...).
// nodemailer is only loaded for smtp, so it's needed only when sending for real.

let transporter = null;

const smtpTransporter = () => {
    if (!transporter) {
        // eslint-disable-next-line global-require
        const nodemailer = require("nodemailer");
        const { host, port, user, pass } = env.mail.smtp;
        transporter = nodemailer.createTransport({
            host,
            port,
            secure: port === 465, // 465 = TLS from the start; 587 = upgraded with STARTTLS
            auth: { user, pass }
        });
    }
    return transporter;
};

const send = async ({ to, subject, text, html }) => {
    if (env.mail.transport === "console") {
        console.log(`\n----- email (MAIL_TRANSPORT=console, not sent) -----\nTo: ${to}\nSubject: ${subject}\n\n${text}\n----------------------------------------------------\n`);
        return;
    }
    await smtpTransporter().sendMail({ from: env.mail.from, to, subject, text, html });
};

module.exports = { send };
