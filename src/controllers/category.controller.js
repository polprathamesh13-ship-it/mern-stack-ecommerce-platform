const Category = require("../models/Category");
const Product = require("../models/Product");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

exports.list = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 }).select("-__v");
  res.json({ success: true, data: categories });
});

exports.create = asyncHandler(async (req, res) => {
  if (req.body.parentId) {
    const parent = await Category.findOne({ _id: req.body.parentId, isActive: true });
    if (!parent) throw new AppError("Active parent category not found", 400);
  }
  const category = await Category.create(req.body);
  res.status(201).json({ success: true, data: category });
});

exports.update = asyncHandler(async (req, res) => {
  const id = req.validated.params.id;
  if (req.body.parentId) {
    if (req.body.parentId === id) throw new AppError("A category cannot be its own parent", 400);
    const parent = await Category.findOne({ _id: req.body.parentId, isActive: true });
    if (!parent) throw new AppError("Active parent category not found", 400);
    let ancestor = parent;
    const visited = new Set();
    while (ancestor) {
      const ancestorId = ancestor._id.toString();
      if (ancestorId === id || visited.has(ancestorId)) {
        throw new AppError("Category hierarchy cannot contain a cycle", 400);
      }
      visited.add(ancestorId);
      ancestor = ancestor.parentId ? await Category.findById(ancestor.parentId).select("parentId") : null;
    }
  }
  const category = await Category.findByIdAndUpdate(id, req.body, { new: true, runValidators: true });
  if (!category) throw new AppError("Category not found", 404);
  res.json({ success: true, data: category });
});

exports.remove = asyncHandler(async (req, res) => {
  const id = req.validated.params.id;
  const [category, productCount, childCount] = await Promise.all([
    Category.findById(id),
    Product.countDocuments({ categoryId: id, isActive: true }),
    Category.countDocuments({ parentId: id, isActive: true }),
  ]);
  if (!category) throw new AppError("Category not found", 404);
  if (productCount || childCount) {
    throw new AppError("Move or archive this category's products and child categories first", 409);
  }
  category.isActive = false;
  await category.save();
  res.json({ success: true, message: "Category archived" });
});
