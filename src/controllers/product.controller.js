const Category = require("../models/Category");
const Product = require("../models/Product");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const sortFields = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name_asc: { name: 1 },
};

exports.list = asyncHandler(async (req, res) => {
  const { q, categoryId, minPrice, maxPrice, page, limit, sort } = req.validated.query;
  const filter = { isActive: true };
  if (categoryId) filter.categoryId = categoryId;
  if (q) filter.$text = { $search: q };
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }

  const [products, total] = await Promise.all([
    Product.find(filter)
      .select("-__v")
      .sort(sortFields[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ]);
  res.json({ success: true, data: products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.get = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.validated.params.id, isActive: true }).select("-__v");
  if (!product) throw new AppError("Product not found", 404);
  res.json({ success: true, data: product });
});

exports.create = asyncHandler(async (req, res) => {
  const category = await Category.findOne({ _id: req.body.categoryId, isActive: true });
  if (!category) throw new AppError("Active category not found", 400);
  const product = await Product.create(req.body);
  res.status(201).json({ success: true, data: product });
});

exports.update = asyncHandler(async (req, res) => {
  if (req.body.categoryId) {
    const category = await Category.findOne({ _id: req.body.categoryId, isActive: true });
    if (!category) throw new AppError("Active category not found", 400);
  }
  const product = await Product.findByIdAndUpdate(req.validated.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!product) throw new AppError("Product not found", 404);
  res.json({ success: true, data: product });
});

exports.remove = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(
    req.validated.params.id,
    { isActive: false },
    { new: true }
  );
  if (!product) throw new AppError("Product not found", 404);
  res.json({ success: true, message: "Product archived" });
});
