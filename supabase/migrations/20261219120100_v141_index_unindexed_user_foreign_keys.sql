-- v141: فهارس للمفاتيح الأجنبية على auth.users التي كانت بلا فهرس. طُبِّق على الإنتاج يوم 2026-12-19.
create index if not exists group_announcements_author_id_idx on public.group_announcements (author_id);
create index if not exists group_event_responses_user_id_idx on public.group_event_responses (user_id);
create index if not exists group_events_created_by_idx on public.group_events (created_by);
create index if not exists group_invites_inviter_id_idx on public.group_invites (inviter_id);
create index if not exists group_join_requests_decided_by_idx on public.group_join_requests (decided_by) where decided_by is not null;
create index if not exists group_join_requests_user_id_idx on public.group_join_requests (user_id);
create index if not exists group_member_tags_user_id_idx on public.group_member_tags (user_id);
create index if not exists group_poll_votes_user_id_idx on public.group_poll_votes (user_id);
create index if not exists group_polls_created_by_idx on public.group_polls (created_by);
create index if not exists group_topics_created_by_idx on public.group_topics (created_by);
create index if not exists message_pins_pinned_by_idx on public.message_pins (pinned_by);
create index if not exists messages_deleted_by_idx on public.messages (deleted_by) where deleted_by is not null;
