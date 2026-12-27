const router = require("express").Router();
const controller = require("../controllers/payment.controller");
const { authenticate } = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const schemas = require("../validators/commerce.validator");

router.post("/razorpay/webhook", controller.webhook);
router.post("/razorpay/verify", authenticate, validate(schemas.razorpayVerification), controller.verify);

module.exports = router;
