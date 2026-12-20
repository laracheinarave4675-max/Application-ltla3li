-- v141: دالة لإنهاء جلسات مستخدم بعد تغيير كلمة المرور بالاسترداد. طُبِّقت على الإنتاج يوم 2026-12-19.
create or replace function public.rim_revoke_user_sessions_v141(p_user_id uuid)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_deleted integer := 0;
begin
  if p_user_id is null then
    raise exception 'User id required' using errcode = '22023';
  end if;
  delete from auth.sessions where user_id = p_user_id;
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;

revoke all on function public.rim_revoke_user_sessions_v141(uuid) from public, anon, authenticated;
grant execute on function public.rim_revoke_user_sessions_v141(uuid) to service_role;
