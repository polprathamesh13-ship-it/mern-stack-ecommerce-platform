const crypto = require("crypto");
const mongoose = require("mongoose");
const AppError = require("../utils/AppError");
const { toMinorUnits } = require("../utils/money");
const Order = require("../models/Order");
const Payment = require("../models/Payment");
const orderService = require("./order.service");

const safeEqual = (expected, supplied) => {
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied || "");
  return expectedBuffer.length === suppliedBuffer.length
    && crypto.timingSafeEqual(expectedBuffer, suppliedBuffer);
};

const markCaptured = async ({ gatewayOrderId, gatewayPaymentId, amount, currency, rawResponse }) => {
  const session = await mongoose.startSession();
  let refundRequired = false;
  try {
    await session.withTransaction(async () => {
      const payment = await Payment.findOne({ gateway: "razorpay", gatewayOrderId }).session(session);
      if (!payment) throw new AppError("Payment record not found", 404);
      if (toMinorUnits(payment.amount) !== amount) throw new AppError("Payment amount does not match the order", 400);
      if (payment.currency !== currency) throw new AppError("Payment currency does not match the order", 400);
      const order = await Order.findById(payment.orderId).session(session);
      if (!order) throw new AppError("Order not found", 404);

      if (payment.status === "success" || payment.status === "refunding" || payment.status === "refunded") return;
      if (order.status === "cancelled" || order.status === "refunded") {
        refundRequired = true;
        payment.gatewayPaymentId = gatewayPaymentId;
        payment.rawResponse = rawResponse;
        await payment.save({ session });
        return;
      }

      payment.gatewayPaymentId = gatewayPaymentId;
      payment.status = "success";
      payment.rawResponse = rawResponse;
      await payment.save({ session });
      order.paymentStatus = "success";
      order.status = "confirmed";
      order.reservationActive = false;
      order.reservationExpiresAt = null;
      await order.save({ session });
    });
  } finally {
    await session.endSession();
  }
  return { refundRequired };
};

const refundLatePayment = async (paymentId, rawResponse, retry = false) => {
  const retryBefore = new Date(Date.now() - 5 * 60 * 1000);
  const statusFilter = retry
    ? { $or: [{ status: { $in: ["pending", "failed"] } }, { status: "refunding", refundAttemptedAt: { $lte: retryBefore } }] }
    : { status: { $in: ["pending", "failed"] } };
  const claim = await Payment.findOneAndUpdate(
    { gatewayPaymentId: paymentId, ...statusFilter },
    { $set: { status: "refunding", refundAttemptedAt: new Date() } },
    { new: true }
  );
  if (!claim) return;
  const gateway = orderService.getGateway();
  const providerPayment = await gateway.payments.fetch(paymentId);
  const amountRemaining = providerPayment.amount - (providerPayment.amount_refunded || 0);
  if (amountRemaining > 0) {
    await gateway.payments.refund(paymentId, {
      amount: amountRemaining,
      notes: { reason: "Order reservation expired or was cancelled" },
    });
  }
  await Payment.updateOne({ _id: claim._id }, { $set: { status: "refunded", rawResponse } });
  await Order.updateOne({ _id: claim.orderId }, { $set: { paymentStatus: "refunded", status: "refunded" } });
};

exports.verifyCheckout = async (userId, input) => {
  const gateway = orderService.getGateway();
  const payment = await Payment.findOne({
    orderId: input.orderId,
    gateway: "razorpay",
    gatewayOrderId: input.razorpay_order_id,
  });
  if (!payment) throw new AppError("Payment order does not match", 400);
  const order = await Order.findOne({ _id: input.orderId, userId });
  if (!order) throw new AppError("Order not found", 404);

  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${input.razorpay_order_id}|${input.razorpay_payment_id}`)
    .digest("hex");
  if (!safeEqual(expected, input.razorpay_signature)) throw new AppError("Invalid payment signature", 400);

  const gatewayPayment = await gateway.payments.fetch(input.razorpay_payment_id);
  if (gatewayPayment.order_id !== payment.gatewayOrderId
    || gatewayPayment.amount !== toMinorUnits(payment.amount)
    || gatewayPayment.currency !== payment.currency
    || gatewayPayment.status !== "captured") {
    throw new AppError("Razorpay has not confirmed a captured payment for this order", 409);
  }
  const result = await markCaptured({
    gatewayOrderId: payment.gatewayOrderId,
    gatewayPaymentId: gatewayPayment.id,
    amount: gatewayPayment.amount,
    currency: gatewayPayment.currency,
    rawResponse: { id: gatewayPayment.id, status: gatewayPayment.status },
  });
  if (result.refundRequired) {
    await refundLatePayment(gatewayPayment.id, { id: gatewayPayment.id, status: "refunded" });
    throw new AppError("The order reservation expired; the captured payment is being refunded", 409);
  }
  return Order.findById(order._id);
};

exports.handleWebhook = async (body, signature) => {
  if (!Buffer.isBuffer(body) || !process.env.RAZORPAY_WEBHOOK_SECRET) {
    throw new AppError("Razorpay webhook is not configured", 503);
  }
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET).update(body).digest("hex");
  if (!safeEqual(expected, signature)) throw new AppError("Invalid webhook signature", 401);

  let event;
  try {
    event = JSON.parse(body.toString("utf8"));
  } catch {
    throw new AppError("Invalid webhook body", 400);
  }
  const entity = event.payload && event.payload.payment && event.payload.payment.entity;
  if (event.event === "payment.failed") {
    if (!entity || !entity.order_id || !entity.id) throw new AppError("Malformed payment.failed event", 400);
    await exports.markFailed(entity.order_id, entity.id);
    return { received: true };
  }
  if (event.event !== "payment.captured") return { received: true, ignored: true };
  if (!entity || !entity.order_id || !entity.id || !Number.isInteger(entity.amount)) {
    throw new AppError("Malformed payment.captured event", 400);
  }
  const result = await markCaptured({
    gatewayOrderId: entity.order_id,
    gatewayPaymentId: entity.id,
    amount: entity.amount,
    currency: entity.currency,
    rawResponse: { event: event.event, paymentId: entity.id, status: entity.status },
  });
  if (result.refundRequired) await refundLatePayment(entity.id, { event: event.event, status: "refunded" });
  return { received: true };
};

exports.markFailed = async (gatewayOrderId, gatewayPaymentId) => {
  const payment = await Payment.findOne({ gateway: "razorpay", gatewayOrderId });
  if (!payment || payment.status === "success") return;
  await Payment.updateOne(
    { _id: payment._id, status: "pending" },
    { $set: { status: "failed", gatewayPaymentId } }
  );
  await Order.updateOne({ _id: payment.orderId, paymentStatus: "pending" }, { $set: { paymentStatus: "failed" } });
  await orderService.releaseReservation(payment.orderId, "failed");
};

exports.retryPendingRefunds = async () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return 0;

  const cutoff = new Date(Date.now() - 5 * 60 * 1000);
  const payments = await Payment.find({
    status: "refunding",
    refundAttemptedAt: { $lte: cutoff },
    gatewayPaymentId: { $ne: null },
  }).select("gatewayPaymentId");
  for (const payment of payments) {
    await refundLatePayment(payment.gatewayPaymentId, { retry: true }, true);
  }
  return payments.length;
};
