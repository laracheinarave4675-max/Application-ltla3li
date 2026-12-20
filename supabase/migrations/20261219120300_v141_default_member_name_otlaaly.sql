-- v141: الاسم الافتراضي للعضو الجديد صار «عضو اطلعلي» بدل «عضو رِيم» (بقايا العلامة القديمة). طُبِّق على الإنتاج.
create or replace function public.handle_new_user()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  insert into public.profiles (id, display_name, city)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'عضو اطلعلي'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'city'), ''), 'نواكشوط')
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;
