CREATE TABLE IF NOT EXISTS public.order_stock_restorations (
  order_id UUID PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  restored_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.order_stock_restorations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_stock_restorations FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.order_stock_restorations TO service_role;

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

REVOKE ALL ON FUNCTION public.restore_order_stock(UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.restore_order_stock(UUID)
  TO service_role;
REVOKE ALL ON FUNCTION public.cancel_order_and_restore_stock(UUID, UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_order_and_restore_stock(UUID, UUID, TEXT)
  TO service_role;
