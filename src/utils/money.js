const toMinorUnits = (amount) => Math.round(Number(amount) * 100);
const fromMinorUnits = (amount) => Number((amount / 100).toFixed(2));

module.exports = { toMinorUnits, fromMinorUnits };


// src/utils/money.js — Converts rupees to paise and back for Razorpay.
//  Used by order and payment services