-- Compatibility bridge for the still-serving v93 UI.
-- The new v100 UI uses soft withdrawal through UPDATE; the old UI sends DELETE.
-- Keep the legacy path working only for the sender and only within the same
-- 48-hour withdrawal window while the v100 frontend awaits deployment.

GRANT DELETE ON TABLE public.messages TO authenticated;

DROP POLICY IF EXISTS messages_delete_sender ON public.messages;
CREATE POLICY messages_delete_sender
  ON public.messages FOR DELETE TO authenticated
  USING (
    sender_id = (SELECT auth.uid())
    AND created_at >= now() - interval '48 hours'
    AND private.is_conversation_member(conversation_id)
  );

COMMENT ON POLICY messages_delete_sender ON public.messages IS
  'Temporary v100 compatibility for the legacy messenger client. Restricted to the sender and 48-hour window; v100 frontend uses soft withdrawal.';
