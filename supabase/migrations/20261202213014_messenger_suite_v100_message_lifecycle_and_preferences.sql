-- Messenger v100: durable per-user conversation controls, saved/hidden messages,
-- pinned messages, expanded reactions, and server-enforced message edit/delete windows.

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.conversation_preferences
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz,
  ADD COLUMN IF NOT EXISTS is_favorite boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS muted_until timestamptz,
  ADD COLUMN IF NOT EXISTS theme_key text NOT NULL DEFAULT 'default';

ALTER TABLE public.conversation_preferences
  DROP CONSTRAINT IF EXISTS conversation_preferences_theme_key_check;
ALTER TABLE public.conversation_preferences
  ADD CONSTRAINT conversation_preferences_theme_key_check
  CHECK (theme_key IN ('default','emerald','ocean','violet','sunset','dark'));

ALTER TABLE public.message_reactions
  DROP CONSTRAINT IF EXISTS message_reactions_emoji_check;
ALTER TABLE public.message_reactions
  ADD CONSTRAINT message_reactions_emoji_check
  CHECK (char_length(emoji) BETWEEN 1 AND 16);

CREATE TABLE IF NOT EXISTS public.message_hidden_for_users (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hidden_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id,user_id)
);
ALTER TABLE public.message_hidden_for_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.message_hidden_for_users FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.message_hidden_for_users TO authenticated;
GRANT ALL ON TABLE public.message_hidden_for_users TO service_role;
CREATE POLICY message_hidden_select_self_member
  ON public.message_hidden_for_users FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_hidden_for_users.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY message_hidden_insert_self_member
  ON public.message_hidden_for_users FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_hidden_for_users.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY message_hidden_delete_self_member
  ON public.message_hidden_for_users FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_hidden_for_users.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );

CREATE TABLE IF NOT EXISTS public.saved_messages (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id,user_id)
);
ALTER TABLE public.saved_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.saved_messages FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.saved_messages TO authenticated;
GRANT ALL ON TABLE public.saved_messages TO service_role;
CREATE POLICY saved_messages_select_self_member
  ON public.saved_messages FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = saved_messages.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY saved_messages_insert_self_member
  ON public.saved_messages FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = saved_messages.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY saved_messages_delete_self_member
  ON public.saved_messages FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = saved_messages.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );

CREATE TABLE IF NOT EXISTS public.message_pins (
  message_id uuid PRIMARY KEY REFERENCES public.messages(id) ON DELETE CASCADE,
  pinned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pinned_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);
ALTER TABLE public.message_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.message_pins FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.message_pins TO authenticated;
GRANT ALL ON TABLE public.message_pins TO service_role;
CREATE POLICY message_pins_select_members
  ON public.message_pins FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_pins.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY message_pins_insert_member_self
  ON public.message_pins FOR INSERT TO authenticated
  WITH CHECK (
    pinned_by = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_pins.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY message_pins_delete_members
  ON public.message_pins FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_pins.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );

CREATE INDEX IF NOT EXISTS message_hidden_user_time_idx
  ON public.message_hidden_for_users(user_id,hidden_at DESC);
CREATE INDEX IF NOT EXISTS saved_messages_user_time_idx
  ON public.saved_messages(user_id,saved_at DESC);
CREATE INDEX IF NOT EXISTS message_pins_expiry_idx
  ON public.message_pins(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS messages_deleted_at_idx
  ON public.messages(conversation_id,deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS conversation_preferences_user_archived_idx
  ON public.conversation_preferences(user_id,archived_at);
CREATE INDEX IF NOT EXISTS conversation_preferences_user_pinned_idx
  ON public.conversation_preferences(user_id,pinned_at DESC);
CREATE INDEX IF NOT EXISTS conversation_preferences_user_favorites_idx
  ON public.conversation_preferences(user_id,is_favorite) WHERE is_favorite;

CREATE OR REPLACE FUNCTION private.enforce_message_pin_limit_v100()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_conversation_id uuid;
  v_pin_count integer;
BEGIN
  SELECT m.conversation_id INTO v_conversation_id
  FROM public.messages m
  WHERE m.id = NEW.message_id;

  IF v_conversation_id IS NULL THEN
    RAISE EXCEPTION 'Pinned message is unavailable';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_conversation_id::text, 0)
  );

  SELECT count(*)::integer INTO v_pin_count
  FROM public.message_pins mp
  JOIN public.messages m ON m.id = mp.message_id
  WHERE m.conversation_id = v_conversation_id
    AND (mp.expires_at IS NULL OR mp.expires_at > pg_catalog.now())
    AND mp.message_id <> NEW.message_id;

  IF v_pin_count >= 4 THEN
    RAISE EXCEPTION 'A conversation can have at most four active pinned messages'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER message_pins_limit_v100
  BEFORE INSERT OR UPDATE OF message_id,expires_at
  ON public.message_pins
  FOR EACH ROW EXECUTE FUNCTION private.enforce_message_pin_limit_v100();
REVOKE ALL ON FUNCTION private.enforce_message_pin_limit_v100() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.enforce_message_pin_limit_v100() TO service_role;

CREATE OR REPLACE FUNCTION private.guard_message_mutations_v100()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_now timestamptz := pg_catalog.now();
BEGIN
  IF v_uid IS NULL OR OLD.sender_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Only the message sender may edit or withdraw this message'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
     OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.reply_to_id IS DISTINCT FROM OLD.reply_to_id
     OR NEW.audio_duration_seconds IS DISTINCT FROM OLD.audio_duration_seconds
     OR NEW.call_session_id IS DISTINCT FROM OLD.call_session_id THEN
    RAISE EXCEPTION 'Message identity and thread links are immutable'
      USING ERRCODE = '22023';
  END IF;

  IF OLD.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'A withdrawn message cannot be changed again'
      USING ERRCODE = '22023';
  END IF;

  IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
    IF NEW.deleted_at IS NULL OR NEW.deleted_by IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'Invalid message withdrawal'
        USING ERRCODE = '22023';
    END IF;
    IF OLD.created_at < v_now - interval '48 hours' THEN
      RAISE EXCEPTION 'The message withdrawal period has expired'
        USING ERRCODE = '22023';
    END IF;
    NEW.deleted_at := v_now;
    NEW.deleted_by := v_uid;
    NEW.body := 'تم حذف هذه الرسالة';
    NEW.attachment_path := NULL;
    NEW.attachment_type := NULL;
    NEW.edited_at := NULL;
    RETURN NEW;
  END IF;

  IF NEW.deleted_by IS DISTINCT FROM OLD.deleted_by
     OR NEW.attachment_path IS DISTINCT FROM OLD.attachment_path
     OR NEW.attachment_type IS DISTINCT FROM OLD.attachment_type
     OR NEW.edited_at IS DISTINCT FROM OLD.edited_at THEN
    RAISE EXCEPTION 'Only message text may be edited'
      USING ERRCODE = '22023';
  END IF;

  IF NEW.body IS DISTINCT FROM OLD.body THEN
    IF OLD.created_at < v_now - interval '15 minutes' THEN
      RAISE EXCEPTION 'The message edit period has expired'
        USING ERRCODE = '22023';
    END IF;
    IF pg_catalog.char_length(NEW.body) < 1 OR pg_catalog.char_length(NEW.body) > 5000 THEN
      RAISE EXCEPTION 'The edited message length is invalid'
        USING ERRCODE = '22023';
    END IF;
    NEW.edited_at := v_now;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER messages_guard_mutations_v100
  BEFORE UPDATE OF body,edited_at,deleted_at,deleted_by,attachment_path,attachment_type
  ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.guard_message_mutations_v100();
REVOKE ALL ON FUNCTION private.guard_message_mutations_v100() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.guard_message_mutations_v100() TO service_role;

DROP POLICY IF EXISTS messages_update_sender ON public.messages;
CREATE POLICY messages_update_sender
  ON public.messages FOR UPDATE TO authenticated
  USING (
    sender_id = (SELECT auth.uid())
    AND created_at >= now() - interval '48 hours'
    AND private.is_conversation_member(conversation_id)
  )
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND created_at >= now() - interval '48 hours'
    AND private.is_conversation_member(conversation_id)
  );

DROP POLICY IF EXISTS messages_delete_sender ON public.messages;
REVOKE DELETE ON TABLE public.messages FROM authenticated;
GRANT UPDATE (body,edited_at,deleted_at,deleted_by) ON TABLE public.messages TO authenticated;
