const authService = require("../services/auth.service");
const AppError = require("../utils/AppError");

const REFRESH_COOKIE = "refreshToken";
const isProd = process.env.NODE_ENV === "production";

// The refresh token lives in an HTTP-only cookie, so JavaScript on the page cannot read it
const cookieOptions = () => ({
  httpOnly: true,
  secure: isProd,                 // cookie only sent over HTTPS in production
  sameSite: isProd ? "none" : "lax", // "none" is needed when frontend and API are on different domains
  path: "/api/auth",     //cookieisonlysenttoauthroutes
});

const sendAuthResponse = (res, status, user, accessToken, refreshToken) => {
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...cookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.status(status).json({ success: true, data: { user, accessToken } });
};

exports.register = async (req, res) => {
  const user = await authService.register(req.body);
  const { accessToken, refreshToken } = await authService.issueTokens(user);
  sendAuthResponse(res, 201, user, accessToken, refreshToken);
};

exports.login = async (req, res) => {
  const user = await authService.login(req.body);
  const { accessToken, refreshToken } = await authService.issueTokens(user);
  sendAuthResponse(res, 200, user, accessToken, refreshToken);
};

exports.refresh = async (req, res) => {
  const token = req.cookies && req.cookies[REFRESH_COOKIE];
  if (!token) throw new AppError("No refresh token provided", 401);

  const { user, accessToken, refreshToken } = await authService.refresh(token);
  sendAuthResponse(res, 200, user, accessToken, refreshToken);
};

exports.logout = async (req, res) => {
  await authService.logout(req.user._id);
  res.clearCookie(REFRESH_COOKIE, cookieOptions());
  res.json({ success: true, message: "Logged out" });
};
