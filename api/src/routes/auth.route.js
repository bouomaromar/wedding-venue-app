const express = require("express");
const authController = require("../controllers/auth.controller");
const validate = require("../middleware/validate.middleware");
const { requireAuth } = require("../middleware/auth.middleware");
const { loginLimiter, registerLimiter, verifyLimiter, resendLimiter } = require("../middleware/rateLimit.middleware");
const {
    validateRegister,
    validateLogin,
    validateRefreshToken,
    validateVerifyEmail,
    validateEmailOnly
} = require("../validators/auth.validator");

const router = express.Router();

router.post("/register", registerLimiter, validate(validateRegister), authController.register);
router.post("/login", loginLimiter, validate(validateLogin), authController.login);
// new accounts confirm their email with the 6-digit code it was sent
router.post("/verify-email", verifyLimiter, validate(validateVerifyEmail), authController.verifyEmail);
router.post("/resend-code", resendLimiter, validate(validateEmailOnly), authController.resendCode);
router.post("/refresh", validate(validateRefreshToken), authController.refresh);
router.post("/logout", validate(validateRefreshToken), authController.logout);
router.get("/me", requireAuth, authController.me);

module.exports = router;
