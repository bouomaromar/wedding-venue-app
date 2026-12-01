const { test } = require("node:test");
const assert = require("node:assert/strict");
const { normalizeYaw } = require("../src/services/tourLink.service");
const { validateTourLink } = require("../src/validators/tourLink.validator");

const ID = "0b0c5e8e-7a3b-4c1d-9e2f-1a2b3c4d5e6f";
const ID2 = "1b0c5e8e-7a3b-4c1d-9e2f-1a2b3c4d5e6f";

test("normalizeYaw keeps angles in 0 .. 2π", () => {
    const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} != ${b}`);
    close(normalizeYaw(1), 1);
    close(normalizeYaw(-0.5), 2 * Math.PI - 0.5);
    close(normalizeYaw(2 * Math.PI), 0);
    close(normalizeYaw(7), 7 - 2 * Math.PI);
    close(normalizeYaw(-4 * Math.PI - 1), 2 * Math.PI - 1);
});

test("validateTourLink accepts a correct arrow", () => {
    assert.deepEqual(validateTourLink({ fromMediaId: ID, toMediaId: ID2, yaw: 3.5, pitch: -0.2 }), []);
});

test("validateTourLink rejects text angles and pitch past straight up/down", () => {
    assert.equal(validateTourLink({ fromMediaId: ID, toMediaId: ID2, yaw: "1", pitch: 0 }).length, 1);
    assert.equal(validateTourLink({ fromMediaId: ID, toMediaId: ID2, yaw: 1, pitch: 1.6 }).length, 1);
    assert.equal(validateTourLink({ fromMediaId: ID, toMediaId: ID2, yaw: Infinity, pitch: 0 }).length, 1);
    assert.equal(validateTourLink({}).length, 4);
});
