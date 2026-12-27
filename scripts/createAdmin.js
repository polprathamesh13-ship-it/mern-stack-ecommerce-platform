// Load the project-root .env file before reading any environment variables.
const path = require("node:path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const mongoose = require("mongoose");
const connectDB = require("../src/config/db");
const User = require("../src/models/User");

// One-time script that creates the first admin account.
async function createAdmin() {
  // ?. (optional chaining) returns undefined instead of crashing when a variable is missing.
  // trim() removes leading and trailing spaces. toLowerCase() normalizes the email.
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  // Guard clause: stop early if any input is missing or the password is too short.
  if (!name || !email || !password || password.length < 12) {
    throw new Error("Set ADMIN_NAME, ADMIN_EMAIL, and an ADMIN_PASSWORD of at least 12 characters");
  }

  await connectDB();

  // Refuse to touch an existing account, so nobody's role is silently changed to admin.
  if (await User.exists({ email })) {
    throw new Error(`${email} already exists; its role will not be changed`);
  }

  const user = await User.create({ name, email, passwordHash: password, role: "admin" });
  console.log(`Admin created: ${user.email}`);
}

// Run the script. Errors are caught and reported.
// finally() always runs, so the database connection is closed on success and on failure.
createAdmin()
  .catch((err) => {
    console.error("Admin provisioning failed:", err.message);
    // Marks the process as failed (exit code 1) without stopping it immediately,
    // so the finally() block still runs.
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());