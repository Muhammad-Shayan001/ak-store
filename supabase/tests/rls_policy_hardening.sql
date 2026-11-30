DO $$
DECLARE
  v_unexpected_policy TEXT;
BEGIN
  SELECT policyname INTO v_unexpected_policy
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'public'
    AND (
      (tablename = 'orders' AND policyname = 'Users can cancel own pending orders')
      OR (tablename = 'contact_messages' AND policyname = 'Anyone can submit contact message')
      OR (tablename = 'newsletter_subscribers' AND policyname = 'Anyone can subscribe to newsletter')
    )
  LIMIT 1;

  IF v_unexpected_policy IS NOT NULL THEN
    RAISE EXCEPTION 'Unexpected permissive client policy remains: %', v_unexpected_policy;
  END IF;

  IF NOT (
    SELECT relrowsecurity
    FROM pg_catalog.pg_class
    WHERE oid = 'public.order_stock_restorations'::regclass
  ) THEN
    RAISE EXCEPTION 'order_stock_restorations must have RLS enabled';
  END IF;

  IF has_table_privilege('anon', 'public.orders', 'INSERT')
    OR has_table_privilege('authenticated', 'public.orders', 'INSERT')
    OR has_table_privilege('authenticated', 'public.orders', 'UPDATE')
    OR has_table_privilege('anon', 'public.contact_messages', 'INSERT')
    OR has_table_privilege('anon', 'public.newsletter_subscribers', 'INSERT')
  THEN
    RAISE EXCEPTION 'A client role still has a restricted table write grant';
  END IF;

  IF has_function_privilege(
    'authenticated',
    'public.cancel_order_and_restore_stock(uuid,uuid,text)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'Authenticated users must not execute the cancellation RPC directly';
  END IF;
END;
$$;
