-- Otlaaly Library v126: per-user shelves, reading progress, bookmarks, and history.
create table if not exists public.library_saved_books (
 user_id uuid not null references auth.users(id) on delete cascade,
 book_source text not null default 'internet_archive' check (book_source='internet_archive'),
 book_id text not null check (book_id ~ '^[A-Za-z0-9._-]{1,120}$'),
 title text not null check (char_length(title) between 1 and 240),
 creator text not null default '' check (char_length(creator)<=180),
 language text not null default '' check (language in ('','ar','fr','en')),
 saved boolean not null default true, updated_at timestamptz not null default now(),
 primary key(user_id,book_source,book_id)
);
create table if not exists public.library_reading_progress (
 user_id uuid not null references auth.users(id) on delete cascade,
 book_source text not null default 'internet_archive' check (book_source='internet_archive'),
 book_id text not null check (book_id ~ '^[A-Za-z0-9._-]{1,120}$'),
 title text not null check (char_length(title) between 1 and 240),
 creator text not null default '' check (char_length(creator)<=180),
 language text not null default '' check (language in ('','ar','fr','en')),
 fragment text not null check (char_length(fragment) between 1 and 180),
 updated_at timestamptz not null default now(),
 primary key(user_id,book_source,book_id)
);
create table if not exists public.library_bookmarks (
 user_id uuid not null references auth.users(id) on delete cascade,
 book_source text not null default 'internet_archive' check (book_source='internet_archive'),
 book_id text not null check (book_id ~ '^[A-Za-z0-9._-]{1,120}$'),
 fragment text not null check (char_length(fragment) between 1 and 180),
 title text not null check (char_length(title) between 1 and 240),
 creator text not null default '' check (char_length(creator)<=180),
 language text not null default '' check (language in ('','ar','fr','en')),
 note text not null default '' check (char_length(note)<=200),
 is_deleted boolean not null default false, updated_at timestamptz not null default now(),
 primary key(user_id,book_source,book_id,fragment)
);
create table if not exists public.library_reading_history (
 user_id uuid not null references auth.users(id) on delete cascade,
 book_source text not null default 'internet_archive' check (book_source='internet_archive'),
 book_id text not null check (book_id ~ '^[A-Za-z0-9._-]{1,120}$'),
 title text not null check (char_length(title) between 1 and 240),
 creator text not null default '' check (char_length(creator)<=180),
 language text not null default '' check (language in ('','ar','fr','en')),
 last_opened_at timestamptz not null default now(),
 open_count integer not null default 1 check (open_count>=1),
 updated_at timestamptz not null default now(),
 primary key(user_id,book_source,book_id)
);
create index if not exists library_reading_history_user_recent_idx on public.library_reading_history(user_id,last_opened_at desc);
create index if not exists library_bookmarks_user_recent_idx on public.library_bookmarks(user_id,updated_at desc) where is_deleted=false;
alter table public.library_saved_books enable row level security;
alter table public.library_reading_progress enable row level security;
alter table public.library_bookmarks enable row level security;
alter table public.library_reading_history enable row level security;
revoke all on public.library_saved_books,public.library_reading_progress,public.library_bookmarks,public.library_reading_history from anon,authenticated;
grant select,insert,update,delete on public.library_saved_books,public.library_reading_progress,public.library_bookmarks,public.library_reading_history to authenticated;
create policy library_saved_books_select_own_v126 on public.library_saved_books for select to authenticated using ((select auth.uid())=user_id);
create policy library_saved_books_insert_own_v126 on public.library_saved_books for insert to authenticated with check ((select auth.uid())=user_id);
create policy library_saved_books_update_own_v126 on public.library_saved_books for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy library_saved_books_delete_own_v126 on public.library_saved_books for delete to authenticated using ((select auth.uid())=user_id);
create policy library_reading_progress_select_own_v126 on public.library_reading_progress for select to authenticated using ((select auth.uid())=user_id);
create policy library_reading_progress_insert_own_v126 on public.library_reading_progress for insert to authenticated with check ((select auth.uid())=user_id);
create policy library_reading_progress_update_own_v126 on public.library_reading_progress for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy library_reading_progress_delete_own_v126 on public.library_reading_progress for delete to authenticated using ((select auth.uid())=user_id);
create policy library_bookmarks_select_own_v126 on public.library_bookmarks for select to authenticated using ((select auth.uid())=user_id);
create policy library_bookmarks_insert_own_v126 on public.library_bookmarks for insert to authenticated with check ((select auth.uid())=user_id);
create policy library_bookmarks_update_own_v126 on public.library_bookmarks for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy library_bookmarks_delete_own_v126 on public.library_bookmarks for delete to authenticated using ((select auth.uid())=user_id);
create policy library_reading_history_select_own_v126 on public.library_reading_history for select to authenticated using ((select auth.uid())=user_id);
create policy library_reading_history_insert_own_v126 on public.library_reading_history for insert to authenticated with check ((select auth.uid())=user_id);
create policy library_reading_history_update_own_v126 on public.library_reading_history for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy library_reading_history_delete_own_v126 on public.library_reading_history for delete to authenticated using ((select auth.uid())=user_id);
