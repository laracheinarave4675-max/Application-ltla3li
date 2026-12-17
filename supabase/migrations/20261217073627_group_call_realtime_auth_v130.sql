-- Authorize private group-call Presence and Broadcast only for members
-- of the group conversation encoded in the Realtime topic.
DROP POLICY IF EXISTS group_call_room_read_members_v130 ON realtime.messages;
CREATE POLICY group_call_room_read_members_v130
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  realtime.messages.extension IN ('broadcast', 'presence')
  AND EXISTS (
    SELECT 1
    FROM public.conversations AS c
    WHERE c.id::text = substring(
      (SELECT realtime.topic())
      FROM '^rim-group-call:([0-9a-fA-F-]{36})$'
    )
      AND c.is_group IS TRUE
      AND (
        private.is_conversation_member(c.id)
        OR private.is_group_chat_member(c.id)
      )
  )
);

DROP POLICY IF EXISTS group_call_room_send_members_v130 ON realtime.messages;
CREATE POLICY group_call_room_send_members_v130
ON realtime.messages
FOR INSERT
TO authenticated
WITH CHECK (
  realtime.messages.extension IN ('broadcast', 'presence')
  AND EXISTS (
    SELECT 1
    FROM public.conversations AS c
    WHERE c.id::text = substring(
      (SELECT realtime.topic())
      FROM '^rim-group-call:([0-9a-fA-F-]{36})$'
    )
      AND c.is_group IS TRUE
      AND (
        private.is_conversation_member(c.id)
        OR private.is_group_chat_member(c.id)
      )
  )
);
