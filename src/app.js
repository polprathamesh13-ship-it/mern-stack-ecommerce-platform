const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const routes = require("./routes");
const { notFound, errorHandler } = require("./middlewares/errorHandler");

const app = express();

// Security headers
app.use(helmet());

// Only allow requests from your frontend
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

// Razorpay webhook signatures require the unmodified request bytes.
app.use("/api/payments/razorpay/webhook", express.raw({ type: "application/json", limit: "1mb" }));

// Parse JSON bodies and cookies
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(cookieParser());

// All API routes live under /api
app.use("/api", routes);

// Handle unknown routes and any errors thrown by controllers
app.use(notFound);
app.use(errorHandler);

module.exports = app;
