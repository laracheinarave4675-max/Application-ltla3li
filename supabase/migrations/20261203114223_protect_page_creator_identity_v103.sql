-- 20261203114223 protect_page_creator_identity_v103
-- Public Pages must not expose the personal account UUID behind the Page identity.
REVOKE SELECT ON TABLE public.pages FROM authenticated;
GRANT SELECT(id,name,handle,category,bio,city,avatar_path,cover_path,status,created_at,updated_at)
 ON TABLE public.pages TO authenticated;

-- Page ownership is bootstrapped atomically by private.attach_page_owner_v103().
DROP POLICY IF EXISTS page_members_insert_owner_bootstrap_or_managed_v103 ON public.page_members;
CREATE POLICY page_members_insert_managed_v103
 ON public.page_members FOR INSERT TO authenticated
 WITH CHECK(
   (
     private.is_page_owner(page_id)
     AND user_id<>(SELECT auth.uid())
     AND role IN('admin','editor','moderator')
   )
   OR (
     private.is_page_admin(page_id)
     AND user_id<>(SELECT auth.uid())
     AND role IN('editor','moderator')
   )
 );
