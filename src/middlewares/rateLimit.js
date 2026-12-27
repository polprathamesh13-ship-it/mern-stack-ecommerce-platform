const rateLimit = require("express-rate-limit");

// Limits login and register attempts per IP to slow down password guessing
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: process.env.NODE_ENV === "production" ? 20 : 200, // higher in development for testing
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts, please try again in 15 minutes" },
});

module.exports = { authLimiter };


// यह कोड किसलिए है?

//  Password guessing (बार-बार अलग-अलग password try करना) से बचने के लिए।
//  अगर कोई हमलावर एक ही IP से हर मिनट सैकड़ों बार login try करे,
//  तो यह limiter उसे रोक देता है।