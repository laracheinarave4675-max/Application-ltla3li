-- v141: إصلاح إشعارات المكالمات الجماعية. طُبِّق على الإنتاج يوم 2026-12-19 وتم التحقق منه.
-- consume_auth_rate_limit يشترط مفتاحاً من 64 محرفاً سداسياً عشرياً، بينما كانت الدالة تمرّر md5 (32 محرفاً) فتفشل دائماً بالخطأ 22023.
create or replace function public.rim_notify_group_call_v131(p_conversation_id uuid, p_call_type text)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_inserted integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_call_type not in ('audio', 'video') then
    raise exception 'Invalid group call type' using errcode = '22023';
  end if;

  if not private.is_conversation_member(p_conversation_id) then
    raise exception 'You are not a member of this conversation' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.conversations c
    where c.id = p_conversation_id
      and c.is_group = true
  ) then
    raise exception 'Group conversation not found' using errcode = '22023';
  end if;

  if not public.consume_auth_rate_limit(
    pg_catalog.encode(extensions.digest(pg_catalog.convert_to('group-call-push-v131:' || v_user_id::text, 'UTF8'), 'sha256'), 'hex'),
    3,
    60
  ) then
    raise exception 'Too many group call invitations; try again shortly' using errcode = '42900';
  end if;

  insert into public.notifications (recipient_id, actor_id, kind, entity_id)
  select distinct cm.user_id, v_user_id, 'group_call', p_conversation_id
  from public.conversation_members cm
  where cm.conversation_id = p_conversation_id
    and cm.user_id <> v_user_id;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$function$;
