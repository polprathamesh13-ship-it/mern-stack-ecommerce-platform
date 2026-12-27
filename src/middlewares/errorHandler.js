// 404 for any route that did not match
const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

// Central error handler: every error ends up here in the same JSON shape
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal server error";

  // Mongoose validation error (e.g. a required field is missing)
  if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors).map((e) => e.message).join(", ");
  }

  // Invalid ObjectId in a URL
  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Duplicate key (e.g. email already registered)
  if (err.code === 11000) {
    statusCode = 409;
    message = `Duplicate value for: ${Object.keys(err.keyValue || {}).join(", ")}`;
  }

  // JWT errors
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Invalid or expired token";
  }

  if (statusCode === 500) {
    console.error(err);
  }
  if (statusCode >= 500 && process.env.NODE_ENV === "production") {
    message = "Internal server error";
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV !== "production" && statusCode === 500 && { stack: err.stack }),
  });
};

module.exports = { notFound, errorHandler };


// यह कोड किसलिए है?

// Express में अगर कोई route match नहीं होता, या कहीं error आती है, तो डिफ़ॉल्ट रूप से Express HTML page या अधूरा response भेज देता है। इसके बजाय यह कोड:

// गलत URL पर साफ़ 404 message देता है।
// सभी errors को एक जगह से handle करता है।
// Client (जैसे React frontend) को हमेशा एक जैसा response देता है:
//  { success: false, message: "..." }।
// Production में internal details (जैसे stack trace) छिपाता है,
//  ताकि हमलावर को app की अंदरूनी जानकारी न मिले।