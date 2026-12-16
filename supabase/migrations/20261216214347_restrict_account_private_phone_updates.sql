-- Keep phone ownership records server-managed.
-- The browser only reads the signed-in user's own phone number.
-- Registration and phone changes are handled by authenticated Edge Functions
-- using the service_role key after server-side validation.

REVOKE INSERT, UPDATE ON TABLE public.account_private FROM authenticated;

DROP POLICY IF EXISTS account_private_insert_self ON public.account_private;
DROP POLICY IF EXISTS account_private_update_self ON public.account_private;
