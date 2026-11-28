-- ==============================================================================
-- AK Store (Cosmetics & Bangles) - Complete PostgreSQL / Supabase Schema
-- Includes: Tables, Constraints, Indexes, Triggers, Atomic Order Functions,
--           Row Level Security (RLS) Policies, Storage Bucket & Seed Data
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. HELPER FUNCTIONS FOR TRIGGERS & RLS
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ==============================================================================
-- 2. TABLES
-- ==============================================================================

-- Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_single_admin_idx
  ON public.profiles (role)
  WHERE role = 'admin';

-- Categories & Subcategories (self-referencing)
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Products
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  subcategory_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  sale_price NUMERIC(10, 2) CHECK (sale_price IS NULL OR sale_price >= 0),
  sku TEXT NOT NULL UNIQUE,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  sales_count INTEGER NOT NULL DEFAULT 0 CHECK (sales_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Product Images
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Product Variants (Bangle size/color, Cosmetic shade)
CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  value TEXT NOT NULL,
  variant_type TEXT NOT NULL DEFAULT 'other' CHECK (variant_type IN ('size', 'color', 'shade', 'other')),
  price_adjustment NUMERIC(10, 2) NOT NULL DEFAULT 0,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  sku_suffix TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Persistent Carts for Logged-in Users
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Cart Items
CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cart_items_unique_product_variant
  ON public.cart_items (cart_id, product_id, COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- Wishlists
CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

-- Saved Addresses
CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  postal_code TEXT NOT NULL DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Coupons
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value > 0),
  min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
  max_uses INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  guest_email TEXT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  shipping_city TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT 'cod',
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  shipping_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  total NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
  coupon_id UUID REFERENCES public.coupons(id) ON DELETE SET NULL,
  coupon_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Order Items
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  variant_label TEXT NOT NULL DEFAULT '',
  sku TEXT NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total NUMERIC(10, 2) NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- A private idempotency ledger prevents duplicate stock restoration on retries.
CREATE TABLE IF NOT EXISTS public.order_stock_restorations (
  order_id UUID PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  restored_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Product Reviews (Verified purchasers, admin-moderated)
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, user_id)
);

-- Contact Form Messages
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Banners
CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  link_url TEXT NOT NULL DEFAULT '/shop',
  cta_text TEXT NOT NULL DEFAULT 'Shop Now',
  placement TEXT NOT NULL DEFAULT 'hero' CHECK (placement IN ('hero', 'offer', 'promo')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Site Settings (Singleton row id = 1)
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'AK Store',
  tagline TEXT NOT NULL DEFAULT 'Elegance in Every Shade & Shimmer',
  logo_url TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT 'hello@akstore.com',
  contact_phone TEXT NOT NULL DEFAULT '+92 300 0000000',
  whatsapp_phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT 'Lahore, Pakistan',
  currency_symbol TEXT NOT NULL DEFAULT 'Rs.',
  shipping_fee NUMERIC(10, 2) NOT NULL DEFAULT 200 CHECK (shipping_fee >= 0),
  free_shipping_threshold NUMERIC(10, 2) NOT NULL DEFAULT 3000 CHECK (free_shipping_threshold >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Email Logs
CREATE TABLE IF NOT EXISTS public.email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  template TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'retrying')),
  attempts INTEGER NOT NULL DEFAULT 1,
  error_message TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Admin Activity Logs
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Newsletter Subscribers
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 3. INDEXES
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_categories_parent ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_subcategory ON public.products(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_products_active_featured ON public.products(is_active, is_archived, is_featured);
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products(slug);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_product_variants_product ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product_status ON public.reviews(product_id, status);
CREATE INDEX IF NOT EXISTS idx_wishlists_user ON public.wishlists(user_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON public.email_logs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_created ON public.admin_activity_logs(created_at DESC);

-- ==============================================================================
-- 4. UPDATED_AT TRIGGERS
-- ==============================================================================

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_product_variants_updated_at ON public.product_variants;
CREATE TRIGGER trg_product_variants_updated_at BEFORE UPDATE ON public.product_variants FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_carts_updated_at ON public.carts;
CREATE TRIGGER trg_carts_updated_at BEFORE UPDATE ON public.carts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_cart_items_updated_at ON public.cart_items;
CREATE TRIGGER trg_cart_items_updated_at BEFORE UPDATE ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_addresses_updated_at ON public.addresses;
CREATE TRIGGER trg_addresses_updated_at BEFORE UPDATE ON public.addresses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_coupons_updated_at ON public.coupons;
CREATE TRIGGER trg_coupons_updated_at BEFORE UPDATE ON public.coupons FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_reviews_updated_at ON public.reviews;
CREATE TRIGGER trg_reviews_updated_at BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_banners_updated_at ON public.banners;
CREATE TRIGGER trg_banners_updated_at BEFORE UPDATE ON public.banners FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_email_logs_updated_at ON public.email_logs;
CREATE TRIGGER trg_email_logs_updated_at BEFORE UPDATE ON public.email_logs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ==============================================================================
-- 5. AUTO-CREATE PROFILE ON SIGNUP TRIGGER
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 6. ADMIN CHECK HELPER (SECURITY DEFINER to avoid RLS recursion)
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_blocked = FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.prevent_self_privilege_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() = OLD.id AND (
    NEW.role IS DISTINCT FROM OLD.role
    OR NEW.is_blocked IS DISTINCT FROM OLD.is_blocked
    OR NEW.email IS DISTINCT FROM OLD.email
  ) THEN
    RAISE EXCEPTION 'Users cannot change protected profile fields';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_self_privilege_changes ON public.profiles;
CREATE TRIGGER trg_prevent_self_privilege_changes
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_self_privilege_changes();

CREATE OR REPLACE FUNCTION public.enforce_verified_review_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Reviews must be submitted by the signed-in purchaser';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.product_id = NEW.product_id
      AND o.user_id = auth.uid()
      AND o.status = 'delivered'
  ) THEN
    RAISE EXCEPTION 'A delivered order is required to review this product';
  END IF;

  NEW.status := 'pending';
  NEW.is_verified_purchase := TRUE;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_verified_review_insert ON public.reviews;
CREATE TRIGGER trg_enforce_verified_review_insert
  BEFORE INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_review_insert();

-- ==============================================================================
-- 7. ATOMIC ORDER PLACEMENT & CANCELLATION FUNCTIONS
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.place_order_atomic(
  p_user_id UUID,
  p_guest_email TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_shipping_address TEXT,
  p_shipping_city TEXT,
  p_notes TEXT,
  p_payment_method TEXT,
  p_coupon_code TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id UUID;
  v_order_number TEXT;
  v_item JSONB;
  v_product RECORD;
  v_variant RECORD;
  v_qty INTEGER;
  v_unit_price NUMERIC(10, 2);
  v_line_total NUMERIC(10, 2);
  v_subtotal NUMERIC(10, 2) := 0;
  v_discount_amount NUMERIC(10, 2) := 0;
  v_shipping_fee NUMERIC(10, 2) := 0;
  v_free_threshold NUMERIC(10, 2) := 0;
  v_total NUMERIC(10, 2) := 0;
  v_coupon RECORD;
  v_coupon_id UUID := NULL;
  v_applied_coupon_code TEXT := NULL;
  v_variant_id UUID;
  v_variant_label TEXT;
  v_sku TEXT;
  v_low_stock_products JSONB := '[]'::jsonb;
BEGIN
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart cannot be empty';
  END IF;

  -- Load site shipping settings
  SELECT shipping_fee, free_shipping_threshold
  INTO v_shipping_fee, v_free_threshold
  FROM public.site_settings
  WHERE id = 1;

  v_shipping_fee := COALESCE(v_shipping_fee, 200);
  v_free_threshold := COALESCE(v_free_threshold, 3000);

  -- Generate unique order number
  v_order_number := 'AK-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || UPPER(SUBSTRING(gen_random_uuid()::text, 1, 6));

  -- Create initial order shell (totals updated after item loop)
  INSERT INTO public.orders (
    order_number, user_id, guest_email, customer_name, customer_phone,
    shipping_address, shipping_city, notes, payment_method,
    payment_status, status, subtotal, discount_amount, shipping_fee, total
  )
  VALUES (
    v_order_number, p_user_id, p_guest_email, p_customer_name, p_customer_phone,
    p_shipping_address, p_shipping_city, COALESCE(p_notes, ''), COALESCE(p_payment_method, 'cod'),
    'pending', 'pending', 0, 0, 0, 0
  )
  RETURNING id INTO v_order_id;

  -- Process each item with row-level locks to prevent overselling
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::UUID
      AND is_active = TRUE
      AND is_archived = FALSE
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found or unavailable';
    END IF;

    v_unit_price := COALESCE(v_product.sale_price, v_product.price);
    v_variant_id := NULLIF(v_item->>'variant_id', '')::UUID;
    v_variant_label := '';
    v_sku := v_product.sku;

    IF v_variant_id IS NOT NULL THEN
      SELECT * INTO v_variant
      FROM public.product_variants
      WHERE id = v_variant_id
        AND product_id = v_product.id
        AND is_active = TRUE
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected variant is unavailable for %', v_product.name;
      END IF;

      IF v_variant.stock_quantity < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for % (%)', v_product.name, v_variant.value;
      END IF;

      UPDATE public.product_variants
      SET stock_quantity = stock_quantity - v_qty
      WHERE id = v_variant.id;

      v_unit_price := GREATEST(0, v_unit_price + v_variant.price_adjustment);
      v_variant_label := v_variant.name || ': ' || v_variant.value;
      IF v_variant.sku_suffix <> '' THEN
        v_sku := v_sku || '-' || v_variant.sku_suffix;
      END IF;
    ELSE
      IF v_product.stock_quantity < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for %', v_product.name;
      END IF;
    END IF;

    -- Deduct product stock and increment sales_count
    UPDATE public.products
    SET stock_quantity = GREATEST(0, stock_quantity - v_qty),
        sales_count = sales_count + v_qty
    WHERE id = v_product.id;

    -- Check if product crossed low-stock threshold
    IF (v_product.stock_quantity - v_qty) <= v_product.low_stock_threshold THEN
      v_low_stock_products := v_low_stock_products || jsonb_build_object(
        'id', v_product.id,
        'name', v_product.name,
        'sku', v_product.sku,
        'remaining_stock', GREATEST(0, v_product.stock_quantity - v_qty)
      );
    END IF;

    v_line_total := v_unit_price * v_qty;
    v_subtotal := v_subtotal + v_line_total;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id, product_name, variant_label, sku, unit_price, quantity, line_total
    )
    VALUES (
      v_order_id, v_product.id, v_variant_id, v_product.name, v_variant_label, v_sku, v_unit_price, v_qty, v_line_total
    );
  END LOOP;

  -- Validate and apply coupon server-side
  IF p_coupon_code IS NOT NULL AND TRIM(p_coupon_code) <> '' THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE UPPER(code) = UPPER(TRIM(p_coupon_code))
      AND is_active = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid or inactive coupon code';
    END IF;

    IF v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at < NOW() THEN
      RAISE EXCEPTION 'Coupon has expired';
    END IF;

    IF v_coupon.max_uses IS NOT NULL AND v_coupon.used_count >= v_coupon.max_uses THEN
      RAISE EXCEPTION 'Coupon usage limit reached';
    END IF;

    IF v_subtotal < v_coupon.min_order_amount THEN
      RAISE EXCEPTION 'Order subtotal does not meet coupon minimum';
    END IF;

    IF v_coupon.discount_type = 'percentage' THEN
      v_discount_amount := ROUND((v_subtotal * v_coupon.discount_value) / 100.0, 2);
    ELSE
      v_discount_amount := LEAST(v_subtotal, v_coupon.discount_value);
    END IF;

    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE id = v_coupon.id;

    v_coupon_id := v_coupon.id;
    v_applied_coupon_code := v_coupon.code;
  END IF;

  -- Calculate shipping fee
  IF (v_subtotal - v_discount_amount) >= v_free_threshold THEN
    v_shipping_fee := 0;
  END IF;

  v_total := GREATEST(0, v_subtotal - v_discount_amount + v_shipping_fee);

  -- Update order totals
  UPDATE public.orders
  SET subtotal = v_subtotal,
      discount_amount = v_discount_amount,
      shipping_fee = v_shipping_fee,
      total = v_total,
      coupon_id = v_coupon_id,
      coupon_code = v_applied_coupon_code
  WHERE id = v_order_id;

  -- Clear user's persistent DB cart if logged in
  IF p_user_id IS NOT NULL THEN
    DELETE FROM public.cart_items
    WHERE cart_id IN (SELECT id FROM public.carts WHERE user_id = p_user_id);
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'subtotal', v_subtotal,
    'discount_amount', v_discount_amount,
    'shipping_fee', v_shipping_fee,
    'total', v_total,
    'low_stock_products', v_low_stock_products
  );
END;
$$;

-- Restore stock when an order is cancelled
CREATE OR REPLACE FUNCTION public.restore_order_stock(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_restored_order_id UUID;
  v_item RECORD;
BEGIN
  PERFORM 1
  FROM public.orders
  WHERE id = p_order_id AND status = 'cancelled'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO public.order_stock_restorations (order_id)
  VALUES (p_order_id)
  ON CONFLICT (order_id) DO NOTHING
  RETURNING order_id INTO v_restored_order_id;

  IF v_restored_order_id IS NULL THEN
    RETURN;
  END IF;

  FOR v_item IN
    SELECT product_id, variant_id, quantity
    FROM public.order_items
    WHERE order_id = p_order_id
  LOOP
    IF v_item.product_id IS NOT NULL THEN
      UPDATE public.products
      SET stock_quantity = stock_quantity + v_item.quantity,
          sales_count = GREATEST(0, sales_count - v_item.quantity)
      WHERE id = v_item.product_id;
    END IF;

    IF v_item.variant_id IS NOT NULL THEN
      UPDATE public.product_variants
      SET stock_quantity = stock_quantity + v_item.quantity
      WHERE id = v_item.variant_id;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_order_and_restore_stock(
  p_order_id UUID,
  p_user_id UUID,
  p_expected_status TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_cancelled_order_id UUID;
BEGIN
  UPDATE public.orders
  SET status = 'cancelled'
  WHERE id = p_order_id
    AND status <> 'cancelled'
    AND status = p_expected_status
    AND (
      (p_user_id IS NULL)
      OR (user_id = p_user_id AND status = 'pending')
    )
  RETURNING id INTO v_cancelled_order_id;

  IF v_cancelled_order_id IS NULL THEN
    RETURN FALSE;
  END IF;

  PERFORM public.restore_order_stock(p_order_id);
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.place_order_atomic(
  UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_order_atomic(
  UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB
) TO service_role;

REVOKE ALL ON FUNCTION public.restore_order_stock(UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.restore_order_stock(UUID)
  TO service_role;
REVOKE ALL ON FUNCTION public.cancel_order_and_restore_stock(UUID, UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_order_and_restore_stock(UUID, UUID, TEXT)
  TO service_role;

-- ==============================================================================
-- 8. ROW LEVEL SECURITY (RLS) POLICIES ON EVERY TABLE
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_stock_restorations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.order_stock_restorations FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.order_stock_restorations TO service_role;

-- PROFILES
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "Admins can update any profile" ON public.profiles FOR UPDATE USING (public.is_admin());

-- CATEGORIES
CREATE POLICY "Public can view active categories" ON public.categories FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins can manage categories" ON public.categories FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- PRODUCTS
CREATE POLICY "Public can view active products" ON public.products FOR SELECT USING ((is_active = TRUE AND is_archived = FALSE) OR public.is_admin());
CREATE POLICY "Admins can manage products" ON public.products FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- PRODUCT IMAGES
CREATE POLICY "Public can view product images" ON public.product_images FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND ((p.is_active = TRUE AND p.is_archived = FALSE) OR public.is_admin()))
);
CREATE POLICY "Admins can manage product images" ON public.product_images FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- PRODUCT VARIANTS
CREATE POLICY "Public can view active variants" ON public.product_variants FOR SELECT USING (
  is_active = TRUE OR public.is_admin()
);
CREATE POLICY "Admins can manage variants" ON public.product_variants FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CARTS
CREATE POLICY "Users can manage own cart" ON public.carts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- CART ITEMS
CREATE POLICY "Users can manage own cart items" ON public.cart_items FOR ALL USING (
  EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
);

-- WISHLISTS
CREATE POLICY "Users can manage own wishlist" ON public.wishlists FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ADDRESSES
CREATE POLICY "Users can manage own addresses" ON public.addresses FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- COUPONS
CREATE POLICY "Public can view active coupons" ON public.coupons FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins can manage coupons" ON public.coupons FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ORDERS
CREATE POLICY "Users can view own orders" ON public.orders FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Admins can update orders" ON public.orders FOR UPDATE USING (public.is_admin());
CREATE POLICY "Users can cancel own pending orders" ON public.orders FOR UPDATE USING (auth.uid() = user_id AND status = 'pending') WITH CHECK (auth.uid() = user_id AND status = 'cancelled');

-- ORDER ITEMS
CREATE POLICY "Users can view own order items" ON public.order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_admin()))
);

-- REVIEWS
CREATE POLICY "Public can view approved reviews" ON public.reviews FOR SELECT USING (status = 'approved' OR auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Authenticated users can create reviews" ON public.reviews FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage reviews" ON public.reviews FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CONTACT MESSAGES
CREATE POLICY "Anyone can submit contact message" ON public.contact_messages FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Admins can view and update contact messages" ON public.contact_messages FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- BANNERS
CREATE POLICY "Public can view active banners" ON public.banners FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins can manage banners" ON public.banners FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- SITE SETTINGS
CREATE POLICY "Public can view site settings" ON public.site_settings FOR SELECT USING (TRUE);
CREATE POLICY "Admins can update site settings" ON public.site_settings FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- EMAIL LOGS
CREATE POLICY "Admins can view email logs" ON public.email_logs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ADMIN ACTIVITY LOGS
CREATE POLICY "Admins can view activity logs" ON public.admin_activity_logs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- NEWSLETTER
CREATE POLICY "Anyone can subscribe to newsletter" ON public.newsletter_subscribers FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Admins can view subscribers" ON public.newsletter_subscribers FOR SELECT USING (public.is_admin());

-- ==============================================================================
-- 9. STORAGE BUCKET: product-images
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  TRUE,
  5242880, -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = TRUE,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

DROP POLICY IF EXISTS "Public read access for product images" ON storage.objects;
CREATE POLICY "Public read access for product images"
ON storage.objects FOR SELECT
USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admins can upload product images" ON storage.objects;
CREATE POLICY "Admins can upload product images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update product images" ON storage.objects;
CREATE POLICY "Admins can update product images"
ON storage.objects FOR UPDATE
USING (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete product images" ON storage.objects;
CREATE POLICY "Admins can delete product images"
ON storage.objects FOR DELETE
USING (bucket_id = 'product-images' AND public.is_admin());

-- ==============================================================================
-- 10. SEED DATA (Initial Store Settings, Categories, Banners, Coupons, Products)
-- ==============================================================================

INSERT INTO public.site_settings (id, store_name, tagline, contact_email, contact_phone, address, currency_symbol, shipping_fee, free_shipping_threshold)
VALUES (1, 'AK Store', 'Elegance in Every Shade & Shimmer', 'hello@akstore.com', '+92 300 1234567', 'Gulberg III, Lahore, Pakistan', 'Rs.', 200, 3000)
ON CONFLICT (id) DO NOTHING;

-- Root Categories
INSERT INTO public.categories (id, name, slug, description, image_url, parent_id, sort_order, is_active) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Cosmetics', 'cosmetics', 'Velvety lipsticks, radiant highlighters, and everyday beauty essentials.', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=800&q=80', NULL, 1, TRUE),
  ('11111111-1111-1111-1111-111111111102', 'Bangles', 'bangles', 'Handcrafted gold-plated, kundan, and minimalist everyday bangles.', 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=800&q=80', NULL, 2, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- Subcategories
INSERT INTO public.categories (id, name, slug, description, image_url, parent_id, sort_order, is_active) VALUES
  ('22222222-2222-2222-2222-222222222201', 'Lipsticks & Tints', 'lipsticks-tints', 'Long-wear matte and satin lip colors.', 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=800&q=80', '11111111-1111-1111-1111-111111111101', 1, TRUE),
  ('22222222-2222-2222-2222-222222222202', 'Face & Glow', 'face-glow', 'Blushes, highlighters, and luminous foundations.', 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=800&q=80', '11111111-1111-1111-1111-111111111101', 2, TRUE),
  ('22222222-2222-2222-2222-222222222203', 'Bridal & Kundan Bangles', 'bridal-kundan-bangles', 'Intricate festive and bridal bangle sets.', 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&q=80', '11111111-1111-1111-1111-111111111102', 1, TRUE),
  ('22222222-2222-2222-2222-222222222204', 'Minimalist Everyday', 'minimalist-everyday', 'Sleek gold-tone cuffs and stackable bracelets.', 'https://images.unsplash.com/photo-1573408301185-9146fe634ad0?w=800&q=80', '11111111-1111-1111-1111-111111111102', 2, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- Sample Products
INSERT INTO public.products (id, name, slug, description, category_id, subcategory_id, price, sale_price, sku, stock_quantity, low_stock_threshold, is_featured, is_active, sales_count) VALUES
  ('33333333-3333-3333-3333-333333333301', 'Velvet Rose Matte Lipstick', 'velvet-rose-matte-lipstick', 'Richly pigmented, non-drying matte lipstick enriched with shea butter and vitamin E for all-day comfort.', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222201', 1450, 1199, 'COS-LIP-001', 45, 5, TRUE, TRUE, 38),
  ('33333333-3333-3333-3333-333333333302', 'Champagne Pearl Liquid Highlighter', 'champagne-pearl-liquid-highlighter', 'Silky, buildable liquid illuminator that melts effortlessly into skin for a soft-focus golden glow.', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222202', 1850, NULL, 'COS-GLW-002', 30, 5, TRUE, TRUE, 24),
  ('33333333-3333-3333-3333-333333333303', 'Blush Petal Cream Cheek Tint', 'blush-petal-cream-cheek-tint', 'Weightless cream-to-powder blush that delivers a natural, dewy flush suitable for all skin tones.', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222202', 1200, 999, 'COS-BLS-003', 28, 5, FALSE, TRUE, 19),
  ('33333333-3333-3333-3333-333333333304', 'Royal Kundan Gold-Plated Bangle Set', 'royal-kundan-gold-plated-bangle-set', 'Handcrafted 6-piece kundan and faux-pearl bangle set finished in 22k antique gold plating.', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222203', 3200, 2750, 'BNG-KND-001', 18, 4, TRUE, TRUE, 42),
  ('33333333-3333-3333-3333-333333333305', 'Aurelia Minimalist Twist Cuff', 'aurelia-minimalist-twist-cuff', 'Tarnish-resistant 18k gold-plated stainless steel twisted bangle designed for effortless daily stacking.', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222204', 1650, NULL, 'BNG-MIN-002', 35, 5, TRUE, TRUE, 31),
  ('33333333-3333-3333-3333-333333333306', 'Zari Crystal Stackable Bangles (Set of 4)', 'zari-crystal-stackable-bangles', 'Delicate crystal-studded slim bangles in rose gold and champagne tones for festive evenings.', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222204', 2100, 1799, 'BNG-STK-003', 22, 5, FALSE, TRUE, 15)
ON CONFLICT (slug) DO NOTHING;

-- Product Images
INSERT INTO public.product_images (product_id, url, alt_text, sort_order) VALUES
  ('33333333-3333-3333-3333-333333333301', 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=900&q=80', 'Velvet Rose Matte Lipstick', 0),
  ('33333333-3333-3333-3333-333333333302', 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=900&q=80', 'Champagne Pearl Liquid Highlighter', 0),
  ('33333333-3333-3333-3333-333333333303', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=900&q=80', 'Blush Petal Cream Cheek Tint', 0),
  ('33333333-3333-3333-3333-333333333304', 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=900&q=80', 'Royal Kundan Gold-Plated Bangle Set', 0),
  ('33333333-3333-3333-3333-333333333305', 'https://images.unsplash.com/photo-1573408301185-9146fe634ad0?w=900&q=80', 'Aurelia Minimalist Twist Cuff', 0),
  ('33333333-3333-3333-3333-333333333306', 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=900&q=80', 'Zari Crystal Stackable Bangles', 0)
ON CONFLICT DO NOTHING;

-- Product Variants
INSERT INTO public.product_variants (product_id, name, value, variant_type, price_adjustment, stock_quantity, sku_suffix) VALUES
  ('33333333-3333-3333-3333-333333333301', 'Shade', 'Rosewood', 'shade', 0, 20, 'RSW'),
  ('33333333-3333-3333-3333-333333333301', 'Shade', 'Crimson Velvet', 'shade', 0, 15, 'CRM'),
  ('33333333-3333-3333-3333-333333333301', 'Shade', 'Nude Mocha', 'shade', 0, 10, 'NMH'),
  ('33333333-3333-3333-3333-333333333304', 'Size', '2.4 (Small)', 'size', 0, 6, '24'),
  ('33333333-3333-3333-3333-333333333304', 'Size', '2.6 (Medium)', 'size', 0, 8, '26'),
  ('33333333-3333-3333-3333-333333333304', 'Size', '2.8 (Large)', 'size', 0, 4, '28'),
  ('33333333-3333-3333-3333-333333333305', 'Color', 'Yellow Gold', 'color', 0, 20, 'YGD'),
  ('33333333-3333-3333-3333-333333333305', 'Color', 'Rose Gold', 'color', 100, 15, 'RGD')
ON CONFLICT DO NOTHING;

-- Banners
INSERT INTO public.banners (title, subtitle, image_url, link_url, cta_text, placement, sort_order, is_active) VALUES
  ('Timeless Glow & Handcrafted Grace', 'Discover velvety cosmetics and artisan gold-plated bangles curated for every occasion.', 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=1600&q=80', '/shop', 'Explore Collection', 'hero', 1, TRUE),
  ('Festive Offer: 10% Off First Order', 'Use code WELCOME10 at checkout on orders above Rs. 1,500.', 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=1200&q=80', '/shop?category=bangles', 'Shop Bangles', 'offer', 1, TRUE)
ON CONFLICT DO NOTHING;

-- Sample Welcome Coupon
INSERT INTO public.coupons (code, description, discount_type, discount_value, min_order_amount, max_uses, is_active) VALUES
  ('WELCOME10', '10% off your first order above Rs. 1,500', 'percentage', 10, 1500, 500, TRUE)
ON CONFLICT (code) DO NOTHING;
