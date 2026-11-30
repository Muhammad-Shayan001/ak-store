import { z } from "zod";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuidSchema = (message = "Invalid ID") =>
  z.string().regex(UUID_REGEX, message);
export function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter")
  .regex(/[a-z]/, "Password must include at least one lowercase letter")
  .regex(/[0-9]/, "Password must include at least one number");

export const signupSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(100),
  email: z.string().trim().email("Please enter a valid email address").max(255),
  phone: z.string().trim().min(7, "Please enter a valid phone number").max(25).optional().or(z.literal("")),
  password: strongPasswordSchema,
}).strict();

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
}).strict();

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
}).strict();

export const resetPasswordSchema = z.object({
  password: strongPasswordSchema,
  confirmPassword: z.string(),
}).strict().refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export const checkoutItemSchema = z.object({
  product_id: uuidSchema("Invalid product ID"),
  variant_id: uuidSchema("Invalid variant ID").nullable().optional(),
  quantity: z.number().int().min(1).max(50),
}).strict();

export const checkoutSchema = z.object({
  customer_name: z.string().trim().min(2, "Full name is required").max(120),
  guest_email: z.string().trim().email("Valid email is required for order updates").max(255).optional().or(z.literal("")),
  customer_phone: z.string().trim().min(7, "Valid phone number is required").max(25),
  shipping_address: z.string().trim().min(5, "Shipping address is required").max(300),
  shipping_city: z.string().trim().min(2, "City is required").max(100),
  notes: z.string().trim().max(500).optional().default(""),
  payment_method: z.enum(["cod"]).default("cod"),
  coupon_code: z.string().trim().max(40).optional().default(""),
  items: z.array(checkoutItemSchema).min(1, "Your cart is empty").max(50),
}).strict();

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email("Valid email is required").max(255),
  phone: z.string().trim().max(25).optional().default(""),
  subject: z.string().trim().min(3, "Subject is required").max(150),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000),
}).strict();

export const reviewSchema = z.object({
  product_id: uuidSchema("Invalid product"),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().default(""),
  comment: z.string().trim().min(5, "Please write at least 5 characters").max(1500),
}).strict();

export const addressSchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(50),
  full_name: z.string().trim().min(2, "Full name is required").max(100),
  phone: z.string().trim().min(7, "Phone number is required").max(25),
  address_line: z.string().trim().min(5, "Address is required").max(300),
  city: z.string().trim().min(2, "City is required").max(100),
  postal_code: z.string().trim().max(20).optional().default(""),
  is_default: z.boolean().optional().default(false),
}).strict();

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(100),
  phone: z.string().trim().max(25).optional().default(""),
}).strict();

export const productVariantInputSchema = z.object({
  id: uuidSchema("Invalid variant ID").optional(),
  name: z.string().trim().min(1).max(50),
  value: z.string().trim().min(1).max(80),
  variant_type: z.enum(["size", "color", "shade", "other"]),
  price_adjustment: z.number().finite().default(0),
  stock_quantity: z.number().int().min(0),
  sku_suffix: z.string().trim().max(30).optional().default(""),
  is_active: z.boolean().default(true),
}).strict();

export const productImageInputSchema = z.object({
  url: z.string().url("Invalid image URL"),
  alt_text: z.string().trim().max(200).optional().default(""),
  sort_order: z.number().int().min(0).default(0),
}).strict();

export const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(180),
  slug: z.string().trim().min(2, "Slug is required").max(200),
  description: z.string().trim().max(5000).default(""),
  category_id: uuidSchema("Invalid category ID").nullable().optional(),
  subcategory_id: uuidSchema("Invalid subcategory ID").nullable().optional(),
  price: z.number().finite().min(0, "Price must be non-negative"),
  sale_price: z.number().finite().min(0).nullable().optional(),
  sku: z.string().trim().min(2, "SKU is required").max(80),
  stock_quantity: z.number().int().min(0, "Stock cannot be negative"),
  low_stock_threshold: z.number().int().min(0).default(5),
  is_featured: z.boolean().default(false),
  is_active: z.boolean().default(true),
  images: z.array(productImageInputSchema).default([]),
  variants: z.array(productVariantInputSchema).default([]),
}).strict();

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(100),
  slug: z.string().trim().min(2, "Slug is required").max(120),
  description: z.string().trim().max(500).optional().default(""),
  image_url: z.string().trim().max(500).optional().default(""),
  parent_id: uuidSchema("Invalid parent category ID").nullable().optional(),
  sort_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
}).strict();

export const couponSchema = z.object({
  code: z.string().trim().min(3, "Code must be at least 3 characters").max(40).transform((v) => v.toUpperCase()),
  description: z.string().trim().max(300).optional().default(""),
  discount_type: z.enum(["percentage", "fixed"]),
  discount_value: z.number().positive("Discount value must be greater than 0"),
  min_order_amount: z.number().min(0).default(0),
  max_uses: z.number().int().positive().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
}).strict();

export const bannerSchema = z.object({
  title: z.string().trim().min(2).max(150),
  subtitle: z.string().trim().max(300).optional().default(""),
  image_url: z.string().url("Valid image URL is required"),
  link_url: z.string().trim().min(1).max(300).default("/shop"),
  cta_text: z.string().trim().min(1).max(50).default("Shop Now"),
  placement: z.enum(["hero", "offer", "promo"]).default("hero"),
  sort_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
}).strict();

export const siteSettingsSchema = z.object({
  store_name: z.string().trim().min(2).max(100),
  tagline: z.string().trim().max(200),
  logo_url: z.string().trim().max(500).optional().default(""),
  contact_email: z.string().trim().email(),
  contact_phone: z.string().trim().min(5).max(30),
  whatsapp_phone: z.string().trim().max(25).optional().default(""),
  address: z.string().trim().min(3).max(250),
  currency_symbol: z.string().trim().min(1).max(10).default("Rs."),
  shipping_fee: z.number().min(0),
  free_shipping_threshold: z.number().min(0),
}).strict();

export const newsletterSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").max(255),
}).strict();
