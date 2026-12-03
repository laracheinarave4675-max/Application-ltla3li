-- Page team role management v104.
DROP POLICY IF EXISTS page_members_delete_self_or_owner_v103 ON public.page_members;
CREATE POLICY page_members_delete_self_owner_or_admin_v104
 ON public.page_members FOR DELETE TO authenticated
 USING(
  (user_id=(SELECT auth.uid()) AND role<>'owner')
  OR(private.is_page_owner(page_id) AND user_id<>(SELECT auth.uid()) AND role<>'owner')
  OR(private.is_page_admin(page_id) AND user_id<>(SELECT auth.uid()) AND role IN('editor','moderator'))
 );
