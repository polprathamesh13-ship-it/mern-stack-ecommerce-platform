const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const paymentService = require("../services/payment.service");

exports.verify = asyncHandler(async (req, res) => {
  const order = await paymentService.verifyCheckout(req.user._id, req.body);
  res.json({ success: true, data: order });
});

exports.webhook = asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body)) throw new AppError("Expected raw webhook request body", 400);
  const result = await paymentService.handleWebhook(req.body, req.get("x-razorpay-signature"));
  res.json({ success: true, data: result });
});
