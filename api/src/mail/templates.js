// The emails the API sends, as plain text and simple HTML.

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const verificationCode = ({ name, code, minutes }) => ({
    subject: `${code} is your verification code`,
    text: [
        `Hi ${name},`,
        "",
        `Your verification code is: ${code}`,
        "",
        `Enter it in the app to finish creating your account. It expires in ${minutes} minutes.`,
        "If you didn't sign up, you can ignore this email.",
    ].join("\n"),
    html: `
        <div style="font-family: Arial, sans-serif; max-width: 420px; color: #1F1A17">
            <p>Hi ${escapeHtml(name)},</p>
            <p>Your verification code is:</p>
            <p style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #7A2E46">${code}</p>
            <p>Enter it in the app to finish creating your account. It expires in ${minutes} minutes.</p>
            <p style="color: #6B625C; font-size: 13px">If you didn't sign up, you can ignore this email.</p>
        </div>`
});

module.exports = { verificationCode };
