-- Reconstructed source for the migration already recorded in the live project.
-- Production ledger version: 20261216214347 / restrict_account_private_phone_updates.
-- This file restores the missing Git source; it is NOT a request to re-run the migration.
-- Users may read their own number through the existing owner-only RLS policy, but all
-- account_private writes must go through the authenticated Edge Function using service_role.
REVOKE ALL PRIVILEGES ON TABLE public.account_private FROM anon, authenticated;
REVOKE INSERT (user_id, phone_e164, created_at),
       UPDATE (user_id, phone_e164, created_at)
  ON TABLE public.account_private
  FROM anon, authenticated;
GRANT SELECT ON TABLE public.account_private TO authenticated;
