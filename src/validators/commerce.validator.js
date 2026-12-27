const { z } = require("zod");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");
const money = z.number().finite().min(0).refine(
  (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
  "Use at most two decimal places"
);
const slug = z.string().trim().min(1).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i);

const productFields = {
  name: z.string().trim().min(1).max(180),
  slug,
  description: z.string().trim().min(1).max(10000),
  price: money,
  compareAtPrice: money.nullable().optional(),
  sku: z.string().trim().min(1).max(80),
  stock: z.number().int().min(0).max(1000000).default(0),
  images: z.array(z.string().url()).max(12).default([]),
  categoryId: objectId,
  brand: z.string().trim().max(100).default(""),
  isActive: z.boolean().optional(),
};

const address = z.object({
  fullName: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(7).max(30),
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().length(2).default("IN"),
}).strict();

const productCreate = z.object(productFields).strict();
const productUpdate = z.object({
  name: productFields.name.optional(),
  slug: productFields.slug.optional(),
  description: productFields.description.optional(),
  price: productFields.price.optional(),
  compareAtPrice: productFields.compareAtPrice,
  sku: productFields.sku.optional(),
  stock: z.number().int().min(0).max(1000000).optional(),
  images: z.array(z.string().url()).max(12).optional(),
  categoryId: productFields.categoryId.optional(),
  brand: z.string().trim().max(100).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

const categoryCreate = z.object({
  name: z.string().trim().min(1).max(100),
  slug,
  description: z.string().trim().max(2000).optional().default(""),
  parentId: objectId.nullable().optional().default(null),
}).strict();
const categoryUpdate = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  slug: slug.optional(),
  description: z.string().trim().max(2000).optional(),
  parentId: objectId.nullable().optional(),
}).strict().refine(
  (value) => Object.keys(value).length > 0,
  "Provide at least one field to update"
);

const productQuery = z.object({
  q: z.string().trim().max(150).optional(),
  categoryId: objectId.optional(),
  minPrice: z.coerce.number().finite().min(0).optional(),
  maxPrice: z.coerce.number().finite().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(["newest", "price_asc", "price_desc", "name_asc"]).default("newest"),
}).strict().refine(
  (value) => value.minPrice === undefined || value.maxPrice === undefined || value.minPrice <= value.maxPrice,
  "minPrice cannot exceed maxPrice"
);

const idParams = z.object({ id: objectId }).strict();
const cartAdd = z.object({
  productId: objectId,
  quantity: z.number().int().min(1).max(99).default(1),
}).strict();
const cartUpdate = z.object({
  quantity: z.number().int().min(1).max(99),
}).strict();
const itemParams = z.object({ itemId: objectId }).strict();
const checkout = z.object({
  shippingAddress: address,
  paymentMethod: z.enum(["cod", "razorpay"]),
  couponCode: z.string().trim().min(1).max(40).optional(),
}).strict();
const orderListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();
const orderStatus = z.object({
  status: z.enum(["confirmed", "processing", "shipped", "delivered"]),
  trackingNumber: z.string().trim().max(100).optional(),
}).strict();
const emptyBody = z.object({}).strict().optional().default({});
const couponCreate = z.object({
  code: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9_-]+$/),
  type: z.enum(["percent", "fixed"]),
  value: money.refine((value) => value > 0, "Must be greater than zero"),
  minOrderValue: money.default(0),
  startsAt: z.coerce.date().nullable().optional().default(null),
  expiresAt: z.coerce.date().nullable().optional().default(null),
  usageLimit: z.number().int().min(1).nullable().optional().default(null),
}).strict().refine((value) => value.type !== "percent" || value.value <= 100, {
  message: "Percentage coupons cannot exceed 100",
  path: ["value"],
});
const couponParams = z.object({ code: z.string().trim().min(1).max(40) }).strict();
const razorpayVerification = z.object({
  orderId: objectId,
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().regex(/^[a-f\d]{64}$/i),
}).strict();

module.exports = {
  objectId,
  address,
  productCreate,
  productUpdate,
  productQuery,
  categoryCreate,
  categoryUpdate,
  idParams,
  cartAdd,
  cartUpdate,
  itemParams,
  checkout,
  orderListQuery,
  orderStatus,
  emptyBody,
  couponCreate,
  couponParams,
  razorpayVerification,
};
