DROP POLICY IF EXISTS "Users can cancel own pending orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can submit contact message" ON public.contact_messages;
DROP POLICY IF EXISTS "Anyone can subscribe to newsletter" ON public.newsletter_subscribers;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.orders FROM PUBLIC, anon, authenticated;
REVOKE INSERT ON TABLE public.contact_messages FROM PUBLIC, anon, authenticated;
REVOKE INSERT ON TABLE public.newsletter_subscribers FROM PUBLIC, anon, authenticated;
