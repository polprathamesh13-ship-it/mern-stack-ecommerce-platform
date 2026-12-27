const { z } = require("zod");

// .strict() rejects unknown fields, so a client cannot send "role": "admin" at signup
const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 UTF-8 bytes"),
  })
  .strict();

  const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(1, "Password is required"),
  })
  .strict();

module.exports = { registerSchema, loginSchema };
