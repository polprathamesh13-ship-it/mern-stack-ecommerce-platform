// Use this for errors you expect, e.g. throw new AppError("Product not found", 404)
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

module.exports = AppError;


// src/utils/AppError.js — Creates errors that carry an HTTP status, such as “Product not found.” Used by
// services, middleware, and controllers