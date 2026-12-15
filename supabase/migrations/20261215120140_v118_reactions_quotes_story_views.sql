-- اطلعلي v118 — مصدر ترحيل الإنتاج. يسجل Supabase تنفيذه بالإصدار 20261215120140. لا تُعد تطبيقه على قاعدة الإنتاج.
-- يضيف: (1) ست تفاعلات على المنشورات، (2) اقتباس اختياري عند إعادة النشر، (3) مشاهدات القصص لصاحبها.
-- مبني على البنية المقروءة من مشروع rim-mauritania في 2026-12-14:
--   post_likes (فيه actor_page_id وفهرس فريد post_id+user_id+actor_page_id)، post_reposts، stories.
-- الواجهة تكتشف الأعمدة والجدول الجديدة ولا تُظهر الميزات قبل تطبيق هذا الملف.

-- =====================================================================
-- 1) التفاعلات الست: إعجاب، حب، ضحك، دهشة، حزن، غضب
-- =====================================================================
alter table public.post_likes
  add column if not exists reaction text not null default 'like';

alter table public.post_likes drop constraint if exists post_likes_reaction_check_v118;
alter table public.post_likes add constraint post_likes_reaction_check_v118
  check (reaction in ('like','love','haha','wow','sad','angry'));

-- تغيير التفاعل = تحديث الصف نفسه. لا يوجد حالياً أي سياسة UPDATE على هذا الجدول.
create policy post_likes_update_own_reaction_v118 on public.post_likes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (actor_page_id is null or private.can_publish_page(actor_page_id))
    and exists (select 1 from public.posts p
                where p.id = post_likes.post_id and p.status = 'published' and private.can_read_post(p.id))
  );

-- تشديد الصلاحيات: تعديل عمود التفاعل فقط (كانت صلاحية UPDATE ممنوحة على بقية الأعمدة دون أي استعمال).
revoke update on public.post_likes from authenticated;
grant update (reaction) on public.post_likes to authenticated;

-- =====================================================================
-- 2) إعادة النشر مع اقتباس اختياري (حتى 500 حرف)
-- =====================================================================
alter table public.post_reposts
  add column if not exists quote_body text;

alter table public.post_reposts drop constraint if exists post_reposts_quote_length_v118;
alter table public.post_reposts add constraint post_reposts_quote_length_v118
  check (quote_body is null or char_length(btrim(quote_body)) between 1 and 500);

create policy post_reposts_update_own_quote_v118 on public.post_reposts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant update (quote_body) on public.post_reposts to authenticated;

-- =====================================================================
-- 3) مشاهدات القصص: يراها صاحب القصة وحده، ولا تُسجَّل مشاهدة صاحب القصة لنفسه
-- =====================================================================
create table if not exists public.story_views (
  story_id   uuid not null references public.stories(id) on delete cascade,
  viewer_id  uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);
create index if not exists story_views_viewer_idx on public.story_views (viewer_id);

alter table public.story_views enable row level security;
revoke all on public.story_views from anon, authenticated;
grant select, insert on public.story_views to authenticated;

create policy story_views_read_owner_or_self_v118 on public.story_views
  for select to authenticated
  using (
    viewer_id = (select auth.uid())
    or exists (select 1 from public.stories s where s.id = story_views.story_id and s.user_id = (select auth.uid()))
  );

create policy story_views_insert_self_v118 on public.story_views
  for insert to authenticated
  with check (
    viewer_id = (select auth.uid())
    and exists (select 1 from public.stories s
                where s.id = story_views.story_id
                  and s.expires_at > now()
                  and s.user_id <> (select auth.uid())
                  and private.is_not_blocked(s.user_id))
  );

-- =====================================================================
-- للتراجع (لا يُنفَّذ تلقائياً):
--   drop table if exists public.story_views;
--   drop policy if exists post_reposts_update_own_quote_v118 on public.post_reposts;
--   revoke update (quote_body) on public.post_reposts from authenticated;
--   alter table public.post_reposts drop constraint if exists post_reposts_quote_length_v118;
--   alter table public.post_reposts drop column if exists quote_body;
--   drop policy if exists post_likes_update_own_reaction_v118 on public.post_likes;
--   revoke update (reaction) on public.post_likes from authenticated;
--   alter table public.post_likes drop constraint if exists post_likes_reaction_check_v118;
--   alter table public.post_likes drop column if exists reaction;
-- =====================================================================
