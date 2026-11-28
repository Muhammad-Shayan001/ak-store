BEGIN;

DO $$
DECLARE
  v_suffix TEXT := replace(gen_random_uuid()::TEXT, '-', '');
  v_product_id UUID;
  v_order_id UUID;
  v_stock INTEGER;
  v_restoration_count INTEGER;
BEGIN
  INSERT INTO public.products (name, slug, price, sku, stock_quantity)
  VALUES (
    'Cancellation regression fixture',
    'cancellation-test-' || v_suffix,
    100,
    'CANCEL-TEST-' || v_suffix,
    2
  )
  RETURNING id INTO v_product_id;

  INSERT INTO public.orders (
    order_number,
    guest_email,
    customer_name,
    customer_phone,
    shipping_address,
    shipping_city,
    status,
    subtotal,
    total
  )
  VALUES (
    'CANCEL-TEST-' || v_suffix,
    'cancellation-test@example.invalid',
    'Regression Test',
    '0000000000',
    'Test address',
    'Test city',
    'cancelled',
    300,
    300
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (
    order_id,
    product_id,
    product_name,
    sku,
    unit_price,
    quantity,
    line_total
  )
  VALUES (
    v_order_id,
    v_product_id,
    'Cancellation regression fixture',
    'CANCEL-TEST-' || v_suffix,
    100,
    3,
    300
  );

  PERFORM public.restore_order_stock(v_order_id);
  PERFORM public.restore_order_stock(v_order_id);

  SELECT stock_quantity INTO v_stock
  FROM public.products
  WHERE id = v_product_id;

  SELECT COUNT(*) INTO v_restoration_count
  FROM public.order_stock_restorations
  WHERE order_id = v_order_id;

  IF v_stock <> 5 OR v_restoration_count <> 1 THEN
    RAISE EXCEPTION
      'Expected stock=5 and one restoration marker; got stock=% marker_count=%',
      v_stock,
      v_restoration_count;
  END IF;
END;
$$;

ROLLBACK;
