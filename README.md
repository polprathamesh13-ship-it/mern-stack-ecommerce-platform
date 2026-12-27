# E-commerce API

Express and MongoDB REST API with customer/admin roles, products, categories, carts, coupons, orders, and Razorpay payments.

## Setup

1. Use Node.js 20.19 or newer and MongoDB configured as a replica set. MongoDB transactions are required for checkout inventory and coupon updates.
2. Run `npm install`.
3. Copy `.env.example` to `.env` in the project root. Replace the MongoDB placeholder with a real connection string and set different, random JWT secrets of at least 32 characters. Do not use the example values as credentials. Set Razorpay keys and the webhook secret to enable online payments; payment integrations are optional until used.
4. Run `npm run dev`.
5. To provision the first administrator, set `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` in the environment, then run `npm run create-admin`. There is intentionally no public admin signup endpoint.

Prices and amounts in API requests/responses are in INR (rupees), with up to two decimal places. Razorpay amounts are converted to paise. `SHIPPING_FEE` is a server-side amount; tax is currently zero and should be configured for your jurisdiction before launch.

## Main endpoints

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`
- `GET /api/products`, `GET /api/products/:id`; admin: `POST /api/products`, `PATCH /api/products/:id`, `DELETE /api/products/:id`
- `GET /api/categories`; admin: `POST /api/categories`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id`
- Authenticated cart: `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:itemId`, `DELETE /api/cart/items/:itemId`
- Authenticated checkout/orders: `POST /api/orders/checkout`, `GET /api/orders/mine`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`
- Admin orders/coupons: `GET /api/orders/admin`, `PATCH /api/orders/:id/status`, `PATCH /api/orders/:id/mark-cod-paid`, `GET|POST /api/coupons`, `DELETE /api/coupons/:code`
- Razorpay: `POST /api/payments/razorpay/verify` and `POST /api/payments/razorpay/webhook`

Checkout ignores cart price snapshots and recalculates from active product records. Stock and coupon usage are updated in a MongoDB transaction. Razorpay checkout is considered paid only after the backend validates the signature and confirms a captured payment with Razorpay, or receives a signed `payment.captured` webhook. Configure that webhook URL in the Razorpay dashboard and subscribe to `payment.captured` and `payment.failed`.

Online checkout reservations expire after 15 minutes; the server releases reserved stock and coupon usage. A payment captured after its reservation is released is sent to Razorpay for a refund. Failed refund attempts are retried by the server; monitor refund status and reconcile with the provider before production use. Orders fully covered by a coupon are confirmed without a gateway payment.

Run the focused schema validation tests with `npm test`.
