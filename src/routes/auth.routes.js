const express = require("express");
const controller = require("../controllers/auth.controller");
const { authenticate } = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const { authLimiter } = require("../middlewares/rateLimit");
const { registerSchema, loginSchema } = require("../validators/auth.validator");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.post("/register", authLimiter, validate(registerSchema), asyncHandler(controller.register));
router.post("/login", authLimiter, validate(loginSchema), asyncHandler(controller.login));
router.post("/refresh", asyncHandler(controller.refresh));
router.post("/logout", authenticate, asyncHandler(controller.logout));

module.exports = router;
