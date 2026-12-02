-- Tighten v102 group collaboration: use invoker RPCs where table RLS can enforce access,
-- and consolidate conversation-member deletion into one policy.

ALTER FUNCTION public.rim_create_group_poll_v102(uuid,text,text[],timestamptz) SECURITY INVOKER;
ALTER FUNCTION public.rim_remove_group_member_v102(uuid,uuid) SECURITY INVOKER;
ALTER FUNCTION public.rim_update_group_details_v102(uuid,text,text,text) SECURITY INVOKER;

GRANT INSERT ON TABLE public.group_polls TO authenticated;
GRANT INSERT ON TABLE public.group_poll_options TO authenticated;

CREATE POLICY group_polls_insert_member_v102
  ON public.group_polls FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND private.is_group_member(group_id)
  );

CREATE POLICY group_poll_options_insert_creator_v102
  ON public.group_poll_options FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_options.poll_id
        AND p.created_by = (SELECT auth.uid())
        AND private.is_group_member(p.group_id)
        AND p.is_closed = false
    )
  );

DROP POLICY IF EXISTS conversation_members_delete_self ON public.conversation_members;
DROP POLICY IF EXISTS conversation_members_delete_group_admin_v102 ON public.conversation_members;
CREATE POLICY conversation_members_delete_self_or_group_admin_v102
  ON public.conversation_members FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (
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
    )
  );

