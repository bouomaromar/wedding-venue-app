// Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");

// env.js needs these before the service loads
process.env.DB_HOST ??= "localhost";
process.env.DB_PORT ??= "5432";
process.env.DB_USER ??= "test";
process.env.DB_NAME ??= "test";
process.env.JWT_SECRET ??= "x".repeat(40);

const {
    generateCode,
    hashCode,
    checkCode,
    secondsUntilResend,
    MAX_ATTEMPTS
} = require("../src/services/emailVerification.service");
const { validateVerifyEmail, validateEmailOnly } = require("../src/validators/auth.validator");

const USER = "5f0c8a52-1d2e-4c1b-9a3f-2b7e6d5c4a10";
const NOW = Date.parse("2026-12-02T10:00:00Z");
const row = (overrides = {}) => ({
    codeHash: hashCode(USER, "123456"),
    expiresAt: new Date(NOW + 10 * 60 * 1000).toISOString(),
    attempts: 0,
    ...overrides
});

test("codes are always 6 digits, leading zeros included", () => {
    for (let i = 0; i < 2000; i += 1) {
        assert.match(generateCode(), /^\d{6}$/);
    }
});

test("the stored hash depends on the account, so a code only works for its own account", () => {
    assert.notEqual(hashCode(USER, "123456"), hashCode("another-user", "123456"));
    assert.equal(hashCode(USER, "123456"), hashCode(USER, "123456"));
});

test("the right code, before it expires, is accepted", () => {
    assert.deepEqual(checkCode(USER, "123456", row(), NOW), { result: "ok" });
});

test("a wrong code says how many tries are left", () => {
    assert.deepEqual(checkCode(USER, "654321", row(), NOW), { result: "wrong", triesLeft: MAX_ATTEMPTS - 1 });
    assert.deepEqual(checkCode(USER, "654321", row({ attempts: MAX_ATTEMPTS - 1 }), NOW), { result: "wrong", triesLeft: 0 });
});

test("after too many wrong tries even the right code is refused", () => {
    assert.deepEqual(checkCode(USER, "123456", row({ attempts: MAX_ATTEMPTS }), NOW), { result: "locked" });
});

test("expired or missing codes are refused", () => {
    assert.deepEqual(checkCode(USER, "123456", row({ expiresAt: new Date(NOW - 1000).toISOString() }), NOW), { result: "expired" });
    assert.deepEqual(checkCode(USER, "123456", undefined, NOW), { result: "expired" });
});

test("a new code can be sent once a minute", () => {
    assert.equal(secondsUntilResend(null, NOW), 0);
    assert.equal(secondsUntilResend(new Date(NOW - 20 * 1000).toISOString(), NOW), 40);
    assert.equal(secondsUntilResend(new Date(NOW - 61 * 1000).toISOString(), NOW), 0);
});

test("the code must be exactly 6 digits; the email must look like one", () => {
    assert.deepEqual(validateVerifyEmail({ email: "a@b.lb", code: "012345" }), []);
    assert.deepEqual(validateVerifyEmail({ email: "a@b.lb", code: " 012345 " }), []);
    for (const code of ["12345", "1234567", "12a456", "", undefined, 123456]) {
        assert.equal(validateVerifyEmail({ email: "a@b.lb", code }).length, 1, String(code));
    }
    assert.equal(validateEmailOnly({ email: "nope" }).length, 1);
});
