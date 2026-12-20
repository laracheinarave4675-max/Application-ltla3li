-- v141: نقل ملكية المجموعات والمحادثات الجماعية إلى أعضائها الآخرين قبل حذف حساب المالك. طُبِّق على الإنتاج واختُبر داخل معاملة تم التراجع عنها.
-- ملاحظة: يعطّل الحارس group_conversations_guard_update_v102 داخل المعاملة نفسها ثم يعيده قبل انتهائها، فلا تراه جلسات أخرى معطّلاً.
create or replace function public.rim_transfer_owned_groups_v141(p_user_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  g record;
  c record;
  v_successor uuid;
  v_groups_moved integer := 0;
  v_groups_left integer := 0;
  v_chats_moved integer := 0;
  v_chats_left integer := 0;
begin
  if p_user_id is null then
    raise exception 'User id required' using errcode = '22023';
  end if;

  for g in select id from public.groups where created_by = p_user_id loop
    select gm.user_id into v_successor
    from public.group_members gm
    where gm.group_id = g.id and gm.user_id <> p_user_id
    order by (gm.role = 'moderator') desc, gm.joined_at asc
    limit 1;

    if v_successor is null then
      v_groups_left := v_groups_left + 1;
      continue;
    end if;

    update public.groups set created_by = v_successor where id = g.id;
    alter table public.conversations disable trigger group_conversations_guard_update_v102;
    update public.conversations set created_by = v_successor where group_id = g.id and created_by = p_user_id;
    alter table public.conversations enable trigger group_conversations_guard_update_v102;
    v_groups_moved := v_groups_moved + 1;
  end loop;

  for c in select id from public.conversations where created_by = p_user_id and is_group = true and group_id is null loop
    select cm.user_id into v_successor
    from public.conversation_members cm
    where cm.conversation_id = c.id and cm.user_id <> p_user_id
    order by cm.joined_at asc
    limit 1;

    if v_successor is null then
      v_chats_left := v_chats_left + 1;
      continue;
    end if;

    update public.conversations set created_by = v_successor where id = c.id;
    v_chats_moved := v_chats_moved + 1;
  end loop;

  return jsonb_build_object(
    'groups_transferred', v_groups_moved, 'groups_without_other_members', v_groups_left,
    'group_chats_transferred', v_chats_moved, 'group_chats_without_other_members', v_chats_left
  );
end;
$function$;

revoke all on function public.rim_transfer_owned_groups_v141(uuid) from public, anon, authenticated;
grant execute on function public.rim_transfer_owned_groups_v141(uuid) to service_role;
