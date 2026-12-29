
const crypto = require("crypto");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const AppError = require("../utils/AppError");
const { toMinorUnits, fromMinorUnits } = require("../utils/money");
const Cart = require("../models/Cart");
const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const Payment = require("../models/Payment");
const Product = require("../models/Product");

const gatewayClient = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new AppError("Razorpay is not configured", 503);
  }

  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

// Apply and validate coupon atomically
const useCoupon = async (code, subtotalMinor, session) => {
  const now = new Date();

  const coupon = await Coupon.findOneAndUpdate(
    {
      code: code.toUpperCase(),
      isActive: true,
      minOrderValue: {
        $lte: fromMinorUnits(subtotalMinor),
      },
      $and: [
        {
          $or: [
            { startsAt: null },
            { startsAt: { $lte: now } },
          ],
        },
        {
          $or: [
            { expiresAt: null },
            { expiresAt: { $gt: now } },
          ],
        },
        {
          $or: [
            { usageLimit: null },
            {
              $expr: {
                $lt: ["$usedCount", "$usageLimit"],
              },
            },
          ],
        },
      ],
    },
    {
      $inc: {
        usedCount: 1,
      },
    },
    {
      new: true,
      session,
    }
  );

  if (!coupon) {
    throw new AppError(
      "Coupon is invalid, expired, or fully used",
      400
    );
  }

  return coupon;
};

exports.create = async (userId, input) => {
  const session = await mongoose.startSession();
  let order;
  let payment;
  let paymentOrder;

  try {
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ userId }).session(session);

      if (!cart || cart.items.length === 0) {
        throw new AppError("Cart is empty", 400);
      }

      const orderItems = [];
      let subtotalMinor = 0;

      for (const cartItem of cart.items) {
        const product = await Product.findOne({
          _id: cartItem.productId,
          isActive: true,
          stock: { $gte: cartItem.quantity },
        }).session(session);

        if (!product) {
          throw new AppError(
            "A product is unavailable or has insufficient stock",
            409
          );
        }

        const reserved = await Product.updateOne(
          {
            _id: product._id,
            isActive: true,
            stock: { $gte: cartItem.quantity },
          },
          { $inc: { stock: -cartItem.quantity } },
          { session }
        );

        if (reserved.modifiedCount !== 1) {
          throw new AppError(
            "Product stock changed; please retry checkout",
            409
          );
        }

        const priceMinor = toMinorUnits(product.price);
        subtotalMinor += priceMinor * cartItem.quantity;

        orderItems.push({
          productId: product._id,
          name: product.name,
          price: fromMinorUnits(priceMinor),
          quantity: cartItem.quantity,
        });
      }

      // Apply coupon if provided
      const coupon = input.couponCode
        ? await useCoupon(
          input.couponCode.toUpperCase(),
          subtotalMinor,
          session
        )
        : null;

      let discountMinor = 0;

      if (coupon) {
        discountMinor =
          coupon.type === "percent"
            ? Math.round((subtotalMinor * coupon.value) / 100)
            : toMinorUnits(coupon.value);

        discountMinor = Math.min(discountMinor, subtotalMinor);
      }

      const shippingFeeMinor = toMinorUnits(
        process.env.SHIPPING_FEE || 0
      );

      if (
        !Number.isSafeInteger(shippingFeeMinor) ||
        shippingFeeMinor < 0
      ) {
        throw new AppError(
          "SHIPPING_FEE must be a non-negative amount",
          500
        );
      }

      const totalMinor =
        subtotalMinor - discountMinor + shippingFeeMinor;

      const actualPaymentMethod =
        totalMinor === 0 ? "free" : input.paymentMethod;

      const [createdOrder] = await Order.create(
        [
          {
            orderNumber: `ORD-${Date.now()}-${crypto
              .randomBytes(3)
              .toString("hex")
              .toUpperCase()}`,
            userId,
            items: orderItems,
            shippingAddress: input.shippingAddress,
            subtotal: fromMinorUnits(subtotalMinor),
            discount: fromMinorUnits(discountMinor),
            shippingFee: fromMinorUnits(shippingFeeMinor),
            tax: 0,
            total: fromMinorUnits(totalMinor),
            couponCode: coupon ? coupon.code : null,
            paymentMethod: actualPaymentMethod,
            status:
              actualPaymentMethod === "free"
                ? "confirmed"
                : "pending",
            paymentStatus:
              actualPaymentMethod === "free"
                ? "success"
                : "pending",
            reservationActive: true,
            reservationExpiresAt:
              actualPaymentMethod === "razorpay"
                ? new Date(Date.now() + 15 * 60 * 1000)
                : null,
          },
        ],
        { session }
      );

      order = createdOrder;

      if (actualPaymentMethod === "razorpay") {
        const [createdPayment] = await Payment.create(
          [
            {
              orderId: createdOrder._id,
              gateway: "razorpay",
              amount: createdOrder.total,
              currency: "INR",
              status: "pending",
            },
          ],
          { session }
        );

        payment = createdPayment;
        createdOrder.paymentId = createdPayment._id;

        await createdOrder.save({ session });
      }

      cart.items = [];
      await cart.save({ session });
    });
  } finally {
    await session.endSession();
  }

  // Create Razorpay payment order
  if (order.paymentMethod === "razorpay") {
    try {
      paymentOrder = await gatewayClient().orders.create({
        amount: toMinorUnits(order.total),
        currency: "INR",
        receipt: order.orderNumber,
        notes: {
          internalOrderId: order._id.toString(),
        },
      });

      payment.gatewayOrderId = paymentOrder.id;

      payment.rawResponse = {
        id: paymentOrder.id,
        status: paymentOrder.status,
      };

      await payment.save();
    } catch (error) {
      // Log actual Razorpay error in Render logs
      console.error("RAZORPAY ORDER CREATION ERROR:", {
        message: error.message,
        statusCode: error.statusCode,
        code: error.error?.code,
        description: error.error?.description,
        reason: error.error?.reason,
        field: error.error?.field,
      });

      await exports.releaseReservation(order._id, "failed");

      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        "Unable to create payment with Razorpay; the order reservation was released",
        502
      );
    }
  }

  return { order, paymentOrder };
};

// Release stock and coupon reservation
exports.releaseReservation = async (
  orderId,
  reason = "cancelled"
) => {
  const session = await mongoose.startSession();
  let released = false;

  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({
        _id: orderId,
        status: { $in: ["pending", "confirmed"] },
        reservationActive: true,
        $or: [
          { paymentStatus: { $ne: "success" } },
          { paymentMethod: "free" },
        ],
      }).session(session);

      if (!order) return;

      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity } },
          { session }
        );
      }

      if (order.couponCode) {
        await Coupon.updateOne(
          {
            code: order.couponCode,
            usedCount: { $gt: 0 },
          },
          { $inc: { usedCount: -1 } },
          { session }
        );
      }

      order.reservationActive = false;
      order.reservationExpiresAt = null;
      order.status =
        reason === "failed" ? "cancelled" : reason;

      if (order.paymentMethod === "razorpay") {
        order.paymentStatus = "failed";
      }

      await order.save({ session });

      await Payment.updateOne(
        {
          orderId: order._id,
          status: "pending",
        },
        { $set: { status: "failed" } },
        { session }
      );

      released = true;
    });
  } finally {
    await session.endSession();
  }

  return released;
};

// Expire Razorpay reservations
exports.expireReservations = async () => {
  const expired = await Order.find({
    status: "pending",
    paymentMethod: "razorpay",
    reservationActive: true,
    reservationExpiresAt: { $lte: new Date() },
  })
    .select("_id")
    .limit(100);

  for (const order of expired) {
    await exports.releaseReservation(order._id, "failed");
  }

  return expired.length;
};

// Cancel order
exports.cancel = async (orderId, userId, isAdmin) => {
  const order = await Order.findById(orderId);

  if (
    !order ||
    (!isAdmin && order.userId.toString() !== userId.toString())
  ) {
    throw new AppError("Order not found", 404);
  }

  if (
    order.paymentMethod === "razorpay" &&
    order.paymentStatus !== "failed"
  ) {
    throw new AppError(
      "Online orders can only be cancelled after payment fails or the payment window expires",
      409
    );
  }

  if (!["pending", "confirmed"].includes(order.status)) {
    throw new AppError("Order can no longer be cancelled", 409);
  }

  const released = await exports.releaseReservation(
    order._id,
    "cancelled"
  );

  if (!released && order.status !== "cancelled") {
    throw new AppError("Order can no longer be cancelled", 409);
  }

  return Order.findById(order._id);
};

// Update order status
exports.updateStatus = async (
  orderId,
  status,
  trackingNumber
) => {
  const order = await Order.findById(orderId);

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  if (
    status === "confirmed" &&
    order.paymentMethod === "razorpay" &&
    order.paymentStatus !== "success"
  ) {
    throw new AppError(
      "Online orders can only be confirmed after payment succeeds",
      409
    );
  }

  const allowedNext = {
    pending: ["confirmed"],
    confirmed: ["processing"],
    processing: ["shipped"],
    shipped: ["delivered"],
  };

  if (!(allowedNext[order.status] || []).includes(status)) {
    throw new AppError(
      `Cannot change order status from ${order.status} to ${status}`,
      409
    );
  }

  order.status = status;

  if (status === "processing") {
    order.reservationActive = false;
    order.reservationExpiresAt = null;
  }

  if (trackingNumber !== undefined) {
    order.trackingNumber = trackingNumber;
  }

  await order.save();

  return order;
};

// Mark COD order as paid
exports.markCodPaid = async (orderId) => {
  const order = await Order.findById(orderId);

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  if (
    order.paymentMethod !== "cod" ||
    order.status !== "delivered"
  ) {
    throw new AppError(
      "Only delivered cash-on-delivery orders can be marked paid",
      409
    );
  }

  if (order.paymentStatus === "success") {
    return order;
  }

  order.paymentStatus = "success";
  await order.save();

  return order;
};

exports.getGateway = gatewayClient;
