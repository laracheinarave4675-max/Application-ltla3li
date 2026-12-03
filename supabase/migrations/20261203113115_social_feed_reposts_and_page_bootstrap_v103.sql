-- 20261203113115 social_feed_reposts_and_page_bootstrap_v103
CREATE OR REPLACE FUNCTION private.attach_page_owner_v103()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $f$
BEGIN
 IF(SELECT auth.uid()) IS NULL OR NEW.created_by IS DISTINCT FROM(SELECT auth.uid()) THEN
  RAISE EXCEPTION 'A Page must be created by the signed-in account' USING ERRCODE='42501';
 END IF;
 INSERT INTO public.page_members(page_id,user_id,role) VALUES(NEW.id,NEW.created_by,'owner')
 ON CONFLICT(page_id,user_id) DO NOTHING;
 RETURN NEW;
END; $f$;
REVOKE ALL ON FUNCTION private.attach_page_owner_v103() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS pages_attach_owner_v103 ON public.pages;
CREATE TRIGGER pages_attach_owner_v103 AFTER INSERT ON public.pages
 FOR EACH ROW EXECUTE FUNCTION private.attach_page_owner_v103();

DROP POLICY IF EXISTS pages_update_managed_v103 ON public.pages;
CREATE POLICY pages_update_admins_v103 ON public.pages FOR UPDATE TO authenticated
 USING(private.is_page_admin(id)) WITH CHECK(private.is_page_admin(id));

DROP POLICY IF EXISTS comments_insert_visible_posts_v103 ON public.comments;
CREATE POLICY comments_insert_visible_published_posts_v103 ON public.comments FOR INSERT TO authenticated
 WITH CHECK(author_id=(SELECT auth.uid()) AND EXISTS(
  SELECT 1 FROM public.posts p WHERE p.id=post_id AND p.status='published' AND private.can_read_post(p.id)
 ));
DROP POLICY IF EXISTS likes_insert_visible_posts_v103 ON public.post_likes;
CREATE POLICY likes_insert_visible_published_posts_v103 ON public.post_likes FOR INSERT TO authenticated
 WITH CHECK(user_id=(SELECT auth.uid()) AND EXISTS(
  SELECT 1 FROM public.posts p WHERE p.id=post_id AND p.status='published' AND private.can_read_post(p.id)
 ));

CREATE TABLE public.post_reposts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT post_reposts_user_once UNIQUE(post_id,user_id)
);
CREATE INDEX post_reposts_user_feed_idx ON public.post_reposts(user_id,created_at DESC);
ALTER TABLE public.post_reposts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.post_reposts FROM anon,authenticated;
GRANT SELECT,INSERT,DELETE ON public.post_reposts TO authenticated;
CREATE POLICY post_reposts_read_visible_v103 ON public.post_reposts FOR SELECT TO authenticated
 USING(private.can_read_post(post_id));
CREATE POLICY post_reposts_insert_visible_v103 ON public.post_reposts FOR INSERT TO authenticated
 WITH CHECK(user_id=(SELECT auth.uid()) AND EXISTS(
  SELECT 1 FROM public.posts p WHERE p.id=post_id AND p.status='published' AND private.can_read_post(p.id)
 ));
CREATE POLICY post_reposts_delete_self_v103 ON public.post_reposts FOR DELETE TO authenticated
 USING(user_id=(SELECT auth.uid()));
COMMENT ON TABLE public.post_reposts IS 'A user can repost a post once; visibility follows the original post.';

REVOKE ALL ON FUNCTION private.guard_post_scope_v103() FROM PUBLIC,anon,authenticated;
