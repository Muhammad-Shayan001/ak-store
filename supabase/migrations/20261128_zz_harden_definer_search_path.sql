ALTER FUNCTION public.handle_new_user()
  SET search_path = pg_catalog, public;
ALTER FUNCTION public.is_admin()
  SET search_path = pg_catalog, public;
ALTER FUNCTION public.prevent_self_privilege_changes()
  SET search_path = pg_catalog, public;
ALTER FUNCTION public.enforce_verified_review_insert()
  SET search_path = pg_catalog, public;
ALTER FUNCTION public.place_order_atomic(
  UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB
) SET search_path = pg_catalog, public;
ALTER FUNCTION public.restore_order_stock(UUID)
  SET search_path = pg_catalog, public;
