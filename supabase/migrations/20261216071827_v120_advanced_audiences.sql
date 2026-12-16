-- اطلعلي v120 — للمراجعة فقط. لم يُطبَّق على أي قاعدة بيانات.
-- يضيف: (1) «الأصدقاء ما عدا…» و«أصدقاء محددون»، (2) قائمة الأصدقاء المقيّدين (يرون المنشورات العامة فقط).
-- مبني على البنية المقروءة من مشروع rim-mauritania في 2026-12-15:
--   posts.visibility ∈ (public, friends, group, only_me)، والدالة private.can_read_post هي نقطة القرار الوحيدة
--   التي تستعملها سياسات posts وpost_likes وcomments وتخزين وسائط المنشورات، لذلك نغيّرها هي فقط.
-- لا شيء يتغير في سلوك المنشورات الحالية: القيم القديمة تُعامَل كما كانت، ولا يوجد أي منشور بالقيم الجديدة بعد.

-- =====================================================================
-- 1) قيمتان جديدتان للجمهور
-- =====================================================================
alter table public.posts drop constraint if exists posts_visibility_check;
alter table public.posts add constraint posts_visibility_check
  check (visibility = any (array['public','friends','friends_except','specific_friends','group','only_me']));

-- =====================================================================
-- 2) أعضاء الجمهور المحدد: مستثنون (friends_except) أو مسموح لهم (specific_friends)
-- =====================================================================
create table if not exists public.post_audience_members (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_audience_members_user_idx on public.post_audience_members (user_id);

alter table public.post_audience_members enable row level security;
revoke all on public.post_audience_members from anon, authenticated;
grant select, insert, delete on public.post_audience_members to authenticated;

-- كاتب المنشور وحده يقرأ القائمة ويغيّرها، ولا يضيف إلا أصدقاءه الحاليين، ولمنشورات شخصية فقط (ليس صفحة ولا جروب).
create policy post_audience_read_author_v120 on public.post_audience_members
  for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_audience_members.post_id and p.author_id = (select auth.uid())));

create policy post_audience_insert_author_v120 on public.post_audience_members
  for insert to authenticated
  with check (
    exists (select 1 from public.posts p
            where p.id = post_audience_members.post_id
              and p.author_id = (select auth.uid())
              and p.page_id is null and p.group_id is null)
    and private.are_friends((select auth.uid()), user_id)
  );

create policy post_audience_delete_author_v120 on public.post_audience_members
  for delete to authenticated
  using (exists (select 1 from public.posts p where p.id = post_audience_members.post_id and p.author_id = (select auth.uid())));

-- =====================================================================
-- 3) الأصدقاء المقيّدون: يبقون أصدقاء لكنهم لا يرون إلا المنشورات العامة
-- =====================================================================
create table if not exists public.friend_restrictions (
  owner_id      uuid not null references auth.users(id) on delete cascade,
  restricted_id uuid not null references auth.users(id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (owner_id, restricted_id),
  constraint friend_restrictions_no_self check (owner_id <> restricted_id)
);
create index if not exists friend_restrictions_restricted_idx on public.friend_restrictions (restricted_id);

alter table public.friend_restrictions enable row level security;
revoke all on public.friend_restrictions from anon, authenticated;
grant select, insert, delete on public.friend_restrictions to authenticated;

-- المقيَّد لا يعلم بذلك: لا يقرأ الجدول إلا صاحب القائمة.
create policy friend_restrictions_read_owner_v120 on public.friend_restrictions
  for select to authenticated using (owner_id = (select auth.uid()));

create policy friend_restrictions_insert_owner_v120 on public.friend_restrictions
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and private.are_friends((select auth.uid()), restricted_id));

create policy friend_restrictions_delete_owner_v120 on public.friend_restrictions
  for delete to authenticated using (owner_id = (select auth.uid()));

-- =====================================================================
-- 4) قرار القراءة: نسخة من التعريف الحالي مع فرعين جديدين وشرط التقييد على فرع الأصدقاء.
--    كل ما عدا ذلك مطابق حرفياً للتعريف المقروء من القاعدة.
-- =====================================================================
create or replace function private.can_read_post(target_post_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path to ''
as $function$
DECLARE
  post_row record;
  viewer uuid := (SELECT auth.uid());
  is_friend boolean;
BEGIN
  IF viewer IS NULL OR target_post_id IS NULL THEN RETURN false; END IF;
  SELECT p.id,p.author_id,p.visibility,p.status,p.page_id,p.group_id INTO post_row
  FROM public.posts p WHERE p.id=target_post_id;
  IF NOT FOUND THEN RETURN false; END IF;
  IF post_row.author_id=viewer THEN RETURN true; END IF;
  IF post_row.status<>'published' THEN RETURN false; END IF;
  IF post_row.page_id IS NOT NULL THEN
    RETURN post_row.visibility='public' AND post_row.group_id IS NULL
      AND EXISTS (SELECT 1 FROM public.pages pg WHERE pg.id=post_row.page_id AND pg.status='published');
  END IF;
  IF post_row.group_id IS NOT NULL THEN
    RETURN post_row.visibility='group' AND private.is_group_member(post_row.group_id);
  END IF;
  IF NOT private.can_view_profile(post_row.author_id) THEN RETURN false; END IF;
  IF post_row.visibility='public' THEN RETURN true; END IF;
  IF post_row.visibility IN ('friends','friends_except','specific_friends') THEN
    is_friend := private.are_friends(post_row.author_id,viewer);
    IF NOT is_friend THEN RETURN false; END IF;
    -- الصديق المقيَّد لا يرى إلا المنشورات العامة
    IF EXISTS (SELECT 1 FROM public.friend_restrictions r
               WHERE r.owner_id=post_row.author_id AND r.restricted_id=viewer) THEN RETURN false; END IF;
    IF post_row.visibility='friends' THEN RETURN true; END IF;
    IF post_row.visibility='friends_except' THEN
      RETURN NOT EXISTS (SELECT 1 FROM public.post_audience_members m
                         WHERE m.post_id=post_row.id AND m.user_id=viewer);
    END IF;
    RETURN EXISTS (SELECT 1 FROM public.post_audience_members m
                   WHERE m.post_id=post_row.id AND m.user_id=viewer);
  END IF;
  RETURN false;
END;
$function$;

-- =====================================================================
-- للتراجع (لا يُنفَّذ تلقائياً): أعد المنشورات ذات القيم الجديدة إلى only_me أولاً، ثم:
--   update public.posts set visibility='only_me' where visibility in ('friends_except','specific_friends');
--   alter table public.posts drop constraint posts_visibility_check;
--   alter table public.posts add constraint posts_visibility_check
--     check (visibility = any (array['public','friends','group','only_me']));
--   drop table if exists public.post_audience_members;
--   drop table if exists public.friend_restrictions;
--   وأعد تعريف private.can_read_post إلى نسخته السابقة (انظر migration 20261203… أو القاعدة نفسها قبل التطبيق).
-- =====================================================================
