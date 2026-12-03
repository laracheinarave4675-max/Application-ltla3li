-- Additive group collaboration layer on top of the existing v102 poll and event schema.
-- Existing poll/event tables and RPCs are intentionally reused.
BEGIN;
CREATE TABLE IF NOT EXISTS public.group_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message text NOT NULL DEFAULT '' CHECK (char_length(message)<=300),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined','cancelled')),
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS group_join_requests_one_pending_v102
  ON public.group_join_requests(group_id,user_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS group_join_requests_review_v102
  ON public.group_join_requests(group_id,status,created_at DESC);

CREATE TABLE IF NOT EXISTS public.group_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  inviter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invited_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(), responded_at timestamptz,
  CHECK (inviter_id<>invited_user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS group_invites_one_pending_v102
  ON public.group_invites(group_id,invited_user_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS group_invites_inbox_v102
  ON public.group_invites(invited_user_id,status,created_at DESC);

CREATE TABLE IF NOT EXISTS public.group_member_tags (
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tag text NOT NULL CHECK (char_length(tag) BETWEEN 1 AND 40),
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(group_id,user_id)
);

CREATE TABLE IF NOT EXISTS public.group_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 1600),
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), edited_at timestamptz
);
CREATE INDEX IF NOT EXISTS group_announcements_feed_v102
  ON public.group_announcements(group_id,is_pinned DESC,created_at DESC);

CREATE TABLE IF NOT EXISTS public.group_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL UNIQUE REFERENCES public.conversations(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description)<=300),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(group_id,title)
);
CREATE INDEX IF NOT EXISTS group_topics_feed_v102 ON public.group_topics(group_id,created_at);

ALTER TABLE public.conversation_preferences
  ADD COLUMN IF NOT EXISTS mute_group_mentions boolean NOT NULL DEFAULT false;
ALTER TABLE public.group_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_member_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_topics ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.group_join_requests,public.group_invites,
  public.group_member_tags,public.group_announcements,public.group_topics
  FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON TABLE public.group_join_requests TO authenticated;
GRANT SELECT,INSERT ON TABLE public.group_invites TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.group_member_tags TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.group_announcements TO authenticated;
GRANT SELECT ON TABLE public.group_topics TO authenticated;

DROP POLICY IF EXISTS group_join_requests_read_v102 ON public.group_join_requests;
CREATE POLICY group_join_requests_read_v102 ON public.group_join_requests
  FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()) OR private.is_group_admin(group_id));
DROP POLICY IF EXISTS group_join_requests_insert_v102 ON public.group_join_requests;
CREATE POLICY group_join_requests_insert_v102 ON public.group_join_requests
  FOR INSERT TO authenticated WITH CHECK (
    user_id=(SELECT auth.uid()) AND status='pending'
    AND NOT private.is_group_member(group_id)
    AND EXISTS (SELECT 1 FROM public.groups g WHERE g.id=group_id AND g.visibility='private')
  );
DROP POLICY IF EXISTS group_join_requests_cancel_v102 ON public.group_join_requests;
CREATE POLICY group_join_requests_cancel_v102 ON public.group_join_requests
  FOR DELETE TO authenticated USING (user_id=(SELECT auth.uid()) AND status='pending');

DROP POLICY IF EXISTS group_invites_read_v102 ON public.group_invites;
CREATE POLICY group_invites_read_v102 ON public.group_invites
  FOR SELECT TO authenticated
  USING (inviter_id=(SELECT auth.uid()) OR invited_user_id=(SELECT auth.uid()) OR private.is_group_admin(group_id));
DROP POLICY IF EXISTS group_invites_insert_v102 ON public.group_invites;
CREATE POLICY group_invites_insert_v102 ON public.group_invites
  FOR INSERT TO authenticated WITH CHECK (
    inviter_id=(SELECT auth.uid()) AND status='pending' AND private.is_group_member(group_id)
    AND NOT EXISTS (SELECT 1 FROM public.group_members gm
      WHERE gm.group_id=group_invites.group_id AND gm.user_id=group_invites.invited_user_id)
  );

DROP POLICY IF EXISTS group_member_tags_read_v102 ON public.group_member_tags;
CREATE POLICY group_member_tags_read_v102 ON public.group_member_tags
  FOR SELECT TO authenticated USING (private.is_group_member(group_id));
DROP POLICY IF EXISTS group_member_tags_insert_v102 ON public.group_member_tags;
CREATE POLICY group_member_tags_insert_v102 ON public.group_member_tags
  FOR INSERT TO authenticated WITH CHECK (user_id=(SELECT auth.uid()) AND private.is_group_member(group_id));
DROP POLICY IF EXISTS group_member_tags_update_v102 ON public.group_member_tags;
CREATE POLICY group_member_tags_update_v102 ON public.group_member_tags
  FOR UPDATE TO authenticated
  USING (user_id=(SELECT auth.uid()) AND private.is_group_member(group_id))
  WITH CHECK (user_id=(SELECT auth.uid()) AND private.is_group_member(group_id));
DROP POLICY IF EXISTS group_member_tags_delete_v102 ON public.group_member_tags;
CREATE POLICY group_member_tags_delete_v102 ON public.group_member_tags
  FOR DELETE TO authenticated USING (user_id=(SELECT auth.uid()));

DROP POLICY IF EXISTS group_announcements_read_v102 ON public.group_announcements;
CREATE POLICY group_announcements_read_v102 ON public.group_announcements
  FOR SELECT TO authenticated USING (private.is_group_member(group_id));
DROP POLICY IF EXISTS group_announcements_insert_v102 ON public.group_announcements;
CREATE POLICY group_announcements_insert_v102 ON public.group_announcements
  FOR INSERT TO authenticated WITH CHECK (author_id=(SELECT auth.uid()) AND private.is_group_admin(group_id));
DROP POLICY IF EXISTS group_announcements_update_v102 ON public.group_announcements;
CREATE POLICY group_announcements_update_v102 ON public.group_announcements
  FOR UPDATE TO authenticated USING (private.is_group_admin(group_id))
  WITH CHECK (private.is_group_admin(group_id));
DROP POLICY IF EXISTS group_announcements_delete_v102 ON public.group_announcements;
CREATE POLICY group_announcements_delete_v102 ON public.group_announcements
  FOR DELETE TO authenticated USING (private.is_group_admin(group_id));

DROP POLICY IF EXISTS group_topics_read_v102 ON public.group_topics;
CREATE POLICY group_topics_read_v102 ON public.group_topics
  FOR SELECT TO authenticated USING (private.is_group_member(group_id));

DROP POLICY IF EXISTS groups_read_private_directory_v102 ON public.groups;
CREATE POLICY groups_read_private_directory_v102 ON public.groups
  FOR SELECT TO authenticated USING (visibility='private');

CREATE OR REPLACE FUNCTION public.rim_join_public_group_v102(target_group_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_uid uuid := (SELECT auth.uid());
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.groups g WHERE g.id=target_group_id AND g.visibility='public') THEN
    RAISE EXCEPTION 'This group requires an invitation or approval' USING ERRCODE='42501';
  END IF;
  INSERT INTO public.group_members(group_id,user_id,role)
    VALUES(target_group_id,v_uid,'member') ON CONFLICT(group_id,user_id) DO NOTHING;
  INSERT INTO public.conversation_members(conversation_id,user_id)
    SELECT c.id,v_uid FROM public.conversations c
    WHERE c.group_id=target_group_id AND c.is_group=true
    ON CONFLICT(conversation_id,user_id) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.rim_leave_group_v102(target_group_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_uid uuid := (SELECT auth.uid()); v_role text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT gm.role INTO v_role FROM public.group_members gm
    WHERE gm.group_id=target_group_id AND gm.user_id=v_uid FOR UPDATE;
  IF v_role IS NULL THEN RETURN; END IF;
  IF v_role='owner' THEN RAISE EXCEPTION 'The group owner must transfer ownership before leaving' USING ERRCODE='42501'; END IF;
  DELETE FROM public.conversation_members cm USING public.conversations c
    WHERE c.id=cm.conversation_id AND c.group_id=target_group_id AND c.is_group=true AND cm.user_id=v_uid;
  DELETE FROM public.group_members WHERE group_id=target_group_id AND user_id=v_uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.rim_decide_group_join_request_v102(p_request_id uuid,p_approve boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_req public.group_join_requests%ROWTYPE;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT * INTO v_req FROM public.group_join_requests WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND OR NOT private.is_group_admin(v_req.group_id) THEN
    RAISE EXCEPTION 'Not allowed to review this request' USING ERRCODE='42501';
  END IF;
  IF v_req.status<>'pending' THEN RAISE EXCEPTION 'Request is no longer pending' USING ERRCODE='22023'; END IF;
  IF p_approve THEN
    INSERT INTO public.group_members(group_id,user_id,role)
      VALUES(v_req.group_id,v_req.user_id,'member') ON CONFLICT(group_id,user_id) DO NOTHING;
    INSERT INTO public.conversation_members(conversation_id,user_id)
      SELECT c.id,v_req.user_id FROM public.conversations c
      WHERE c.group_id=v_req.group_id AND c.is_group=true
      ON CONFLICT(conversation_id,user_id) DO NOTHING;
  END IF;
  UPDATE public.group_join_requests
    SET status=CASE WHEN p_approve THEN 'approved' ELSE 'declined' END,
        decided_by=(SELECT auth.uid()),decided_at=now()
    WHERE id=p_request_id;
  RETURN v_req.group_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.rim_respond_group_invite_v102(p_invite_id uuid,p_accept boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_inv public.group_invites%ROWTYPE;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT * INTO v_inv FROM public.group_invites WHERE id=p_invite_id FOR UPDATE;
  IF NOT FOUND OR v_inv.invited_user_id<>(SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Invitation not found' USING ERRCODE='42501';
  END IF;
  IF v_inv.status<>'pending' THEN RAISE EXCEPTION 'Invitation is no longer pending' USING ERRCODE='22023'; END IF;
  IF p_accept THEN
    INSERT INTO public.group_members(group_id,user_id,role)
      VALUES(v_inv.group_id,(SELECT auth.uid()),'member') ON CONFLICT(group_id,user_id) DO NOTHING;
    INSERT INTO public.conversation_members(conversation_id,user_id)
      SELECT c.id,(SELECT auth.uid()) FROM public.conversations c
      WHERE c.group_id=v_inv.group_id AND c.is_group=true
      ON CONFLICT(conversation_id,user_id) DO NOTHING;
  END IF;
  UPDATE public.group_invites SET status=CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END,
    responded_at=now() WHERE id=p_invite_id;
  RETURN v_inv.group_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.rim_create_group_topic_v102(p_group_id uuid,p_title text,p_description text DEFAULT '')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_conversation_id uuid := gen_random_uuid();
  v_group_name text;
  v_title text := btrim(coalesce(p_title,''));
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT private.is_group_admin(p_group_id) THEN
    RAISE EXCEPTION 'Only group administrators can create topic chats' USING ERRCODE='42501';
  END IF;
  IF char_length(v_title) NOT BETWEEN 2 AND 80 OR char_length(coalesce(p_description,''))>300 THEN
    RAISE EXCEPTION 'Invalid topic title or description' USING ERRCODE='22023';
  END IF;
  SELECT name INTO v_group_name FROM public.groups WHERE id=p_group_id;
  IF v_group_name IS NULL THEN RAISE EXCEPTION 'Group not found' USING ERRCODE='22023'; END IF;
  INSERT INTO public.conversations(id,created_by,is_group,title,group_id)
    VALUES(v_conversation_id,(SELECT auth.uid()),true,v_group_name||' · '||v_title,p_group_id);
  INSERT INTO public.conversation_members(conversation_id,user_id)
    SELECT v_conversation_id,gm.user_id FROM public.group_members gm
    WHERE gm.group_id=p_group_id ON CONFLICT(conversation_id,user_id) DO NOTHING;
  INSERT INTO public.group_topics(group_id,conversation_id,title,description,created_by)
    VALUES(p_group_id,v_conversation_id,v_title,btrim(coalesce(p_description,'')),(SELECT auth.uid()));
  RETURN v_conversation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.rim_join_public_group_v102(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.rim_leave_group_v102(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.rim_decide_group_join_request_v102(uuid,boolean) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.rim_respond_group_invite_v102(uuid,boolean) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.rim_create_group_topic_v102(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.rim_join_public_group_v102(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rim_leave_group_v102(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rim_decide_group_join_request_v102(uuid,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rim_respond_group_invite_v102(uuid,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rim_create_group_topic_v102(uuid,text,text) TO authenticated;

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind = ANY (ARRAY[
  'like','comment','friend_request','friend_accepted','group_invite','message',
  'group_announcement','group_mention','group_join_request'
]::text[]));

CREATE OR REPLACE FUNCTION private.rim_notify_group_invite_v102()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  INSERT INTO public.notifications(recipient_id,actor_id,kind,entity_id)
    VALUES(NEW.invited_user_id,NEW.inviter_id,'group_invite',NEW.group_id);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.rim_notify_group_invite_v102() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS rim_group_invite_notification_v102 ON public.group_invites;
CREATE TRIGGER rim_group_invite_notification_v102 AFTER INSERT ON public.group_invites
  FOR EACH ROW EXECUTE FUNCTION private.rim_notify_group_invite_v102();

CREATE OR REPLACE FUNCTION private.rim_notify_group_announcement_v102()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  INSERT INTO public.notifications(recipient_id,actor_id,kind,entity_id)
  SELECT gm.user_id,NEW.author_id,'group_announcement',NEW.group_id
  FROM public.group_members gm
  WHERE gm.group_id=NEW.group_id AND gm.user_id<>NEW.author_id
    AND NOT EXISTS (
      SELECT 1 FROM public.conversations c
      JOIN public.conversation_preferences cp ON cp.conversation_id=c.id AND cp.user_id=gm.user_id
      JOIN public.groups g ON g.id=c.group_id
      WHERE c.group_id=NEW.group_id AND c.is_group=true AND c.title=g.name AND cp.muted_until>now()
    );
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.rim_notify_group_announcement_v102() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS rim_group_announcement_notification_v102 ON public.group_announcements;
CREATE TRIGGER rim_group_announcement_notification_v102 AFTER INSERT ON public.group_announcements
  FOR EACH ROW EXECUTE FUNCTION private.rim_notify_group_announcement_v102();

CREATE OR REPLACE FUNCTION private.rim_notify_group_join_request_v102()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  INSERT INTO public.notifications(recipient_id,actor_id,kind,entity_id)
  SELECT gm.user_id,NEW.user_id,'group_join_request',NEW.group_id
  FROM public.group_members gm WHERE gm.group_id=NEW.group_id AND gm.role IN ('owner','moderator');
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.rim_notify_group_join_request_v102() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS rim_group_join_request_notification_v102 ON public.group_join_requests;
CREATE TRIGGER rim_group_join_request_notification_v102 AFTER INSERT ON public.group_join_requests
  FOR EACH ROW EXECUTE FUNCTION private.rim_notify_group_join_request_v102();

CREATE OR REPLACE FUNCTION private.rim_notify_group_all_mention_v102()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_group_id uuid; v_member_count integer;
BEGIN
  IF NEW.body IS NULL OR NEW.body !~* '(^|[[:space:]])@all([[:space:][:punct:]]|$)' THEN RETURN NEW; END IF;
  SELECT c.group_id INTO v_group_id FROM public.conversations c
    WHERE c.id=NEW.conversation_id AND c.is_group=true;
  IF v_group_id IS NULL THEN RETURN NEW; END IF;
  SELECT count(*) INTO v_member_count FROM public.group_members gm WHERE gm.group_id=v_group_id;
  IF v_member_count>32 AND NOT private.is_group_admin(v_group_id) THEN RETURN NEW; END IF;
  INSERT INTO public.notifications(recipient_id,actor_id,kind,entity_id)
  SELECT gm.user_id,NEW.sender_id,'group_mention',v_group_id
  FROM public.group_members gm
  WHERE gm.group_id=v_group_id AND gm.user_id<>NEW.sender_id
    AND NOT EXISTS (
      SELECT 1 FROM public.conversation_preferences cp
      WHERE cp.conversation_id=NEW.conversation_id AND cp.user_id=gm.user_id
        AND cp.mute_group_mentions=true
    );
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.rim_notify_group_all_mention_v102() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS rim_group_all_mention_notification_v102 ON public.messages;
CREATE TRIGGER rim_group_all_mention_notification_v102 AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.rim_notify_group_all_mention_v102();
COMMIT;