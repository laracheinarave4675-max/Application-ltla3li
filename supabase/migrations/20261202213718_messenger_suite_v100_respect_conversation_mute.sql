-- Respect per-conversation mute preferences when creating in-app message notifications.
CREATE OR REPLACE FUNCTION private.notify_rim_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_recipient uuid;
  v_actor uuid;
  v_kind text;
  v_entity uuid;
  v_member record;
  v_enabled boolean;
begin
  if tg_table_name = 'post_likes' then
    if new.user_id is distinct from (select auth.uid()) then return new; end if;
    select p.author_id into v_recipient from public.posts p where p.id = new.post_id;
    v_actor := new.user_id; v_kind := 'like'; v_entity := new.post_id;
    v_enabled := true;
    select coalesce(ap.notify_likes,true) into v_enabled
      from public.account_preferences ap where ap.user_id=v_recipient;

  elsif tg_table_name = 'comments' then
    if new.author_id is distinct from (select auth.uid()) then return new; end if;
    select p.author_id into v_recipient from public.posts p where p.id = new.post_id;
    v_actor := new.author_id; v_kind := 'comment'; v_entity := new.post_id;
    v_enabled := true;
    select coalesce(ap.notify_comments,true) into v_enabled
      from public.account_preferences ap where ap.user_id=v_recipient;

  elsif tg_table_name = 'friend_requests' then
    if tg_op = 'INSERT' then
      if new.sender_id is distinct from (select auth.uid()) or new.status <> 'pending' then return new; end if;
      v_recipient := new.recipient_id; v_actor := new.sender_id; v_kind := 'friend_request'; v_entity := new.id;
    elsif tg_op = 'UPDATE' then
      if new.status <> 'accepted' or old.status = 'accepted'
         or new.recipient_id is distinct from (select auth.uid()) then return new; end if;
      v_recipient := new.sender_id; v_actor := new.recipient_id; v_kind := 'friend_accepted'; v_entity := new.id;
    end if;
    v_enabled := true;
    select coalesce(ap.notify_friend_requests,true) into v_enabled
      from public.account_preferences ap where ap.user_id=v_recipient;

  elsif tg_table_name = 'messages' then
    if new.sender_id is distinct from (select auth.uid()) then return new; end if;
    for v_member in
      select cm.user_id
      from public.conversation_members cm
      where cm.conversation_id = new.conversation_id
        and cm.user_id <> new.sender_id
    loop
      v_enabled := true;
      select coalesce(ap.notify_messages,true) into v_enabled
        from public.account_preferences ap where ap.user_id=v_member.user_id;
      IF EXISTS (
        SELECT 1
        FROM public.conversation_preferences cp
        WHERE cp.conversation_id = new.conversation_id
          AND cp.user_id = v_member.user_id
          AND cp.muted_until > pg_catalog.now()
      ) THEN
        v_enabled := false;
      END IF;

      if coalesce(v_enabled,true) then
        insert into public.notifications(recipient_id, actor_id, kind, entity_id)
        values (v_member.user_id, new.sender_id, 'message', new.conversation_id);
      end if;
    end loop;
    return new;
  end if;

  if v_recipient is not null and v_actor is not null
     and v_recipient <> v_actor and coalesce(v_enabled,true) then
    insert into public.notifications(recipient_id, actor_id, kind, entity_id)
    values (v_recipient, v_actor, v_kind, v_entity);
  end if;
  return new;
end;
$function$;
