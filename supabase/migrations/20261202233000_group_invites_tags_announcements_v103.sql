-- Group advanced tools v103: invite links, join approvals, member tags, announcements and @all.

ALTER TABLE public.groups
  ADD COLUMN IF NOT EXISTS join_approval_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS announcement_only boolean NOT NULL DEFAULT false;

ALTER TABLE public.conversation_preferences
  ADD COLUMN IF NOT EXISTS mute_group_mentions boolean NOT NULL DEFAULT false;

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS mention_all boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.group_member_tags (
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tag text NOT NULL CHECK (
    char_length(pg_catalog.btrim(tag)) BETWEEN 2 AND 48
  ),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id,user_id)
);
CREATE INDEX IF NOT EXISTS group_member_tags_group_updated_idx
  ON public.group_member_tags(group_id,updated_at DESC);
ALTER TABLE public.group_member_tags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.group_member_tags FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.group_member_tags TO authenticated;
GRANT ALL ON TABLE public.group_member_tags TO service_role;

CREATE POLICY group_member_tags_read_members_v103
  ON public.group_member_tags FOR SELECT TO authenticated
  USING (private.is_group_member(group_id));
CREATE POLICY group_member_tags_insert_self_v103
  ON public.group_member_tags FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND private.is_group_member(group_id)
  );
CREATE POLICY group_member_tags_update_self_v103
  ON public.group_member_tags FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND private.is_group_member(group_id)
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND private.is_group_member(group_id)
  );
CREATE POLICY group_member_tags_delete_self_v103
  ON public.group_member_tags FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND private.is_group_member(group_id)
  );

CREATE TABLE IF NOT EXISTS public.group_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz,
  max_uses integer NOT NULL DEFAULT 50 CHECK (max_uses BETWEEN 1 AND 500),
  uses_count integer NOT NULL DEFAULT 0 CHECK (uses_count BETWEEN 0 AND max_uses),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_invites_group_created_idx
  ON public.group_invites(group_id,created_at DESC);
ALTER TABLE public.group_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.group_invites FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.group_invites TO authenticated;
GRANT UPDATE (revoked_at) ON TABLE public.group_invites TO authenticated;
GRANT ALL ON TABLE public.group_invites TO service_role;

CREATE POLICY group_invites_read_admin_v103
  ON public.group_invites FOR SELECT TO authenticated
  USING (private.is_group_admin(group_id));
CREATE POLICY group_invites_insert_admin_v103
  ON public.group_invites FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND private.is_group_admin(group_id)
    AND (expires_at IS NULL OR expires_at > now())
  );
CREATE POLICY group_invites_revoke_admin_v103
  ON public.group_invites FOR UPDATE TO authenticated
  USING (private.is_group_admin(group_id))
  WITH CHECK (private.is_group_admin(group_id));

CREATE OR REPLACE FUNCTION private.guard_group_invite_update_v103()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.token_hash IS DISTINCT FROM OLD.token_hash
     OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
     OR NEW.max_uses IS DISTINCT FROM OLD.max_uses
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Invite identity and usage counters are immutable'
      USING ERRCODE = '42501';
  END IF;
  IF OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS NULL THEN
    RAISE EXCEPTION 'A revoked invite cannot be restored'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.uses_count < OLD.uses_count OR NEW.uses_count > NEW.max_uses THEN
    RAISE EXCEPTION 'Invite usage count cannot be reduced or exceed its limit'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.revoked_at IS DISTINCT FROM OLD.revoked_at
     AND NOT private.is_group_admin(OLD.group_id) THEN
    RAISE EXCEPTION 'Only group administrators may revoke invites'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_invites_guard_update_v103 ON public.group_invites;
CREATE TRIGGER group_invites_guard_update_v103
  BEFORE UPDATE ON public.group_invites
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_invite_update_v103();
REVOKE ALL ON FUNCTION private.guard_group_invite_update_v103() FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.group_join_requests (
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invite_id uuid REFERENCES public.group_invites(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','cancelled')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  PRIMARY KEY (group_id,user_id)
);
CREATE INDEX IF NOT EXISTS group_join_requests_pending_idx
  ON public.group_join_requests(group_id,requested_at ASC)
  WHERE status='pending';
ALTER TABLE public.group_join_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.group_join_requests FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.group_join_requests TO authenticated;
GRANT ALL ON TABLE public.group_join_requests TO service_role;

CREATE POLICY group_join_requests_read_own_or_admin_v103
  ON public.group_join_requests FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR private.is_group_admin(group_id)
  );
CREATE POLICY group_join_requests_insert_public_pending_v103
  ON public.group_join_requests FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND status = 'pending'
    AND invite_id IS NULL
    AND NOT private.is_group_member(group_id)
    AND EXISTS (
      SELECT 1 FROM public.groups g
      WHERE g.id = group_join_requests.group_id
        AND g.visibility = 'public'
        AND g.join_approval_required = true
    )
  );
CREATE POLICY group_join_requests_cancel_own_v103
  ON public.group_join_requests FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND status = 'pending'
  );

CREATE OR REPLACE FUNCTION public.rim_request_group_join_v103(target_group_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_inserted integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF private.is_group_member(target_group_id) THEN
    RETURN 'member';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id=target_group_id
      AND g.visibility='public'
      AND g.join_approval_required=true
  ) THEN
    RAISE EXCEPTION 'This group does not accept public join requests' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.group_join_requests(group_id,user_id,status,invite_id)
  VALUES (target_group_id,v_uid,'pending',NULL)
  ON CONFLICT (group_id,user_id) DO UPDATE
    SET status='pending',
        invite_id=NULL,
        requested_at=pg_catalog.now(),
        reviewed_at=NULL,
        reviewed_by=NULL
    WHERE public.group_join_requests.status IN ('rejected','cancelled');
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN 'pending';
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_request_group_join_v103(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_request_group_join_v103(uuid) TO authenticated;

-- Preview returns only non-sensitive group information for a valid, non-expired invite.
CREATE OR REPLACE FUNCTION public.rim_preview_group_invite_v103(invite_token text)
RETURNS TABLE(
  group_id uuid,
  group_name text,
  group_description text,
  group_city text,
  group_category text,
  group_visibility text,
  join_approval_required boolean,
  member_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_hash text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Sign in to preview this invite' USING ERRCODE = '42501';
  END IF;
  IF invite_token IS NULL OR invite_token !~ '^[a-fA-F0-9]{64}$' THEN
    RETURN;
  END IF;
  v_hash := pg_catalog.encode(extensions.digest(pg_catalog.convert_to(pg_catalog.lower(invite_token),'UTF8'),'sha256'),'hex');
  RETURN QUERY
    SELECT g.id,g.name,g.description,g.city,g.category,g.visibility,g.join_approval_required,
      (SELECT pg_catalog.count(*) FROM public.group_members gm WHERE gm.group_id=g.id)
    FROM public.group_invites i
    JOIN public.groups g ON g.id=i.group_id
    WHERE i.token_hash=v_hash
      AND i.revoked_at IS NULL
      AND (i.expires_at IS NULL OR i.expires_at>pg_catalog.now())
      AND i.uses_count<i.max_uses;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_preview_group_invite_v103(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_preview_group_invite_v103(text) TO authenticated;

-- Redeem is atomic: it reserves an invite use and either joins or creates a pending request.
CREATE OR REPLACE FUNCTION public.rim_redeem_group_invite_v103(invite_token text)
RETURNS TABLE(outcome text, redeemed_group_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_hash text;
  v_invite public.group_invites%ROWTYPE;
  v_group public.groups%ROWTYPE;
  v_rows integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF invite_token IS NULL OR invite_token !~ '^[a-fA-F0-9]{64}$' THEN
    RAISE EXCEPTION 'Invite link is invalid' USING ERRCODE = '22023';
  END IF;
  v_hash := pg_catalog.encode(extensions.digest(pg_catalog.convert_to(pg_catalog.lower(invite_token),'UTF8'),'sha256'),'hex');

  SELECT i.* INTO v_invite
  FROM public.group_invites i
  WHERE i.token_hash=v_hash
  FOR UPDATE;
  IF v_invite.id IS NULL
     OR v_invite.revoked_at IS NOT NULL
     OR (v_invite.expires_at IS NOT NULL AND v_invite.expires_at<=pg_catalog.now())
     OR v_invite.uses_count>=v_invite.max_uses THEN
    RAISE EXCEPTION 'Invite link is expired, revoked, or full' USING ERRCODE = '22023';
  END IF;

  SELECT g.* INTO v_group
  FROM public.groups g
  WHERE g.id=v_invite.group_id;
  IF v_group.id IS NULL THEN
    RAISE EXCEPTION 'Group was not found' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.group_members gm
    WHERE gm.group_id=v_group.id AND gm.user_id=v_uid
  ) THEN
    RETURN QUERY SELECT 'member'::text,v_group.id;
    RETURN;
  END IF;

  IF v_group.join_approval_required THEN
    INSERT INTO public.group_join_requests(group_id,user_id,invite_id,status)
    VALUES (v_group.id,v_uid,v_invite.id,'pending')
    ON CONFLICT (group_id,user_id) DO UPDATE
      SET invite_id=EXCLUDED.invite_id,
          status='pending',
          requested_at=pg_catalog.now(),
          reviewed_at=NULL,
          reviewed_by=NULL
      WHERE public.group_join_requests.status IN ('rejected','cancelled','approved');
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows=0 THEN
      RETURN QUERY SELECT 'pending'::text,v_group.id;
      RETURN;
    END IF;
    UPDATE public.group_invites
    SET uses_count=uses_count+1
    WHERE id=v_invite.id;
    RETURN QUERY SELECT 'pending'::text,v_group.id;
    RETURN;
  END IF;

  UPDATE public.group_invites
  SET uses_count=uses_count+1
  WHERE id=v_invite.id;

  INSERT INTO public.group_members(group_id,user_id,role)
  VALUES (v_group.id,v_uid,'member')
  ON CONFLICT (group_id,user_id) DO NOTHING;

  INSERT INTO public.conversation_members(conversation_id,user_id)
  SELECT c.id,v_uid
  FROM public.conversations c
  WHERE c.group_id=v_group.id AND c.is_group=true
  ON CONFLICT (conversation_id,user_id) DO NOTHING;

  RETURN QUERY SELECT 'joined'::text,v_group.id;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_redeem_group_invite_v103(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_redeem_group_invite_v103(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.rim_review_group_join_request_v103(
  target_group_id uuid,
  target_user_id uuid,
  decision text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_status text;
BEGIN
  IF v_uid IS NULL OR NOT private.is_group_admin(target_group_id) THEN
    RAISE EXCEPTION 'Only group administrators may review join requests' USING ERRCODE = '42501';
  END IF;
  IF decision NOT IN ('approve','reject') THEN
    RAISE EXCEPTION 'Decision must be approve or reject' USING ERRCODE = '22023';
  END IF;

  SELECT r.status INTO v_status
  FROM public.group_join_requests r
  WHERE r.group_id=target_group_id AND r.user_id=target_user_id
  FOR UPDATE;
  IF v_status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Pending join request was not found' USING ERRCODE = 'P0002';
  END IF;

  IF decision='approve' THEN
    INSERT INTO public.group_members(group_id,user_id,role)
    VALUES (target_group_id,target_user_id,'member')
    ON CONFLICT (group_id,user_id) DO NOTHING;

    INSERT INTO public.conversation_members(conversation_id,user_id)
    SELECT c.id,target_user_id
    FROM public.conversations c
    WHERE c.group_id=target_group_id AND c.is_group=true
    ON CONFLICT (conversation_id,user_id) DO NOTHING;

    UPDATE public.group_join_requests
    SET status='approved',reviewed_at=pg_catalog.now(),reviewed_by=v_uid
    WHERE group_id=target_group_id AND user_id=target_user_id;
    RETURN 'approved';
  END IF;

  UPDATE public.group_join_requests
  SET status='rejected',reviewed_at=pg_catalog.now(),reviewed_by=v_uid
  WHERE group_id=target_group_id AND user_id=target_user_id;
  RETURN 'rejected';
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_review_group_join_request_v103(uuid,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_review_group_join_request_v103(uuid,uuid,text) TO authenticated;

-- @all is stored server-side and rate-limited; large groups reserve it for admins.
CREATE OR REPLACE FUNCTION private.guard_group_message_insert_v103()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_group_id uuid;
  v_is_group boolean;
  v_announcement_only boolean;
  v_member_count integer;
  v_has_mention boolean;
  v_uid uuid := (SELECT auth.uid());
BEGIN
  NEW.mention_all := false;

  SELECT c.group_id,c.is_group,COALESCE(g.announcement_only,false)
  INTO v_group_id,v_is_group,v_announcement_only
  FROM public.conversations c
  LEFT JOIN public.groups g ON g.id=c.group_id
  WHERE c.id=NEW.conversation_id;

  IF v_is_group AND v_group_id IS NOT NULL THEN
    IF v_announcement_only AND NOT private.is_group_admin(v_group_id) THEN
      RAISE EXCEPTION 'Only group administrators may post in announcement-only mode'
        USING ERRCODE = '42501';
    END IF;

    v_has_mention := NEW.body ~* '(^|[[:space:]])@all($|[[:space:][:punct:]])';
    IF v_has_mention THEN
      SELECT pg_catalog.count(*)::integer INTO v_member_count
      FROM public.group_members gm
      WHERE gm.group_id=v_group_id;
      IF v_member_count>32 AND NOT private.is_group_admin(v_group_id) THEN
        RAISE EXCEPTION '@all is reserved for group administrators in groups with more than 32 members'
          USING ERRCODE = '42501';
      END IF;
      IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required for @all' USING ERRCODE = '42501';
      END IF;
      IF EXISTS (
        SELECT 1 FROM public.messages m
        WHERE m.conversation_id=NEW.conversation_id
          AND m.sender_id=v_uid
          AND m.mention_all=true
          AND m.created_at>pg_catalog.now()-interval '10 minutes'
      ) THEN
        RAISE EXCEPTION 'Please wait before sending another @all notification'
          USING ERRCODE = '42501';
      END IF;
      NEW.mention_all := true;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS messages_group_guard_v103 ON public.messages;
CREATE TRIGGER messages_group_guard_v103
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_message_insert_v103();
REVOKE ALL ON FUNCTION private.guard_group_message_insert_v103() FROM PUBLIC, anon, authenticated, service_role;

-- Use @all notifications even when a member muted the group, unless they muted @all itself.
CREATE OR REPLACE FUNCTION private.notify_rim_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_recipient uuid;
  v_actor uuid;
  v_kind text;
  v_entity uuid;
  v_member record;
  v_enabled boolean;
  v_muted_mentions boolean;
BEGIN
  IF tg_table_name = 'post_likes' THEN
    IF NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN RETURN NEW; END IF;
    SELECT p.author_id INTO v_recipient FROM public.posts p WHERE p.id = NEW.post_id;
    v_actor := NEW.user_id; v_kind := 'like'; v_entity := NEW.post_id;
    v_enabled := true;
    SELECT COALESCE(ap.notify_likes,true) INTO v_enabled
    FROM public.account_preferences ap WHERE ap.user_id=v_recipient;

  ELSIF tg_table_name = 'comments' THEN
    IF NEW.author_id IS DISTINCT FROM (SELECT auth.uid()) THEN RETURN NEW; END IF;
    SELECT p.author_id INTO v_recipient FROM public.posts p WHERE p.id = NEW.post_id;
    v_actor := NEW.author_id; v_kind := 'comment'; v_entity := NEW.post_id;
    v_enabled := true;
    SELECT COALESCE(ap.notify_comments,true) INTO v_enabled
    FROM public.account_preferences ap WHERE ap.user_id=v_recipient;

  ELSIF tg_table_name = 'friend_requests' THEN
    IF tg_op = 'INSERT' THEN
      IF NEW.sender_id IS DISTINCT FROM (SELECT auth.uid()) OR NEW.status <> 'pending' THEN RETURN NEW; END IF;
      v_recipient := NEW.recipient_id; v_actor := NEW.sender_id; v_kind := 'friend_request'; v_entity := NEW.id;
    ELSIF tg_op = 'UPDATE' THEN
      IF NEW.status <> 'accepted' OR OLD.status = 'accepted'
         OR NEW.recipient_id IS DISTINCT FROM (SELECT auth.uid()) THEN RETURN NEW; END IF;
      v_recipient := NEW.sender_id; v_actor := NEW.recipient_id; v_kind := 'friend_accepted'; v_entity := NEW.id;
    END IF;
    v_enabled := true;
    SELECT COALESCE(ap.notify_friend_requests,true) INTO v_enabled
    FROM public.account_preferences ap WHERE ap.user_id=v_recipient;

  ELSIF tg_table_name = 'messages' THEN
    IF NEW.sender_id IS DISTINCT FROM (SELECT auth.uid()) THEN RETURN NEW; END IF;
    FOR v_member IN
      SELECT cm.user_id
      FROM public.conversation_members cm
      WHERE cm.conversation_id = NEW.conversation_id
        AND cm.user_id <> NEW.sender_id
    LOOP
      v_enabled := true;
      SELECT COALESCE(ap.notify_messages,true) INTO v_enabled
      FROM public.account_preferences ap WHERE ap.user_id=v_member.user_id;

      IF NEW.mention_all THEN
        v_muted_mentions := false;
        SELECT COALESCE(cp.mute_group_mentions,false) INTO v_muted_mentions
        FROM public.conversation_preferences cp
        WHERE cp.conversation_id=NEW.conversation_id
          AND cp.user_id=v_member.user_id;
        IF COALESCE(v_muted_mentions,false) THEN
          v_enabled := false;
        END IF;
      ELSE
        IF EXISTS (
          SELECT 1 FROM public.conversation_preferences cp
          WHERE cp.conversation_id=NEW.conversation_id
            AND cp.user_id=v_member.user_id
            AND cp.muted_until>pg_catalog.now()
        ) THEN
          v_enabled := false;
        END IF;
      END IF;

      IF COALESCE(v_enabled,true) THEN
        INSERT INTO public.notifications(recipient_id,actor_id,kind,entity_id)
        VALUES (v_member.user_id,NEW.sender_id,'message',NEW.conversation_id);
      END IF;
    END LOOP;
    RETURN NEW;
  END IF;

  IF v_recipient IS NOT NULL AND v_actor IS NOT NULL
     AND v_recipient <> v_actor AND COALESCE(v_enabled,true) THEN
    INSERT INTO public.notifications(recipient_id,actor_id,kind,entity_id)
    VALUES (v_recipient,v_actor,v_kind,v_entity);
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.notify_rim_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.notify_rim_activity() TO service_role;


-- Notify group owners/moderators when a join request arrives, and notify applicants after review.
CREATE OR REPLACE FUNCTION private.notify_group_join_request_v103()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_admin record;
BEGIN
  IF TG_OP='INSERT' AND NEW.status='pending' THEN
    FOR v_admin IN
      SELECT gm.user_id
      FROM public.group_members gm
      WHERE gm.group_id=NEW.group_id AND gm.role IN ('owner','moderator')
      UNION
      SELECT g.created_by
      FROM public.groups g
      WHERE g.id=NEW.group_id
    LOOP
      IF v_admin.user_id IS DISTINCT FROM NEW.user_id THEN
        INSERT INTO public.notifications(recipient_id,actor_id,kind,entity_id)
        VALUES (v_admin.user_id,NEW.user_id,'group_invite',NEW.group_id);
      END IF;
    END LOOP;
  ELSIF TG_OP='UPDATE'
     AND OLD.status='pending'
     AND NEW.status IN ('approved','rejected')
     AND NEW.reviewed_by IS NOT NULL THEN
    INSERT INTO public.notifications(recipient_id,actor_id,kind,entity_id)
    VALUES (NEW.user_id,NEW.reviewed_by,'group_invite',NEW.group_id);
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.notify_group_join_request_v103() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.notify_group_join_request_v103() TO service_role;
DROP TRIGGER IF EXISTS group_join_requests_notify_v103 ON public.group_join_requests;
CREATE TRIGGER group_join_requests_notify_v103
  AFTER INSERT OR UPDATE OF status ON public.group_join_requests
  FOR EACH ROW EXECUTE FUNCTION private.notify_group_join_request_v103();

-- Realtime updates keep a moderator's pending-request list fresh.
DO $publication_v103$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname='supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_publication_tables
      WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='group_join_requests'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.group_join_requests;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_publication_tables
      WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='group_member_tags'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.group_member_tags;
    END IF;
  END IF;
END;
$publication_v103$;
