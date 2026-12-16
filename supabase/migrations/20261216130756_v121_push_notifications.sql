-- اطلعلي v121 — للمراجعة فقط. لم يُطبَّق على أي قاعدة بيانات.
-- يضيف الإشعارات الفورية (Web Push): جدول اشتراكات الأجهزة، دالة تسجيل آمنة، ومشغّل على جدول notifications
-- يستدعي الدالة الطرفية rim-push عبر pg_net. الإشعارات نفسها تُنشأ أصلاً مع احترام تفضيلات المستخدم وكتم المحادثات
-- (private.notify_rim_activity)، فلا يُعاد فحص ذلك هنا.
-- الأسرار لا تُكتب في هذا الملف: السر المشترك يُخزَّن في Vault باسم rim_push_secret بأمر منفصل بعد الموافقة.

create extension if not exists pg_net with schema extensions;

-- =====================================================================
-- 1) اشتراكات الأجهزة
-- =====================================================================
create table if not exists public.push_subscriptions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  endpoint     text not null unique check (char_length(endpoint) between 20 and 2048 and endpoint like 'https://%'),
  p256dh       text not null check (char_length(p256dh) between 20 and 256),
  auth         text not null check (char_length(auth) between 8 and 128),
  user_agent   text check (char_length(user_agent) <= 300),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

create policy push_subscriptions_read_own_v121 on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy push_subscriptions_delete_own_v121 on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- التسجيل عبر دالة فقط: لو سجّل مستخدم آخر الدخول على الجهاز نفسه ينتقل الاشتراك إليه (النقطة الطرفية تخص الجهاز).
create or replace function public.rim_register_push_v121(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values ((select auth.uid()), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, last_seen_at = now();
end;
$$;
revoke all on function public.rim_register_push_v121(text, text, text, text) from public, anon;
grant execute on function public.rim_register_push_v121(text, text, text, text) to authenticated;

-- =====================================================================
-- 2) مشغّل الإرسال: لا يعطّل إنشاء الإشعار أبداً، ولا يتصل إلا إن وُجد اشتراك وسرّ مخزَّن
-- =====================================================================
create or replace function private.rim_push_dispatch_v121()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  begin
    if not exists (select 1 from public.push_subscriptions s where s.user_id = new.recipient_id) then
      return new;
    end if;
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'rim_push_secret' limit 1;
    if v_secret is null then return new; end if;
    perform net.http_post(
      url := 'https://rkrrbbjnqutuclicxdck.supabase.co/functions/v1/rim-push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-rim-push-secret', v_secret),
      body := jsonb_build_object('recipient_id', new.recipient_id, 'actor_id', new.actor_id,
                                 'kind', new.kind, 'entity_id', new.entity_id),
      timeout_milliseconds := 3000
    );
  exception when others then
    null;  -- الإشعار يُحفظ مهما حدث للإرسال
  end;
  return new;
end;
$$;
revoke all on function private.rim_push_dispatch_v121() from public, anon, authenticated;

drop trigger if exists rim_push_dispatch_v121 on public.notifications;
create trigger rim_push_dispatch_v121
  after insert on public.notifications
  for each row execute function private.rim_push_dispatch_v121();

-- =====================================================================
-- للتراجع (لا يُنفَّذ تلقائياً):
--   drop trigger if exists rim_push_dispatch_v121 on public.notifications;
--   drop function if exists private.rim_push_dispatch_v121();
--   drop function if exists public.rim_register_push_v121(text, text, text, text);
--   drop table if exists public.push_subscriptions;
--   delete from vault.secrets where name = 'rim_push_secret';
-- =====================================================================
