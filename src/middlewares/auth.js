const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");

// Checks the access token and attaches the logged-in user to req.user
const authenticate = (req, res, next) => {
  Promise.resolve().then(async () => {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
      return next(new AppError("Not logged in", 401));
    }

    const token = header.slice(7);

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    } catch (error) {
      return next(new AppError("Invalid or expired access token", 401));
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      return next(new AppError("User no longer exists or is disabled", 401));
    }

    req.user = user;
    next();
  }).catch(next);
};

// Usage: authorize("admin") or authorize("admin", "customer")
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError("You do not have permission to do this", 403));
  }
  next();
};

module.exports = { authenticate, authorize };