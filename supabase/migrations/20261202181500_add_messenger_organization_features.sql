-- Messenger v86 foundation: personal inbox organization and message bookmarks/pins.
-- Deliberately not applied to the live project in this development branch.

ALTER TABLE public.conversation_preferences
  ADD COLUMN IF NOT EXISTS is_favorite boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS muted_until timestamptz;

COMMENT ON COLUMN public.conversation_preferences.is_favorite IS
  'Per-user favorite marker for a conversation.';
COMMENT ON COLUMN public.conversation_preferences.is_pinned IS
  'Per-user inbox pin marker; pinned conversations sort before the rest.';
COMMENT ON COLUMN public.conversation_preferences.archived_at IS
  'Per-user archive timestamp. NULL means the conversation is in the main inbox.';
COMMENT ON COLUMN public.conversation_preferences.muted_until IS
  'Per-user mute expiry. NULL means not muted; notification delivery must honor this value.';

CREATE TABLE IF NOT EXISTS public.saved_messages (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);

ALTER TABLE public.saved_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.saved_messages FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.saved_messages TO authenticated;

DROP POLICY IF EXISTS saved_messages_select_self_member ON public.saved_messages;
CREATE POLICY saved_messages_select_self_member
ON public.saved_messages
FOR SELECT
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.messages AS m
    WHERE m.id = saved_messages.message_id
      AND private.is_conversation_member(m.conversation_id)
  )
);

DROP POLICY IF EXISTS saved_messages_insert_self_member ON public.saved_messages;
CREATE POLICY saved_messages_insert_self_member
ON public.saved_messages
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.messages AS m
    WHERE m.id = saved_messages.message_id
      AND private.is_conversation_member(m.conversation_id)
  )
);

DROP POLICY IF EXISTS saved_messages_delete_self_member ON public.saved_messages;
CREATE POLICY saved_messages_delete_self_member
ON public.saved_messages
FOR DELETE
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.messages AS m
    WHERE m.id = saved_messages.message_id
      AND private.is_conversation_member(m.conversation_id)
  )
);

CREATE INDEX IF NOT EXISTS saved_messages_user_created_idx
  ON public.saved_messages (user_id, created_at DESC);

COMMENT ON TABLE public.saved_messages IS
  'Per-user saved/bookmarked messages. A saved row never grants access to a message outside the current conversation membership.';

CREATE TABLE IF NOT EXISTS public.pinned_messages (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  pinned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pinned_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  PRIMARY KEY (conversation_id, message_id),
  CONSTRAINT pinned_messages_expiry_after_pin
    CHECK (expires_at IS NULL OR expires_at > pinned_at)
);

ALTER TABLE public.pinned_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pinned_messages FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.pinned_messages TO authenticated;

DROP POLICY IF EXISTS pinned_messages_select_members ON public.pinned_messages;
CREATE POLICY pinned_messages_select_members
ON public.pinned_messages
FOR SELECT
TO authenticated
USING (private.is_conversation_member(conversation_id));

DROP POLICY IF EXISTS pinned_messages_insert_members ON public.pinned_messages;
CREATE POLICY pinned_messages_insert_members
ON public.pinned_messages
FOR INSERT
TO authenticated
WITH CHECK (
  pinned_by = (SELECT auth.uid())
  AND private.is_conversation_member(conversation_id)
  AND EXISTS (
    SELECT 1
    FROM public.messages AS m
    WHERE m.id = pinned_messages.message_id
      AND m.conversation_id = pinned_messages.conversation_id
  )
);

DROP POLICY IF EXISTS pinned_messages_delete_members ON public.pinned_messages;
CREATE POLICY pinned_messages_delete_members
ON public.pinned_messages
FOR DELETE
TO authenticated
USING (private.is_conversation_member(conversation_id));

CREATE OR REPLACE FUNCTION private.enforce_conversation_pin_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  existing_pins integer;
BEGIN
  IF NOT private.is_conversation_member(NEW.conversation_id) THEN
    RAISE EXCEPTION 'Conversation membership is required to pin messages'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.messages AS m
    WHERE m.id = NEW.message_id
      AND m.conversation_id = NEW.conversation_id
  ) THEN
    RAISE EXCEPTION 'Pinned message must belong to the selected conversation'
      USING ERRCODE = '23514';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(NEW.conversation_id::text, 0)
  );

  DELETE FROM public.pinned_messages AS p
  WHERE p.conversation_id = NEW.conversation_id
    AND p.expires_at IS NOT NULL
    AND p.expires_at <= statement_timestamp();

  SELECT count(*)
    INTO existing_pins
  FROM public.pinned_messages AS p
  WHERE p.conversation_id = NEW.conversation_id
    AND (p.expires_at IS NULL OR p.expires_at > statement_timestamp());

  IF existing_pins >= 3 THEN
    RAISE EXCEPTION 'A conversation can have at most three active pinned messages'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pinned_messages_enforce_limit ON public.pinned_messages;
CREATE TRIGGER pinned_messages_enforce_limit
BEFORE INSERT ON public.pinned_messages
FOR EACH ROW
EXECUTE FUNCTION private.enforce_conversation_pin_limit();

CREATE INDEX IF NOT EXISTS pinned_messages_active_lookup_idx
  ON public.pinned_messages (conversation_id, pinned_at DESC)
  WHERE expires_at IS NULL;

COMMENT ON TABLE public.pinned_messages IS
  'Conversation-wide pinned messages. At most three active pins are enforced in the database.';
