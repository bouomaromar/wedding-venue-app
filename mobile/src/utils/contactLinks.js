import { Linking } from "react-native";
import notify from "./notify";

// Links that open the phone's dialer, WhatsApp or email app, for venue owners
// replying to a booking request.

// WhatsApp needs the number in international form without "+" or spaces.
// Lebanese numbers are often written locally ("03 123 456", "71 123 456"),
// so those get the 961 country code.
export const toWhatsAppNumber = (phone) => {
    const digits = phone.replace(/\D/g, "");
    if (phone.trim().startsWith("+") || digits.startsWith("961")) {
        return digits;
    }
    if (digits.startsWith("00")) {
        return digits.slice(2);
    }
    return `961${digits.replace(/^0/, "")}`;
};

export const callLink = (phone) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export const whatsAppLink = (phone, text) =>
    `https://wa.me/${toWhatsAppNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
export const emailLink = (email, subject) =>
    `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;

// Opens a link, or says why it couldn't (no WhatsApp installed, no mail app...).
export const openLink = async (url) => {
    try {
        await Linking.openURL(url);
    } catch {
        notify("Couldn't open this", "Check that the app for it is installed on this phone.");
    }
};
