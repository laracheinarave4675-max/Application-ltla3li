-- Otlaaly v110: follows, one-level comment replies, and comment likes.
create table if not exists public.user_follows (
 follower_id uuid not null references public.profiles(id) on delete cascade,
 followee_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key (follower_id, followee_id),
 constraint user_follows_no_self check (follower_id <> followee_id)
);
create index if not exists user_follows_followee_idx on public.user_follows (followee_id, created_at desc);
alter table public.user_follows enable row level security;
revoke all on public.user_follows from anon, authenticated;
grant select, insert, delete on public.user_follows to authenticated;
create policy user_follows_read_own_v110 on public.user_follows
 for select to authenticated using (follower_id=(select auth.uid()) or followee_id=(select auth.uid()));
create policy user_follows_insert_self_v110 on public.user_follows
 for insert to authenticated with check (follower_id=(select auth.uid()) and private.can_view_profile(followee_id));
create policy user_follows_delete_self_v110 on public.user_follows
 for delete to authenticated using (follower_id=(select auth.uid()));
create or replace function public.rim_follow_stats_v110(target_id uuid)
returns table(followers_count integer,following_count integer,i_follow boolean)
language sql stable security definer set search_path=''
as $$
 select
  (select count(*)::integer from public.user_follows f where f.followee_id=target_id),
  (select count(*)::integer from public.user_follows f where f.follower_id=target_id),
  exists(select 1 from public.user_follows f where f.follower_id=(select auth.uid()) and f.followee_id=target_id)
 where private.can_view_profile(target_id);
$$;
revoke all on function public.rim_follow_stats_v110(uuid) from public,anon;
grant execute on function public.rim_follow_stats_v110(uuid) to authenticated;
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check(kind=any(array[
 'like','comment','friend_request','friend_accepted','group_invite','message',
 'group_announcement','group_mention','group_join_request','follow'
]));
create or replace function private.rim_notify_follow_v110()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.follower_id is distinct from (select auth.uid()) then return new; end if;
 insert into public.notifications(recipient_id,actor_id,kind,entity_id)
 values(new.followee_id,new.follower_id,'follow',new.follower_id);
 return new;
end;
$$;
revoke all on function private.rim_notify_follow_v110() from public,anon,authenticated;
drop trigger if exists rim_notify_follow_v110 on public.user_follows;
create trigger rim_notify_follow_v110 after insert on public.user_follows
 for each row execute function private.rim_notify_follow_v110();
alter table public.comments add column if not exists parent_id uuid references public.comments(id) on delete cascade;
create index if not exists comments_parent_idx on public.comments(parent_id,created_at) where parent_id is not null;
create or replace function private.guard_comment_parent_v110()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_post uuid; v_parent uuid;
begin
 if tg_op='UPDATE' then
  if new.parent_id is distinct from old.parent_id or new.post_id is distinct from old.post_id then
   raise exception 'comment parent cannot change' using errcode='23514';
  end if;
  return new;
 end if;
 if new.parent_id is null then return new; end if;
 select c.post_id,c.parent_id into v_post,v_parent from public.comments c where c.id=new.parent_id;
 if not found or v_post is distinct from new.post_id then
  raise exception 'invalid comment parent' using errcode='23514';
 end if;
 if v_parent is not null then new.parent_id:=v_parent; end if;
 return new;
end;
$$;
revoke all on function private.guard_comment_parent_v110() from public,anon,authenticated;
drop trigger if exists comments_guard_parent_v110 on public.comments;
create trigger comments_guard_parent_v110 before insert or update on public.comments
 for each row execute function private.guard_comment_parent_v110();
create table if not exists public.comment_likes(
 comment_id uuid not null references public.comments(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(comment_id,user_id)
);
create index if not exists comment_likes_user_idx on public.comment_likes(user_id);
alter table public.comment_likes enable row level security;
revoke all on public.comment_likes from anon,authenticated;
grant select,insert,delete on public.comment_likes to authenticated;
create policy comment_likes_read_visible_v110 on public.comment_likes
 for select to authenticated using(exists(select 1 from public.comments c where c.id=comment_likes.comment_id and private.can_read_post(c.post_id)));
create policy comment_likes_insert_self_v110 on public.comment_likes
 for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.comments c where c.id=comment_likes.comment_id and private.can_read_post(c.post_id)));
create policy comment_likes_delete_self_v110 on public.comment_likes
 for delete to authenticated using(user_id=(select auth.uid()));
