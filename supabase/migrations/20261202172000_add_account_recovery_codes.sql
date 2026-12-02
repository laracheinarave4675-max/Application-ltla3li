CREATE TABLE IF NOT EXISTS public.account_recovery_codes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  CONSTRAINT account_recovery_codes_hash_unique UNIQUE (code_hash)
);

CREATE INDEX IF NOT EXISTS account_recovery_codes_user_active_idx
  ON public.account_recovery_codes (user_id, expires_at)
  WHERE used_at IS NULL;

ALTER TABLE public.account_recovery_codes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.account_recovery_codes FROM anon, authenticated;
GRANT ALL ON public.account_recovery_codes TO service_role;

CREATE OR REPLACE FUNCTION public.consume_account_recovery_code(p_user_id uuid, p_code_hash text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id bigint;
BEGIN
  SELECT id INTO v_id
  FROM public.account_recovery_codes
  WHERE user_id = p_user_id
    AND code_hash = p_code_hash
    AND used_at IS NULL
    AND expires_at > now()
  FOR UPDATE;

  IF v_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.account_recovery_codes
  SET used_at = now()
  WHERE id = v_id AND used_at IS NULL;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_account_recovery_code(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_account_recovery_code(uuid, text) TO service_role;
