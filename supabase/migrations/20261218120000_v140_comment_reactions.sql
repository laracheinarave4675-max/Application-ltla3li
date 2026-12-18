-- اطلعلي v140 — ست تفاعلات على التعليقات (إعجاب، حب، ضحك، دهشة، حزن، غضب).
-- لم يُطبَّق بعد على قاعدة الإنتاج: ينتظر موافقة صاحب المشروع. الواجهة تكتشف العمود وتبقى على «إعجاب» القديم قبل تطبيقه.
alter table public.comment_likes
  add column if not exists reaction text not null default 'like';

alter table public.comment_likes drop constraint if exists comment_likes_reaction_check_v140;
alter table public.comment_likes add constraint comment_likes_reaction_check_v140
  check (reaction in ('like','love','haha','wow','sad','angry'));

-- تغيير التفاعل = تحديث صفّ المستخدم نفسه فقط، وعمود التفاعل وحده.
create policy comment_likes_update_own_reaction_v140 on public.comment_likes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.comments c
                where c.id = comment_likes.comment_id and private.can_read_post(c.post_id))
  );
revoke update on public.comment_likes from authenticated;
grant update (reaction) on public.comment_likes to authenticated;
