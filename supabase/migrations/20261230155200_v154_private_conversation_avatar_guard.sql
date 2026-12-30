-- v154 follow-up: keep privileged conversation avatar writes behind a private function.
CREATE OR REPLACE FUNCTION private.rim_update_conversation_avatar_v154(
  p_conversation_id uuid,
  p_avatar_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_conversation public.conversations%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT c.*
    INTO v_conversation
  FROM public.conversations AS c
  WHERE c.id = p_conversation_id
    AND c.is_group = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Group conversation not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    v_conversation.created_by = v_uid
    OR (
      v_conversation.group_id IS NOT NULL
      AND private.is_group_admin(v_conversation.group_id)
    )
  ) THEN
    RAISE EXCEPTION 'Only the group creator or an authorized group manager may change its image'
      USING ERRCODE = '42501';
  END IF;

  IF p_avatar_path IS NOT NULL THEN
    IF pg_catalog.length(p_avatar_path) > 512
      OR p_avatar_path !~* (
        '^' || p_conversation_id::text || '/'
        || v_uid::text
        || '/avatars/[0-9a-f-]{36}[.](jpg|jpeg|png|webp)$'
      ) THEN
      RAISE EXCEPTION 'Invalid group avatar storage path'
        USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM storage.objects AS o
      WHERE o.bucket_id = 'rim-chat'
        AND o.name = p_avatar_path
    ) THEN
      RAISE EXCEPTION 'Upload the group avatar before saving its path'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  UPDATE public.conversations AS c
  SET avatar_path = p_avatar_path
  WHERE c.id = p_conversation_id
    AND c.is_group = true;
END;
$function$;

REVOKE ALL ON FUNCTION private.rim_update_conversation_avatar_v154(uuid,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.rim_update_conversation_avatar_v154(uuid,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.rim_update_conversation_avatar_v154(
  p_conversation_id uuid,
  p_avatar_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  PERFORM private.rim_update_conversation_avatar_v154(
    p_conversation_id,
    p_avatar_path
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.rim_update_conversation_avatar_v154(uuid,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_update_conversation_avatar_v154(uuid,text)
  TO authenticated, service_role;
