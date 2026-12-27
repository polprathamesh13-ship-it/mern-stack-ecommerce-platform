const Coupon = require("../models/Coupon");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

exports.list = asyncHandler(async (req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 }).select("-__v");
  res.json({ success: true, data: coupons });
});

exports.create = asyncHandler(async (req, res) => {
  const coupon = await Coupon.create({
    ...req.body,
    code: req.body.code.toUpperCase(),
  });
  res.status(201).json({ success: true, data: coupon });
});

exports.archive = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findOneAndUpdate(
    { code: req.validated.params.code.toUpperCase() },
    { isActive: false },
    { new: true }
  );
  if (!coupon) {
    throw new AppError("Coupon not found", 404);
  }
  res.json({ success: true, data: coupon });
});
