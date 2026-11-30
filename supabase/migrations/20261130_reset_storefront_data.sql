-- Remove demo and transactional data while preserving authentication accounts and profiles.
TRUNCATE TABLE
  public.order_stock_restorations,
  public.order_items,
  public.orders,
  public.reviews,
  public.cart_items,
  public.carts,
  public.wishlists,
  public.addresses,
  public.coupons,
  public.product_variants,
  public.product_images,
  public.products,
  public.contact_messages,
  public.banners,
  public.email_logs,
  public.admin_activity_logs,
  public.newsletter_subscribers,
  public.categories
CASCADE;

DELETE FROM storage.objects
WHERE bucket_id = 'product-images';

INSERT INTO public.site_settings (
  id, store_name, tagline, logo_url, contact_email, contact_phone,
  whatsapp_phone, address, currency_symbol, shipping_fee, free_shipping_threshold
)
VALUES (
  1, 'AK Store', 'Elegance in Every Shade & Shimmer', '', '', '',
  '', '', 'Rs.', 200, 3000
)
ON CONFLICT (id) DO UPDATE SET
  store_name = EXCLUDED.store_name,
  tagline = EXCLUDED.tagline,
  logo_url = EXCLUDED.logo_url,
  currency_symbol = EXCLUDED.currency_symbol,
  shipping_fee = EXCLUDED.shipping_fee,
  free_shipping_threshold = EXCLUDED.free_shipping_threshold;
