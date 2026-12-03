-- 20261203113428 consolidate_social_post_write_policies_v103
DROP POLICY IF EXISTS posts_update_page_managers_v103 ON public.posts;
DROP POLICY IF EXISTS posts_update_self ON public.posts;
CREATE POLICY posts_update_owner_or_page_manager_v103 ON public.posts FOR UPDATE TO authenticated
 USING(author_id=(SELECT auth.uid()) OR(page_id IS NOT NULL AND private.is_page_manager(page_id)))
 WITH CHECK(author_id=(SELECT auth.uid()) OR(page_id IS NOT NULL AND private.is_page_manager(page_id)));
DROP POLICY IF EXISTS posts_delete_page_managers_v103 ON public.posts;
DROP POLICY IF EXISTS posts_delete_self ON public.posts;
CREATE POLICY posts_delete_owner_or_page_manager_v103 ON public.posts FOR DELETE TO authenticated
 USING(author_id=(SELECT auth.uid()) OR(page_id IS NOT NULL AND private.is_page_manager(page_id)));
CREATE INDEX IF NOT EXISTS pages_created_by_idx ON public.pages(created_by);
