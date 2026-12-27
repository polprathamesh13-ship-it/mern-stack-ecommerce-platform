module.exports = (handler) => (req, res, next) =>Promise.resolve(handler(req, res, next)).catch(next);


// src/utils/asyncHandler.js — Catches errors from async request handlers and passes them to the central error handler. Used by routes/controllers.
