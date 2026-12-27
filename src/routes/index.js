const express = require("express");

const router = express.Router();

// Health check: open this in the browser to confirm the server is running
router.get("/health", (req, res) => {
  res.json({ success: true, status: "ok", time: new Date().toISOString() });
});

router.use("/auth", require("./auth.routes"));
router.use("/users", require("./user.routes"));
router.use("/products", require("./product.routes"));
router.use("/categories", require("./category.routes"));
router.use("/cart", require("./cart.routes"));
router.use("/orders", require("./order.routes"));
router.use("/coupons", require("./coupon.routes"));
router.use("/payments", require("./payment.routes"));

module.exports = router;

