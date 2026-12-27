const test = require("node:test");
const assert = require("node:assert/strict");
const schemas = require("../src/validators/commerce.validator");

const id = "507f1f77bcf86cd799439011";

test("checkout accepts only server-priced payment and shipping inputs", () => {
  const valid = schemas.checkout.safeParse({
    shippingAddress: {
      fullName: "Shopper",
      phone: "+911234567890",
      line1: "12 Example Road",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411001",
    },
    paymentMethod: "razorpay",
  });
  assert.equal(valid.success, true);

  const forgedTotal = schemas.checkout.safeParse({
    shippingAddress: {
      fullName: "Shopper",
      phone: "+911234567890",
      line1: "12 Example Road",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411001",
    },
    paymentMethod: "razorpay",
    total: 1,
  });
  assert.equal(forgedTotal.success, false);
});

test("product input rejects unknown privilege fields and invalid money precision", () => {
  const validProduct = {
    name: "Sample",
    slug: "sample",
    description: "Sample product",
    price: 99.99,
    sku: "SAMPLE-1",
    categoryId: id,
  };
  assert.equal(schemas.productCreate.safeParse(validProduct).success, true);
  assert.equal(schemas.productCreate.safeParse({ ...validProduct, role: "admin" }).success, false);
  assert.equal(schemas.productCreate.safeParse({ ...validProduct, price: 1.234 }).success, false);
});

test("partial product and category updates do not reset omitted fields", () => {
  assert.deepEqual(schemas.productUpdate.parse({ name: "Updated" }), { name: "Updated" });
  assert.deepEqual(schemas.categoryUpdate.parse({ name: "Updated" }), { name: "Updated" });
});

test("coupon limits percentage discounts to 100 percent", () => {
  const coupon = {
    code: "SAVE10",
    type: "percent",
    value: 10,
    expiresAt: "2030-01-01T00:00:00.000Z",
  };
  assert.equal(schemas.couponCreate.safeParse(coupon).success, true);
  assert.equal(schemas.couponCreate.safeParse({ ...coupon, value: 101 }).success, false);
});
