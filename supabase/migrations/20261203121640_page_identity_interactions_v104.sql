-- Page identity interactions v104: likes, comments and reposts may be made as a managed Page.
ALTER TABLE public.post_likes
  ADD COLUMN actor_page_id uuid REFERENCES public.pages(id) ON DELETE CASCADE,
  ADD COLUMN id uuid DEFAULT gen_random_uuid();
UPDATE public.post_likes SET id=gen_random_uuid() WHERE id IS NULL;
ALTER TABLE public.post_likes ALTER COLUMN id SET NOT NULL;
ALTER TABLE public.post_likes DROP CONSTRAINT post_likes_pkey;
ALTER TABLE public.post_likes ADD CONSTRAINT post_likes_pkey PRIMARY KEY(id);
CREATE UNIQUE INDEX post_likes_actor_once_v104
  ON public.post_likes(post_id,user_id,COALESCE(actor_page_id,'00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX post_likes_actor_page_v104_idx ON public.post_likes(post_id,actor_page_id);

ALTER TABLE public.comments
  ADD COLUMN actor_page_id uuid REFERENCES public.pages(id) ON DELETE CASCADE;
CREATE INDEX comments_actor_page_v104_idx ON public.comments(actor_page_id,created_at DESC);

ALTER TABLE public.post_reposts
  ADD COLUMN actor_page_id uuid REFERENCES public.pages(id) ON DELETE CASCADE;
ALTER TABLE public.post_reposts DROP CONSTRAINT post_reposts_user_once;
CREATE UNIQUE INDEX post_reposts_actor_once_v104
  ON public.post_reposts(post_id,user_id,COALESCE(actor_page_id,'00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX post_reposts_actor_page_v104_idx ON public.post_reposts(post_id,actor_page_id);

DROP POLICY IF EXISTS likes_insert_visible_published_posts_v103 ON public.post_likes;
CREATE POLICY likes_insert_visible_published_posts_v104
 ON public.post_likes FOR INSERT TO authenticated
 WITH CHECK(
  user_id=(SELECT auth.uid())
  AND (actor_page_id IS NULL OR private.can_publish_page(actor_page_id))
  AND EXISTS(
   SELECT 1 FROM public.posts p
   WHERE p.id=post_id AND p.status='published' AND private.can_read_post(p.id)
  )
 );
DROP POLICY IF EXISTS comments_insert_visible_published_posts_v103 ON public.comments;
CREATE POLICY comments_insert_visible_published_posts_v104
 ON public.comments FOR INSERT TO authenticated
 WITH CHECK(
  author_id=(SELECT auth.uid())
  AND (actor_page_id IS NULL OR private.can_publish_page(actor_page_id))
  AND EXISTS(
   SELECT 1 FROM public.posts p
   WHERE p.id=post_id AND p.status='published' AND private.can_read_post(p.id)
  )
 );
DROP POLICY IF EXISTS comments_update_self ON public.comments;
CREATE POLICY comments_update_personal_or_page_actor_v104
 ON public.comments FOR UPDATE TO authenticated
 USING(author_id=(SELECT auth.uid()) AND (actor_page_id IS NULL OR private.can_publish_page(actor_page_id)))
 WITH CHECK(author_id=(SELECT auth.uid()) AND (actor_page_id IS NULL OR private.can_publish_page(actor_page_id)));
DROP POLICY IF EXISTS comments_delete_author_or_post_owner ON public.comments;
CREATE POLICY comments_delete_author_post_owner_or_page_moderator_v104
 ON public.comments FOR DELETE TO authenticated
 USING(
  author_id=(SELECT auth.uid())
  OR EXISTS(
   SELECT 1 FROM public.posts p
   WHERE p.id=post_id
    AND (p.author_id=(SELECT auth.uid()) OR (p.page_id IS NOT NULL AND private.is_page_manager(p.page_id)))
  )
 );
DROP POLICY IF EXISTS post_reposts_insert_visible_v103 ON public.post_reposts;
CREATE POLICY post_reposts_insert_visible_v104
 ON public.post_reposts FOR INSERT TO authenticated
 WITH CHECK(
  user_id=(SELECT auth.uid())
  AND (actor_page_id IS NULL OR private.can_publish_page(actor_page_id))
  AND EXISTS(
   SELECT 1 FROM public.posts p
   WHERE p.id=post_id AND p.status='published' AND private.can_read_post(p.id)
  )
 );
COMMENT ON COLUMN public.post_likes.actor_page_id IS 'When set, this reaction is published as the managed Page rather than the personal account.';
COMMENT ON COLUMN public.comments.actor_page_id IS 'When set, this comment is published as the managed Page rather than the personal account.';
COMMENT ON COLUMN public.post_reposts.actor_page_id IS 'When set, this repost is published as the managed Page rather than the personal account.';
