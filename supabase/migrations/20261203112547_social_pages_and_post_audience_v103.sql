-- 20261203112547 social_pages_and_post_audience_v103
-- Public Pages, staff roles, followers, scoped posts and audience-aware RLS.

CREATE TABLE public.pages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK(char_length(trim(name)) BETWEEN 2 AND 80),
 handle text NOT NULL,
 category text NOT NULL DEFAULT 'عام' CHECK(char_length(trim(category)) BETWEEN 1 AND 48),
 bio text NOT NULL DEFAULT '' CHECK(char_length(bio)<=500),
 city text, avatar_path text, cover_path text,
 created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'published' CHECK(status IN('published','unpublished','archived')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT pages_handle_format CHECK(handle=lower(handle) AND handle~'^[a-z0-9][a-z0-9._-]{2,29}$'),
 CONSTRAINT pages_handle_key UNIQUE(handle)
);
CREATE TABLE public.page_members(
 page_id uuid NOT NULL REFERENCES public.pages(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 role text NOT NULL DEFAULT 'editor' CHECK(role IN('owner','admin','editor','moderator')),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(page_id,user_id)
);
CREATE TABLE public.page_followers(
 page_id uuid NOT NULL REFERENCES public.pages(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(page_id,user_id)
);
ALTER TABLE public.posts ADD COLUMN page_id uuid REFERENCES public.pages(id) ON DELETE CASCADE,
 ADD COLUMN group_id uuid REFERENCES public.groups(id) ON DELETE CASCADE;
ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_visibility_check;
ALTER TABLE public.posts ADD CONSTRAINT posts_visibility_check CHECK(visibility IN('public','friends','group','only_me'));
ALTER TABLE public.posts ADD CONSTRAINT posts_page_group_scope_check CHECK(
 (page_id IS NULL OR(visibility='public' AND group_id IS NULL))
 AND(visibility='group' OR group_id IS NULL)
 AND(visibility<>'group' OR(group_id IS NOT NULL AND page_id IS NULL))
);
CREATE INDEX pages_status_created_idx ON public.pages(status,created_at DESC);
CREATE INDEX page_members_user_idx ON public.page_members(user_id,page_id);
CREATE INDEX page_followers_user_idx ON public.page_followers(user_id,page_id);
CREATE INDEX posts_page_feed_idx ON public.posts(page_id,created_at DESC) WHERE page_id IS NOT NULL AND status='published';
CREATE INDEX posts_group_feed_idx ON public.posts(group_id,created_at DESC) WHERE group_id IS NOT NULL AND status='published';
CREATE INDEX posts_author_feed_idx ON public.posts(author_id,created_at DESC) WHERE status='published';

CREATE OR REPLACE FUNCTION private.is_page_owner(target_page_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $f$ SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS(
 SELECT 1 FROM public.page_members pm WHERE pm.page_id=target_page_id AND pm.user_id=(SELECT auth.uid()) AND pm.role='owner'
); $f$;
CREATE OR REPLACE FUNCTION private.is_page_admin(target_page_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $f$ SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS(
 SELECT 1 FROM public.page_members pm WHERE pm.page_id=target_page_id AND pm.user_id=(SELECT auth.uid()) AND pm.role IN('owner','admin')
); $f$;
CREATE OR REPLACE FUNCTION private.is_page_manager(target_page_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $f$ SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS(
 SELECT 1 FROM public.page_members pm WHERE pm.page_id=target_page_id AND pm.user_id=(SELECT auth.uid())
); $f$;
CREATE OR REPLACE FUNCTION private.can_read_post(target_post_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $f$
DECLARE p record; viewer uuid:=(SELECT auth.uid());
BEGIN
 IF viewer IS NULL OR target_post_id IS NULL THEN RETURN false; END IF;
 SELECT id,author_id,visibility,status,page_id,group_id INTO p FROM public.posts WHERE id=target_post_id;
 IF NOT FOUND THEN RETURN false; END IF;
 IF p.author_id=viewer THEN RETURN true; END IF;
 IF p.status<>'published' THEN RETURN false; END IF;
 IF p.page_id IS NOT NULL THEN
  RETURN p.visibility='public' AND p.group_id IS NULL AND EXISTS(
   SELECT 1 FROM public.pages pg WHERE pg.id=p.page_id AND pg.status='published'
  );
 END IF;
 IF p.group_id IS NOT NULL THEN RETURN p.visibility='group' AND private.is_group_member(p.group_id); END IF;
 IF NOT private.can_view_profile(p.author_id) THEN RETURN false; END IF;
 IF p.visibility='public' THEN RETURN true; END IF;
 IF p.visibility='friends' THEN RETURN private.are_friends(p.author_id,viewer); END IF;
 RETURN false;
END; $f$;
REVOKE ALL ON FUNCTION private.is_page_owner(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.is_page_admin(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.is_page_manager(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.can_read_post(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.is_page_owner(uuid),private.is_page_admin(uuid),private.is_page_manager(uuid),private.can_read_post(uuid) TO authenticated;

ALTER TABLE public.pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_followers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pages,public.page_members,public.page_followers FROM anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.pages TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.page_members TO authenticated;
GRANT SELECT,INSERT,DELETE ON public.page_followers TO authenticated;
CREATE POLICY pages_read_published_or_managed_v103 ON public.pages FOR SELECT TO authenticated
 USING(status='published' OR private.is_page_manager(id));
CREATE POLICY pages_create_self_v103 ON public.pages FOR INSERT TO authenticated
 WITH CHECK(created_by=(SELECT auth.uid()) AND status='published');
CREATE POLICY pages_update_managed_v103 ON public.pages FOR UPDATE TO authenticated
 USING(private.is_page_manager(id)) WITH CHECK(private.is_page_manager(id));
CREATE POLICY pages_delete_owner_v103 ON public.pages FOR DELETE TO authenticated
 USING(private.is_page_owner(id));
CREATE POLICY page_members_read_self_or_managers_v103 ON public.page_members FOR SELECT TO authenticated
 USING(user_id=(SELECT auth.uid()) OR private.is_page_manager(page_id));
CREATE POLICY page_members_insert_owner_bootstrap_or_managed_v103 ON public.page_members FOR INSERT TO authenticated
 WITH CHECK(
  (user_id=(SELECT auth.uid()) AND role='owner' AND EXISTS(
    SELECT 1 FROM public.pages pg WHERE pg.id=page_id AND pg.created_by=(SELECT auth.uid())
  ))
  OR(private.is_page_owner(page_id) AND user_id<>(SELECT auth.uid()) AND role IN('admin','editor','moderator'))
  OR(private.is_page_admin(page_id) AND user_id<>(SELECT auth.uid()) AND role IN('editor','moderator'))
 );
CREATE POLICY page_members_update_owner_only_v103 ON public.page_members FOR UPDATE TO authenticated
 USING(private.is_page_owner(page_id) AND role<>'owner')
 WITH CHECK(private.is_page_owner(page_id) AND role IN('admin','editor','moderator'));
CREATE POLICY page_members_delete_self_or_owner_v103 ON public.page_members FOR DELETE TO authenticated
 USING((user_id=(SELECT auth.uid()) AND role<>'owner') OR(private.is_page_owner(page_id) AND user_id<>(SELECT auth.uid()) AND role<>'owner'));
CREATE POLICY page_followers_read_self_or_page_managers_v103 ON public.page_followers FOR SELECT TO authenticated
 USING(user_id=(SELECT auth.uid()) OR private.is_page_manager(page_id));
CREATE POLICY page_followers_insert_self_on_published_pages_v103 ON public.page_followers FOR INSERT TO authenticated
 WITH CHECK(user_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.pages pg WHERE pg.id=page_id AND pg.status='published'));
CREATE POLICY page_followers_delete_self_v103 ON public.page_followers FOR DELETE TO authenticated
 USING(user_id=(SELECT auth.uid()));

CREATE OR REPLACE FUNCTION private.guard_post_scope_v103()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $f$
BEGIN
 IF NEW.page_id IS NOT NULL THEN
  IF(TG_OP='INSERT' AND NEW.author_id IS DISTINCT FROM(SELECT auth.uid()))
    OR(TG_OP='UPDATE' AND NEW.author_id IS DISTINCT FROM OLD.author_id)
    OR NEW.visibility<>'public' OR NEW.group_id IS NOT NULL OR NOT private.is_page_manager(NEW.page_id) THEN
    RAISE EXCEPTION 'Only a page manager may publish public posts for that page' USING ERRCODE='42501';
  END IF;
 END IF;
 IF NEW.group_id IS NOT NULL THEN
  IF NEW.visibility<>'group' OR NEW.page_id IS NOT NULL OR NOT private.is_group_member(NEW.group_id) THEN
   RAISE EXCEPTION 'Group posts require current group membership' USING ERRCODE='42501';
  END IF;
 ELSIF NEW.visibility='group' THEN
  RAISE EXCEPTION 'A group post must be attached to a group' USING ERRCODE='23514';
 END IF;
 IF NEW.visibility='only_me' AND(NEW.page_id IS NOT NULL OR NEW.group_id IS NOT NULL) THEN
  RAISE EXCEPTION 'Private personal posts cannot be published as a page or group' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END; $f$;
DROP TRIGGER IF EXISTS posts_guard_scope_v103 ON public.posts;
CREATE TRIGGER posts_guard_scope_v103 BEFORE INSERT OR UPDATE OF author_id,visibility,page_id,group_id ON public.posts
 FOR EACH ROW EXECUTE FUNCTION private.guard_post_scope_v103();
DROP POLICY IF EXISTS posts_read ON public.posts;
CREATE POLICY posts_read_v103 ON public.posts FOR SELECT TO authenticated
 USING(author_id=(SELECT auth.uid()) OR private.can_read_post(id));
CREATE POLICY posts_update_page_managers_v103 ON public.posts FOR UPDATE TO authenticated
 USING(page_id IS NOT NULL AND private.is_page_manager(page_id))
 WITH CHECK(page_id IS NOT NULL AND private.is_page_manager(page_id));
CREATE POLICY posts_delete_page_managers_v103 ON public.posts FOR DELETE TO authenticated
 USING(page_id IS NOT NULL AND private.is_page_manager(page_id));
DROP POLICY IF EXISTS comments_read ON public.comments;
CREATE POLICY comments_read_v103 ON public.comments FOR SELECT TO authenticated USING(private.can_read_post(post_id));
DROP POLICY IF EXISTS comments_insert_self ON public.comments;
CREATE POLICY comments_insert_visible_posts_v103 ON public.comments FOR INSERT TO authenticated
 WITH CHECK(author_id=(SELECT auth.uid()) AND private.can_read_post(post_id));
DROP POLICY IF EXISTS post_media_select ON public.post_media;
CREATE POLICY post_media_select_v103 ON public.post_media FOR SELECT TO authenticated USING(private.can_read_post(post_id));
DROP POLICY IF EXISTS likes_read_auth ON public.post_likes;
CREATE POLICY likes_read_visible_posts_v103 ON public.post_likes FOR SELECT TO authenticated USING(private.can_read_post(post_id));
DROP POLICY IF EXISTS likes_insert_self ON public.post_likes;
CREATE POLICY likes_insert_visible_posts_v103 ON public.post_likes FOR INSERT TO authenticated
 WITH CHECK(user_id=(SELECT auth.uid()) AND private.can_read_post(post_id));

DROP POLICY IF EXISTS "RIM visible posts and active stories media" ON storage.objects;
CREATE POLICY "RIM visible posts and active stories media v103" ON storage.objects FOR SELECT TO authenticated
 USING(bucket_id='rim-posts' AND(
  EXISTS(SELECT 1 FROM public.stories s WHERE s.media_path=objects.name AND s.expires_at>now())
  OR EXISTS(SELECT 1 FROM public.posts p
   WHERE split_part(objects.name,'/',1)=p.author_id::text
    AND split_part(objects.name,'/',2)~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND p.id=(split_part(objects.name,'/',2))::uuid AND private.can_read_post(p.id))
 ));
COMMENT ON TABLE public.pages IS 'Public community Pages managed by account members; visibility is enforced with RLS.';
COMMENT ON TABLE public.page_members IS 'Page roles: owner, admin, editor and moderator.';
COMMENT ON TABLE public.page_followers IS 'Page followers; follower identity is private by default.';
COMMENT ON COLUMN public.posts.visibility IS 'Allowed: public, friends, group, only_me. Read access is determined by private.can_read_post.';
COMMENT ON COLUMN public.posts.page_id IS 'Non-null for public posts authored in a Page context.';
COMMENT ON COLUMN public.posts.group_id IS 'Non-null for posts visible only to members of the associated group.';
