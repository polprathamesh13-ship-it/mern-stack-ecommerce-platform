const test = require("node:test");
const assert = require("node:assert/strict");
const connectDB = require("../src/config/db");
const paymentService = require("../src/services/payment.service");

test("database startup rejects a missing MongoDB URI with a setup hint", async () => {
  const originalUri = process.env.MONGO_URI;
  delete process.env.MONGO_URI;

  try {
    await assert.rejects(connectDB(), /MONGO_URI is required.*project-root \.env file/);
  } finally {
    if (originalUri === undefined) delete process.env.MONGO_URI;
    else process.env.MONGO_URI = originalUri;
  }
});

test("database startup rejects example MongoDB URI placeholders", async () => {
  const originalUri = process.env.MONGO_URI;
  process.env.MONGO_URI = "mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/ecommerce_db";

  try {
    await assert.rejects(connectDB(), /invalid or still contains a placeholder/);
  } finally {
    if (originalUri === undefined) delete process.env.MONGO_URI;
    else process.env.MONGO_URI = originalUri;
  }
});

test("pending refund retries safely skip when Razorpay is not configured", async () => {
  const originalKeyId = process.env.RAZORPAY_KEY_ID;
  const originalKeySecret = process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;

  try {
    assert.equal(await paymentService.retryPendingRefunds(), 0);
  } finally {
    if (originalKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = originalKeyId;
    if (originalKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = originalKeySecret;
  }
});
