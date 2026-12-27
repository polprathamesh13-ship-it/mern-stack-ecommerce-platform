const Cart = require("../models/Cart");
const Product = require("../models/Product");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const getCart = (userId) => Cart.findOneAndUpdate(
  { userId },
  { $setOnInsert: { userId, items: [] } },
  { new: true, upsert: true, setDefaultsOnInsert: true }
).populate("items.productId", "name slug price images stock isActive");

exports.get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getCart(req.user._id) });
});

exports.add = asyncHandler(async (req, res) => {
  const { productId, quantity } = req.body;
  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw new AppError("Product not found", 404);
  if (product.stock < quantity) throw new AppError("Insufficient stock", 409);

  const cart = await Cart.findOneAndUpdate(
    { userId: req.user._id },
    { $setOnInsert: { userId: req.user._id, items: [] } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  const existing = cart.items.find((item) => item.productId.toString() === productId);
  const nextQuantity = (existing ? existing.quantity : 0) + quantity;
  if (nextQuantity > 99 || product.stock < nextQuantity) throw new AppError("Requested quantity is unavailable", 409);
  if (existing) {
    existing.quantity = nextQuantity;
    existing.priceSnapshot = product.price;
  } else {
    cart.items.push({ productId, quantity, priceSnapshot: product.price });
  }
  await cart.save();
  res.status(200).json({ success: true, data: await getCart(req.user._id) });
});

exports.update = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) throw new AppError("Cart not found", 404);
  const item = cart.items.id(req.validated.params.itemId);
  if (!item) throw new AppError("Cart item not found", 404);
  const product = await Product.findOne({ _id: item.productId, isActive: true });
  if (!product) throw new AppError("Product is unavailable", 409);
  if (product.stock < req.body.quantity) throw new AppError("Insufficient stock", 409);
  item.quantity = req.body.quantity;
  item.priceSnapshot = product.price;
  await cart.save();
  res.json({ success: true, data: await getCart(req.user._id) });
});

exports.remove = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) throw new AppError("Cart not found", 404);
  const item = cart.items.id(req.validated.params.itemId);
  if (!item) throw new AppError("Cart item not found", 404);
  item.deleteOne();
  await cart.save();
  res.json({ success: true, data: await getCart(req.user._id) });
});

exports.clear = asyncHandler(async (req, res) => {
  const cart = await getCart(req.user._id);
  cart.items = [];
  await cart.save();
  res.json({ success: true, data: cart });
});

