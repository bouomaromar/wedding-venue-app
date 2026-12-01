import apiFetch from "./apiFetch";
import handleResponse from "./handleResponse";

// Each function is one API call. Screens never call fetch directly.

export const login = async (email, password) =>
    handleResponse(await apiFetch("/auth/login", { method: "POST", body: { email, password } }));

export const register = async (data) =>
    handleResponse(await apiFetch("/auth/register", { method: "POST", body: data }));

// new accounts: the 6-digit code from the email. Answers like login (signs in).
export const verifyEmail = async (email, code) =>
    handleResponse(await apiFetch("/auth/verify-email", { method: "POST", body: { email, code } }));

// a new code (at most one a minute); answers the same whether or not the email exists
export const resendCode = async (email) =>
    handleResponse(await apiFetch("/auth/resend-code", { method: "POST", body: { email } }));

export const getCurrentUser = async () =>
    handleResponse(await apiFetch("/auth/me"));

export const logout = async (refreshToken) =>
    handleResponse(await apiFetch("/auth/logout", { method: "POST", body: { refreshToken } }));
