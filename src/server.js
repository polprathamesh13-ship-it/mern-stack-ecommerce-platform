
const path = require("node:path");

// Load project-root .env before importing application modules.
require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});

const app = require("./app");
const connectDB = require("./config/db");
const orderService = require("./services/order.service");
const paymentService = require("./services/payment.service");

const PORT = process.env.PORT || 5000;

// Validate required environment variables.
const validateEnvironment = () => {
  const requiredVariables = [
    "MONGO_URI",
    "JWT_ACCESS_SECRET",
    "JWT_REFRESH_SECRET",
  ];

  const missingVariables = requiredVariables.filter(
    (name) => !process.env[name] || !process.env[name].trim()
  );

  if (missingVariables.length) {
    throw new Error(
      `Missing required environment variables: ${missingVariables.join(", ")}. Check your project-root .env file.`
    );
  }

  // Validate JWT secrets.
  const invalidSecrets = [
    "JWT_ACCESS_SECRET",
    "JWT_REFRESH_SECRET",
  ].filter((name) => {
    const value = process.env[name].trim();

    return (
      value.length < 32 ||
      /^replace_with/i.test(value)
    );
  });

  if (invalidSecrets.length) {
    throw new Error(
      `${invalidSecrets.join(", ")} must contain unique random secrets of at least 32 characters.`
    );
  }

  if (
    process.env.JWT_ACCESS_SECRET ===
    process.env.JWT_REFRESH_SECRET
  ) {
    throw new Error(
      "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different."
    );
  }
};

// Background maintenance jobs.
let maintenanceRunning = false;

const runMaintenance = async () => {
  if (maintenanceRunning) return;

  maintenanceRunning = true;

  try {
    const results = await Promise.allSettled([
      orderService.expireReservations(),
      paymentService.retryPendingRefunds(),
    ]);

    const jobNames = [
      "Order reservation expiry",
      "Pending refund retry",
    ];

    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error(
          `${jobNames[index]} failed:`,
          result.reason?.message || result.reason
        );
      }
    });
  } finally {
    maintenanceRunning = false;
  }
};

// Start backend.
const startServer = async () => {
  try {
    validateEnvironment();

    console.log("Environment variables validated successfully.");

    // Connect database before accepting requests.
    await connectDB();

    console.log("MongoDB connected successfully.");

    // Optional service configuration warnings.
    if (
      !process.env.RAZORPAY_KEY_ID ||
      !process.env.RAZORPAY_KEY_SECRET
    ) {
      console.warn(
        "Razorpay keys missing. Online payments are unavailable."
      );
    }

    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      console.warn(
        "Razorpay webhook secret missing. Webhooks are unavailable."
      );
    }

    // Start HTTP server.
    const server = app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });

    server.on("error", (err) => {
      console.error("HTTP server error:", err.message);
      process.exit(1);
    });

    // Start background jobs after database connection.
    void runMaintenance();

    const maintenanceInterval = setInterval(() => {
      void runMaintenance();
    }, 60 * 1000);

    maintenanceInterval.unref();

  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
};

startServer();
