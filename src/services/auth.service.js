const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");

// Refresh tokens are stored as a hash, so a leaked database cannot be used to log in
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const signAccessToken = (user) =>
  jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES || "15m" }
  );

const signRefreshToken = (user) =>
  jwt.sign({ sub: user._id.toString() }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES || "7d",
  });

// Creates a new pair of tokens and saves the refresh token hash on the user
const issueTokens = async (user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  await User.updateOne({ _id: user._id }, { refreshTokenHash: hashToken(refreshToken) });

  return { accessToken, refreshToken };
};

const register = async ({ name, email, password }) => {
  // passwordHash receives the plain password here; the pre-save hook in User.js hashes it
  return User.create({ name, email, passwordHash: password });
};

const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+passwordHash");

  // Same message for "no such user" and "wrong password" so attackers cannot tell which
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError("Invalid email or password", 401);
  }

  if (!user.isActive) {
    throw new AppError("This account is disabled", 403);
  }

  return user;
};

// Exchanges a valid refresh token for a new pair (token rotation)
const refresh = async (token) => {
  const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);

  const user = await User.findById(payload.sub).select("+refreshTokenHash");
  if (!user || !user.isActive || user.refreshTokenHash !== hashToken(token)) {
    throw new AppError("Session expired, please log in again", 401);
  }

  const tokens = await issueTokens(user);
  return { user, ...tokens };
};

const logout = (userId) => User.updateOne({ _id: userId }, { refreshTokenHash: null });

module.exports = { register, login, refresh, logout, issueTokens };
