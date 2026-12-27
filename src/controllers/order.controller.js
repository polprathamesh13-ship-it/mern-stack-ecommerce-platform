const Order = require("../models/Order");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const orderService = require("../services/order.service");

exports.checkout = asyncHandler(async (req, res) => {
  const result = await orderService.create(req.user._id, req.body);
  res.status(201).json({
    success: true,
    data: {
      order: result.order,
      ...(result.paymentOrder && {
        payment: {
          provider: "razorpay",
          orderId: result.paymentOrder.id,
          amount: result.paymentOrder.amount,
          currency: result.paymentOrder.currency,
          keyId: process.env.RAZORPAY_KEY_ID,
        },
      }),
    },
  });
});

exports.mine = asyncHandler(async (req, res) => {
  const { page, limit } = req.validated.query;
  const filter = { userId: req.user._id };
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ]);
  res.json({ success: true, data: orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.adminList = asyncHandler(async (req, res) => {
  const { page, limit } = req.validated.query;
  const [orders, total] = await Promise.all([
    Order.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(),
  ]);
  res.json({ success: true, data: orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.get = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.validated.params.id);
  if (!order || (order.userId.toString() !== req.user._id.toString() && req.user.role !== "admin")) {
    throw new AppError("Order not found", 404);
  }
  res.json({ success: true, data: order });
});

exports.cancel = asyncHandler(async (req, res) => {
  const order = await orderService.cancel(
    req.validated.params.id,
    req.user._id,
    req.user.role === "admin"
  );
  res.json({ success: true, data: order });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateStatus(
    req.validated.params.id,
    req.body.status,
    req.body.trackingNumber
  );
  res.json({ success: true, data: order });
});

exports.markCodPaid = asyncHandler(async (req, res) => {
  const order = await orderService.markCodPaid(req.validated.params.id);
  res.json({ success: true, data: order });
});
