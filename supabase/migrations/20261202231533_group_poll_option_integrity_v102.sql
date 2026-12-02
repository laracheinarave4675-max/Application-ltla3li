-- Ensure every poll is created atomically with 2-6 valid options.
CREATE OR REPLACE FUNCTION private.guard_group_poll_option_insert_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_count integer;
BEGIN
  SELECT pg_catalog.count(*)::integer INTO v_count
  FROM public.group_poll_options
  WHERE poll_id = NEW.poll_id;

  IF v_count >= 6 THEN
    RAISE EXCEPTION 'A poll can contain at most six options'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_poll_options_limit_v102 ON public.group_poll_options;
CREATE TRIGGER group_poll_options_limit_v102
  BEFORE INSERT ON public.group_poll_options
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_poll_option_insert_v102();
REVOKE ALL ON FUNCTION private.guard_group_poll_option_insert_v102() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.enforce_group_poll_option_count_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_count integer;
BEGIN
  SELECT pg_catalog.count(*)::integer INTO v_count
  FROM public.group_poll_options
  WHERE poll_id = NEW.id;

  IF v_count NOT BETWEEN 2 AND 6 THEN
    RAISE EXCEPTION 'A poll must contain between two and six options'
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$function$;
DROP TRIGGER IF EXISTS group_polls_require_options_v102 ON public.group_polls;
CREATE CONSTRAINT TRIGGER group_polls_require_options_v102
  AFTER INSERT ON public.group_polls
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION private.enforce_group_poll_option_count_v102();
REVOKE ALL ON FUNCTION private.enforce_group_poll_option_count_v102() FROM PUBLIC, anon, authenticated, service_role;
