CREATE TABLE IF NOT EXISTS public.account_recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.account_recovery_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_recovery_codes FROM anon, authenticated;
GRANT ALL ON public.account_recovery_codes TO service_role;

CREATE UNIQUE INDEX IF NOT EXISTS account_recovery_codes_user_hash_unique
  ON public.account_recovery_codes (user_id, code_hash);

CREATE INDEX IF NOT EXISTS account_recovery_codes_user_unused_idx
  ON public.account_recovery_codes (user_id)
  WHERE used_at IS NULL;

COMMENT ON TABLE public.account_recovery_codes IS
  'Hashed one-time account recovery codes. Service role only (no RLS policies).';
