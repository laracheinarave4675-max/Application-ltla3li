alter table public.notifications
  drop constraint if exists notifications_kind_check;

alter table public.notifications
  add constraint notifications_kind_check
  check (
    kind = any (array[
      'like'::text,
      'comment'::text,
      'friend_request'::text,
      'friend_accepted'::text,
      'group_invite'::text,
      'message'::text,
      'group_announcement'::text,
      'group_mention'::text,
      'group_join_request'::text,
      'follow'::text,
      'call'::text,
      'group_call'::text
    ])
  );
