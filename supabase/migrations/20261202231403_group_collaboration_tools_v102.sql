-- Group collaboration v102: moderation, polls, and shared events.
-- All member data is protected by membership-aware RLS.

CREATE OR REPLACE FUNCTION private.is_group_member(target_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM public.group_members gm
       WHERE gm.group_id = target_group_id
         AND gm.user_id = (SELECT auth.uid())
     );
$function$;

CREATE OR REPLACE FUNCTION private.is_group_owner(target_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM public.groups g
       WHERE g.id = target_group_id
         AND g.created_by = (SELECT auth.uid())
     );
$function$;

CREATE OR REPLACE FUNCTION private.is_group_admin(target_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.is_group_owner(target_group_id)
      OR EXISTS (
        SELECT 1 FROM public.group_members gm
        WHERE gm.group_id = target_group_id
          AND gm.user_id = (SELECT auth.uid())
          AND gm.role IN ('owner','moderator')
      );
$function$;

REVOKE ALL ON FUNCTION private.is_group_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_group_owner(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_group_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_group_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_group_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_group_admin(uuid) TO authenticated;

-- Owners and moderators can moderate members; moderators can only remove regular members.
DROP POLICY IF EXISTS group_members_read ON public.group_members;
CREATE POLICY group_members_read_v102
  ON public.group_members FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR private.is_group_member(group_id)
    OR private.is_group_owner(group_id)
  );

DROP POLICY IF EXISTS group_members_delete_owner_or_self ON public.group_members;
CREATE POLICY group_members_delete_owner_moderator_or_self_v102
  ON public.group_members FOR DELETE TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND role <> 'owner')
    OR (
      user_id <> (SELECT auth.uid())
      AND private.is_group_admin(group_id)
      AND (
        private.is_group_owner(group_id)
        OR role = 'member'
      )
    )
  );

DROP POLICY IF EXISTS group_members_update_owner_roles_v102 ON public.group_members;
CREATE POLICY group_members_update_owner_roles_v102
  ON public.group_members FOR UPDATE TO authenticated
  USING (
    private.is_group_owner(group_id)
    AND user_id <> (SELECT auth.uid())
    AND role <> 'owner'
  )
  WITH CHECK (
    private.is_group_owner(group_id)
    AND user_id <> (SELECT auth.uid())
    AND role IN ('member','moderator')
  );

CREATE OR REPLACE FUNCTION private.guard_group_member_update_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
    RAISE EXCEPTION 'Group membership identity is immutable'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role
     AND NOT private.is_group_owner(OLD.group_id) THEN
    RAISE EXCEPTION 'Only the group owner may change member roles'
      USING ERRCODE = '42501';
  END IF;
  IF OLD.role = 'owner' OR NEW.role = 'owner' THEN
    RAISE EXCEPTION 'Group ownership cannot be changed through member-role editing'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_members_guard_update_v102 ON public.group_members;
CREATE TRIGGER group_members_guard_update_v102
  BEFORE UPDATE ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_member_update_v102();
REVOKE ALL ON FUNCTION private.guard_group_member_update_v102() FROM PUBLIC, anon, authenticated, service_role;

-- Keep the chat roster aligned when an administrator removes a group member.
DROP POLICY IF EXISTS conversation_members_delete_group_admin_v102 ON public.conversation_members;
CREATE POLICY conversation_members_delete_group_admin_v102
  ON public.conversation_members FOR DELETE TO authenticated
  USING (
    user_id <> (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.conversations c
      JOIN public.group_members target_member
        ON target_member.group_id = c.group_id
       AND target_member.user_id = conversation_members.user_id
      WHERE c.id = conversation_members.conversation_id
        AND c.is_group = true
        AND c.group_id IS NOT NULL
        AND private.is_group_admin(c.group_id)
        AND (
          private.is_group_owner(c.group_id)
          OR target_member.role = 'member'
        )
    )
  );

-- The group owner may update the chat title, but cannot reassign the room.
DROP POLICY IF EXISTS conversations_update_group_owner_v102 ON public.conversations;
CREATE POLICY conversations_update_group_owner_v102
  ON public.conversations FOR UPDATE TO authenticated
  USING (group_id IS NOT NULL AND private.is_group_owner(group_id))
  WITH CHECK (group_id IS NOT NULL AND private.is_group_owner(group_id));

CREATE OR REPLACE FUNCTION private.guard_group_conversation_update_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.is_group IS DISTINCT FROM OLD.is_group
     OR NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Group conversation identity is immutable'
      USING ERRCODE = '42501';
  END IF;
  IF OLD.group_id IS NULL OR NOT private.is_group_owner(OLD.group_id) THEN
    RAISE EXCEPTION 'Only the group owner may rename this conversation'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_conversations_guard_update_v102 ON public.conversations;
CREATE TRIGGER group_conversations_guard_update_v102
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW
  WHEN (OLD.group_id IS NOT NULL)
  EXECUTE FUNCTION private.guard_group_conversation_update_v102();
REVOKE ALL ON FUNCTION private.guard_group_conversation_update_v102() FROM PUBLIC, anon, authenticated, service_role;

-- Groups that are private should still be visible to their existing members.
DROP POLICY IF EXISTS groups_read_public ON public.groups;
CREATE POLICY groups_read_public_v102
  ON public.groups FOR SELECT TO authenticated
  USING (
    visibility = 'public'
    OR created_by = (SELECT auth.uid())
    OR private.is_group_member(id)
  );

CREATE TABLE IF NOT EXISTS public.group_polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question text NOT NULL CHECK (char_length(question) BETWEEN 3 AND 180),
  is_closed boolean NOT NULL DEFAULT false,
  closes_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_polls_group_created_idx
  ON public.group_polls(group_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.group_poll_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.group_polls(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 100),
  sort_order smallint NOT NULL DEFAULT 0,
  CONSTRAINT group_poll_options_poll_id_id_unique UNIQUE (poll_id,id)
);
CREATE INDEX IF NOT EXISTS group_poll_options_poll_order_idx
  ON public.group_poll_options(poll_id,sort_order,id);

CREATE TABLE IF NOT EXISTS public.group_poll_votes (
  poll_id uuid NOT NULL REFERENCES public.group_polls(id) ON DELETE CASCADE,
  option_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id,user_id),
  CONSTRAINT group_poll_votes_option_belongs_to_poll_fk
    FOREIGN KEY (poll_id,option_id)
    REFERENCES public.group_poll_options(poll_id,id)
    ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS group_poll_votes_option_idx
  ON public.group_poll_votes(poll_id,option_id);

ALTER TABLE public.group_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_poll_votes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.group_polls FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.group_poll_options FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.group_poll_votes FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, UPDATE ON TABLE public.group_polls TO authenticated;
GRANT SELECT ON TABLE public.group_poll_options TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.group_poll_votes TO authenticated;
GRANT ALL ON TABLE public.group_polls TO service_role;
GRANT ALL ON TABLE public.group_poll_options TO service_role;
GRANT ALL ON TABLE public.group_poll_votes TO service_role;

CREATE POLICY group_polls_read_members_v102
  ON public.group_polls FOR SELECT TO authenticated
  USING (private.is_group_member(group_id));
CREATE POLICY group_polls_update_admin_v102
  ON public.group_polls FOR UPDATE TO authenticated
  USING (
    private.is_group_member(group_id)
    AND (created_by = (SELECT auth.uid()) OR private.is_group_admin(group_id))
  )
  WITH CHECK (
    private.is_group_member(group_id)
    AND (created_by = (SELECT auth.uid()) OR private.is_group_admin(group_id))
  );

CREATE POLICY group_poll_options_read_members_v102
  ON public.group_poll_options FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_options.poll_id
        AND private.is_group_member(p.group_id)
    )
  );

CREATE POLICY group_poll_votes_read_members_v102
  ON public.group_poll_votes FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
    )
  );
CREATE POLICY group_poll_votes_insert_own_open_v102
  ON public.group_poll_votes FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
        AND p.is_closed = false
        AND (p.closes_at IS NULL OR p.closes_at > now())
    )
  );
CREATE POLICY group_poll_votes_update_own_open_v102
  ON public.group_poll_votes FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
        AND p.is_closed = false
        AND (p.closes_at IS NULL OR p.closes_at > now())
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
        AND p.is_closed = false
        AND (p.closes_at IS NULL OR p.closes_at > now())
    )
  );

-- A SECURITY DEFINER RPC is used only for atomic poll+options creation.
-- It validates the authenticated caller and current group membership explicitly.
CREATE OR REPLACE FUNCTION public.rim_create_group_poll_v102(
  target_group_id uuid,
  poll_question text,
  poll_options text[],
  poll_closes_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_poll_id uuid := pg_catalog.gen_random_uuid();
  v_option text;
  v_order smallint := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT private.is_group_member(target_group_id) THEN
    RAISE EXCEPTION 'Only group members can create polls' USING ERRCODE = '42501';
  END IF;
  IF poll_question IS NULL OR pg_catalog.char_length(pg_catalog.btrim(poll_question)) NOT BETWEEN 3 AND 180 THEN
    RAISE EXCEPTION 'Poll question must contain 3 to 180 characters' USING ERRCODE = '22023';
  END IF;
  IF poll_options IS NULL OR COALESCE(pg_catalog.array_length(poll_options,1),0) NOT BETWEEN 2 AND 6 THEN
    RAISE EXCEPTION 'A poll must contain between 2 and 6 options' USING ERRCODE = '22023';
  END IF;
  IF poll_closes_at IS NOT NULL AND poll_closes_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'Poll close time must be in the future' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM (
      SELECT pg_catalog.lower(pg_catalog.btrim(value)) AS normalized
      FROM pg_catalog.unnest(poll_options) AS options(value)
      GROUP BY 1 HAVING pg_catalog.count(*) > 1
    ) duplicates
  ) THEN
    RAISE EXCEPTION 'Poll options must be unique' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.unnest(poll_options) AS options(value)
    WHERE pg_catalog.char_length(pg_catalog.btrim(value)) NOT BETWEEN 1 AND 100
  ) THEN
    RAISE EXCEPTION 'Each poll option must contain 1 to 100 characters' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.group_polls(id,group_id,created_by,question,closes_at)
  VALUES (v_poll_id,target_group_id,v_uid,pg_catalog.btrim(poll_question),poll_closes_at);
  FOR v_option IN
    SELECT pg_catalog.btrim(value)
    FROM pg_catalog.unnest(poll_options) AS options(value)
  LOOP
    INSERT INTO public.group_poll_options(poll_id,label,sort_order)
    VALUES (v_poll_id,v_option,v_order);
    v_order := v_order + 1;
  END LOOP;
  RETURN v_poll_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_create_group_poll_v102(uuid,text,text[],timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_create_group_poll_v102(uuid,text,text[],timestamptz) TO authenticated;

-- Only each member's own vote row is visible; group totals are returned without voter identities.
DROP POLICY IF EXISTS group_poll_votes_read_members_v102 ON public.group_poll_votes;
CREATE POLICY group_poll_votes_read_own_v102
  ON public.group_poll_votes FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
    )
  );

CREATE OR REPLACE FUNCTION public.rim_group_poll_results_v102(target_group_id uuid)
RETURNS TABLE(poll_id uuid,option_id uuid,vote_count bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT private.is_group_member(target_group_id) THEN
    RAISE EXCEPTION 'Only group members can view poll results' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT v.poll_id,v.option_id,pg_catalog.count(*) AS vote_count
    FROM public.group_poll_votes v
    JOIN public.group_polls p ON p.id = v.poll_id
    WHERE p.group_id = target_group_id
    GROUP BY v.poll_id,v.option_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_group_poll_results_v102(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_group_poll_results_v102(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.guard_group_poll_update_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.closes_at IS DISTINCT FROM OLD.closes_at THEN
    RAISE EXCEPTION 'Poll identity and voting deadline are immutable'
      USING ERRCODE = '42501';
  END IF;
  IF OLD.is_closed AND NOT NEW.is_closed THEN
    RAISE EXCEPTION 'A closed poll cannot be reopened'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.question IS DISTINCT FROM OLD.question THEN
    IF OLD.created_by IS DISTINCT FROM (SELECT auth.uid())
       OR OLD.created_at < pg_catalog.now() - interval '15 minutes'
       OR OLD.is_closed THEN
      RAISE EXCEPTION 'Only the poll author may edit an open poll within 15 minutes'
        USING ERRCODE = '42501';
    END IF;
    IF pg_catalog.char_length(NEW.question) NOT BETWEEN 3 AND 180 THEN
      RAISE EXCEPTION 'Poll question length is invalid'
        USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_polls_guard_update_v102 ON public.group_polls;
CREATE TRIGGER group_polls_guard_update_v102
  BEFORE UPDATE ON public.group_polls
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_poll_update_v102();
REVOKE ALL ON FUNCTION private.guard_group_poll_update_v102() FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.group_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 800),
  location text NOT NULL DEFAULT '' CHECK (char_length(location) <= 180),
  starts_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_events_group_start_idx
  ON public.group_events(group_id,starts_at ASC);
ALTER TABLE public.group_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.group_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.group_events TO authenticated;
GRANT ALL ON TABLE public.group_events TO service_role;

CREATE POLICY group_events_read_members_v102
  ON public.group_events FOR SELECT TO authenticated
  USING (private.is_group_member(group_id));
CREATE POLICY group_events_insert_members_v102
  ON public.group_events FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND private.is_group_member(group_id)
  );
CREATE POLICY group_events_update_creator_admin_v102
  ON public.group_events FOR UPDATE TO authenticated
  USING (
    private.is_group_member(group_id)
    AND (created_by = (SELECT auth.uid()) OR private.is_group_admin(group_id))
  )
  WITH CHECK (
    private.is_group_member(group_id)
    AND (created_by = (SELECT auth.uid()) OR private.is_group_admin(group_id))
  );

CREATE OR REPLACE FUNCTION private.guard_group_event_update_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Group event identity is immutable'
      USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_events_guard_update_v102 ON public.group_events;
CREATE TRIGGER group_events_guard_update_v102
  BEFORE UPDATE ON public.group_events
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_event_update_v102();
REVOKE ALL ON FUNCTION private.guard_group_event_update_v102() FROM PUBLIC, anon, authenticated, service_role;

-- Realtime keeps polls, votes, and event changes in sync across open group chats.
DO $publication$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'group_polls') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.group_polls;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'group_poll_votes') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.group_poll_votes;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'group_events') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.group_events;
    END IF;
  END IF;
END;
$publication$;


-- Atomic member removal keeps the social roster and the group chat roster consistent.
CREATE OR REPLACE FUNCTION public.rim_remove_group_member_v102(
  target_group_id uuid,
  target_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_target_role text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF target_user_id IS NULL OR target_user_id = v_actor THEN
    RAISE EXCEPTION 'Choose another group member to remove' USING ERRCODE = '22023';
  END IF;
  IF NOT private.is_group_admin(target_group_id) THEN
    RAISE EXCEPTION 'Only group administrators can remove members' USING ERRCODE = '42501';
  END IF;

  SELECT gm.role INTO v_target_role
  FROM public.group_members gm
  WHERE gm.group_id = target_group_id
    AND gm.user_id = target_user_id
  FOR UPDATE;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Group member was not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_target_role = 'owner' THEN
    RAISE EXCEPTION 'The group owner cannot be removed' USING ERRCODE = '42501';
  END IF;
  IF NOT private.is_group_owner(target_group_id) AND v_target_role <> 'member' THEN
    RAISE EXCEPTION 'Moderators may remove regular members only' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.conversation_members cm
  USING public.conversations c
  WHERE c.group_id = target_group_id
    AND c.is_group = true
    AND cm.conversation_id = c.id
    AND cm.user_id = target_user_id;

  DELETE FROM public.group_members gm
  WHERE gm.group_id = target_group_id
    AND gm.user_id = target_user_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_remove_group_member_v102(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_remove_group_member_v102(uuid,uuid) TO authenticated;

-- Update group metadata and the associated chat title in one transaction.
CREATE OR REPLACE FUNCTION public.rim_update_group_details_v102(
  target_group_id uuid,
  group_name text,
  group_description text,
  group_city text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
  DECLARE v_uid uuid := (SELECT auth.uid());
BEGIN
  IF v_uid IS NULL OR NOT private.is_group_owner(target_group_id) THEN
    RAISE EXCEPTION 'Only the group owner can edit group details' USING ERRCODE = '42501';
  END IF;
  IF group_name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(group_name)) NOT BETWEEN 2 AND 70 THEN
    RAISE EXCEPTION 'Group name must contain 2 to 70 characters' USING ERRCODE = '22023';
  END IF;
  IF group_description IS NOT NULL AND pg_catalog.char_length(group_description) > 500 THEN
    RAISE EXCEPTION 'Group description cannot exceed 500 characters' USING ERRCODE = '22023';
  END IF;
  IF group_city IS NOT NULL AND pg_catalog.char_length(group_city) > 100 THEN
    RAISE EXCEPTION 'Group city cannot exceed 100 characters' USING ERRCODE = '22023';
  END IF;

  UPDATE public.groups
  SET name = pg_catalog.btrim(group_name),
      description = COALESCE(group_description,''),
      city = NULLIF(pg_catalog.btrim(COALESCE(group_city,'')),''),
      edited_at = pg_catalog.now()
  WHERE id = target_group_id
    AND created_by = v_uid;

  UPDATE public.conversations
  SET title = pg_catalog.btrim(group_name)
  WHERE group_id = target_group_id
    AND is_group = true;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_update_group_details_v102(uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_update_group_details_v102(uuid,text,text,text) TO authenticated;


CREATE TABLE IF NOT EXISTS public.group_event_responses (
  event_id uuid NOT NULL REFERENCES public.group_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  response text NOT NULL CHECK (response IN ('going','maybe','not_going')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id,user_id)
);
CREATE INDEX IF NOT EXISTS group_event_responses_event_idx
  ON public.group_event_responses(event_id,response);
ALTER TABLE public.group_event_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.group_event_responses FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.group_event_responses TO authenticated;
GRANT ALL ON TABLE public.group_event_responses TO service_role;

CREATE POLICY group_event_responses_read_own_v102
  ON public.group_event_responses FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_events e
      WHERE e.id = group_event_responses.event_id
        AND private.is_group_member(e.group_id)
    )
  );
CREATE POLICY group_event_responses_insert_own_v102
  ON public.group_event_responses FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_events e
      WHERE e.id = group_event_responses.event_id
        AND private.is_group_member(e.group_id)
        AND e.status = 'scheduled'
    )
  );
CREATE POLICY group_event_responses_update_own_v102
  ON public.group_event_responses FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_events e
      WHERE e.id = group_event_responses.event_id
        AND private.is_group_member(e.group_id)
        AND e.status = 'scheduled'
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_events e
      WHERE e.id = group_event_responses.event_id
        AND private.is_group_member(e.group_id)
        AND e.status = 'scheduled'
    )
  );

CREATE OR REPLACE FUNCTION public.rim_group_event_response_counts_v102(target_group_id uuid)
RETURNS TABLE(event_id uuid,response text,response_count bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT private.is_group_member(target_group_id) THEN
    RAISE EXCEPTION 'Only group members can view event responses' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT r.event_id,r.response,pg_catalog.count(*) AS response_count
    FROM public.group_event_responses r
    JOIN public.group_events e ON e.id = r.event_id
    WHERE e.group_id = target_group_id
    GROUP BY r.event_id,r.response;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_group_event_response_counts_v102(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_group_event_response_counts_v102(uuid) TO authenticated;

DO $publication_responses$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'group_event_responses'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.group_event_responses;
  END IF;
END;
$publication_responses$;
