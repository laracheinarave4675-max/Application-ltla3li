-- PRODUCTION SCHEMA REFERENCE SNAPSHOT
-- Generated from project rim-mauritania on 2026-12-02.
-- Baseline/reference only: this is not an incremental migration.
-- Apply ONLY to a new Supabase project with standard auth/storage schemas present.
-- Do not apply to the live project. Contains no user data, Storage bucket definitions,
-- Auth settings, Edge Function secrets, or managed Supabase internals.
-- Bucket settings and target-project requirements are documented in supabase/schema/README.md.
-- Review extension availability and validate on a disposable project before relying on restore.
-- Object coverage after v102: 42 public/private tables, 56 functions, 25 user-defined triggers,
-- 143 public/private/storage RLS policies. Counts reflect the live source project on 2026-12-02.
--
CREATE SCHEMA IF NOT EXISTS private;

CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE EXTENSION IF NOT EXISTS plpgsql;

CREATE EXTENSION IF NOT EXISTS supabase_vault;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS private.auth_rate_limits (
  key_hash text NOT NULL,
  window_started_at timestamp with time zone NOT NULL,
  attempt_count integer NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  CONSTRAINT auth_rate_limits_attempt_count_check CHECK (attempt_count > 0),
  CONSTRAINT auth_rate_limits_key_hash_check CHECK (key_hash ~ '^[a-f0-9]{64}$'::text),
  CONSTRAINT auth_rate_limits_pkey PRIMARY KEY (key_hash)
);

CREATE TABLE IF NOT EXISTS public.account_preferences (
  user_id uuid NOT NULL,
  profile_visibility text DEFAULT 'public'::text NOT NULL,
  allow_friend_requests boolean DEFAULT true NOT NULL,
  notify_likes boolean DEFAULT true NOT NULL,
  notify_comments boolean DEFAULT true NOT NULL,
  notify_friend_requests boolean DEFAULT true NOT NULL,
  notify_messages boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  show_age boolean DEFAULT false NOT NULL,
  show_gender boolean DEFAULT false NOT NULL,
  show_city boolean DEFAULT false NOT NULL,
  show_birth_date boolean DEFAULT false NOT NULL,
  search_discoverable boolean DEFAULT false NOT NULL,
  CONSTRAINT account_preferences_pkey PRIMARY KEY (user_id),
  CONSTRAINT account_preferences_profile_visibility_check CHECK (profile_visibility = ANY (ARRAY['public'::text, 'friends'::text, 'private'::text]))
);

CREATE TABLE IF NOT EXISTS public.account_private (
  user_id uuid NOT NULL,
  phone_e164 text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT account_private_phone_e164_check CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'::text),
  CONSTRAINT account_private_pkey PRIMARY KEY (user_id)
);

CREATE TABLE IF NOT EXISTS public.account_recovery_codes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  code_hash text NOT NULL,
  used_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT account_recovery_codes_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.call_sessions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  conversation_id uuid NOT NULL,
  caller_id uuid NOT NULL,
  callee_id uuid NOT NULL,
  call_type text NOT NULL,
  status text DEFAULT 'ringing'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  answered_at timestamp with time zone,
  ended_at timestamp with time zone,
  ended_by uuid,
  duration_seconds integer DEFAULT 0 NOT NULL,
  call_message_id uuid,
  CONSTRAINT call_sessions_call_type_check CHECK (call_type = ANY (ARRAY['audio'::text, 'video'::text])),
  CONSTRAINT call_sessions_distinct_users CHECK (caller_id <> callee_id),
  CONSTRAINT call_sessions_duration_seconds_check CHECK (duration_seconds >= 0 AND duration_seconds <= 86400),
  CONSTRAINT call_sessions_pkey PRIMARY KEY (id),
  CONSTRAINT call_sessions_status_check CHECK (status = ANY (ARRAY['ringing'::text, 'accepted'::text, 'rejected'::text, 'missed'::text, 'ended'::text, 'failed'::text]))
);

CREATE TABLE IF NOT EXISTS public.call_signals (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  call_session_id uuid NOT NULL,
  from_user_id uuid NOT NULL,
  to_user_id uuid NOT NULL,
  signal_type text NOT NULL,
  payload jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT call_signals_distinct_users CHECK (from_user_id <> to_user_id),
  CONSTRAINT call_signals_payload_size CHECK (octet_length(payload::text) <= 65536),
  CONSTRAINT call_signals_pkey PRIMARY KEY (id),
  CONSTRAINT call_signals_signal_type_check CHECK (signal_type = ANY (ARRAY['offer'::text, 'answer'::text, 'ice'::text, 'reject'::text, 'hangup'::text]))
);

CREATE TABLE IF NOT EXISTS public.chat_activity (
  conversation_id uuid NOT NULL,
  user_id uuid NOT NULL,
  activity_type text NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT chat_activity_activity_type_check CHECK (activity_type = ANY (ARRAY['typing'::text, 'recording'::text])),
  CONSTRAINT chat_activity_pkey PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.comments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  post_id uuid NOT NULL,
  author_id uuid NOT NULL,
  body text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  edited_at timestamp with time zone,
  CONSTRAINT comments_body_check CHECK (char_length(body) >= 1 AND char_length(body) <= 2000),
  CONSTRAINT comments_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id uuid NOT NULL,
  user_id uuid NOT NULL,
  joined_at timestamp with time zone DEFAULT now() NOT NULL,
  last_read_at timestamp with time zone,
  CONSTRAINT conversation_members_pkey PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.conversation_preferences (
  conversation_id uuid NOT NULL,
  user_id uuid NOT NULL,
  show_read_receipts boolean DEFAULT true NOT NULL,
  show_composing boolean DEFAULT true NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT conversation_preferences_pkey PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.conversation_read_state (
  conversation_id uuid NOT NULL,
  user_id uuid NOT NULL,
  last_read_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT conversation_read_state_pkey PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  created_by uuid NOT NULL,
  is_group boolean DEFAULT false NOT NULL,
  title text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  group_id uuid,
  CONSTRAINT conversations_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.friend_requests (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  sender_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  status text DEFAULT 'pending'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT friend_requests_no_self CHECK (sender_id <> recipient_id),
  CONSTRAINT friend_requests_pkey PRIMARY KEY (id),
  CONSTRAINT friend_requests_status_check CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text]))
);

CREATE TABLE IF NOT EXISTS public.group_members (
  group_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text DEFAULT 'member'::text NOT NULL,
  joined_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT group_members_pkey PRIMARY KEY (group_id, user_id),
  CONSTRAINT group_members_role_check CHECK (role = ANY (ARRAY['member'::text, 'moderator'::text, 'owner'::text]))
);

CREATE TABLE IF NOT EXISTS public.groups (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  description text DEFAULT ''::text NOT NULL,
  city text,
  category text DEFAULT 'عام'::text NOT NULL,
  created_by uuid NOT NULL,
  visibility text DEFAULT 'public'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  avatar_path text,
  cover_path text,
  edited_at timestamp with time zone,
  CONSTRAINT groups_description_check CHECK (char_length(description) <= 500),
  CONSTRAINT groups_name_check CHECK (char_length(name) >= 2 AND char_length(name) <= 70),
  CONSTRAINT groups_pkey PRIMARY KEY (id),
  CONSTRAINT groups_visibility_check CHECK (visibility = ANY (ARRAY['public'::text, 'private'::text]))
);

CREATE TABLE IF NOT EXISTS public.library_documents (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  title text NOT NULL,
  file_path text NOT NULL,
  file_size_bytes bigint NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT library_documents_file_path_key UNIQUE (file_path),
  CONSTRAINT library_documents_file_size_bytes_check CHECK (file_size_bytes >= 1 AND file_size_bytes <= 10485760),
  CONSTRAINT library_documents_pkey PRIMARY KEY (id),
  CONSTRAINT library_documents_title_check CHECK (char_length(title) >= 1 AND char_length(title) <= 160)
);

CREATE TABLE IF NOT EXISTS public.message_reactions (
  message_id uuid NOT NULL,
  user_id uuid NOT NULL,
  emoji text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT message_reactions_emoji_check CHECK (emoji = ANY (ARRAY['❤️'::text, '😂'::text, '😮'::text, '😢'::text, '😡'::text, '👍'::text])),
  CONSTRAINT message_reactions_pkey PRIMARY KEY (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.message_reads (
  message_id uuid NOT NULL,
  reader_id uuid NOT NULL,
  read_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT message_reads_pkey PRIMARY KEY (message_id, reader_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  conversation_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  body text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  attachment_path text,
  attachment_type text,
  edited_at timestamp with time zone,
  reply_to_id uuid,
  audio_duration_seconds integer,
  call_session_id uuid,
  CONSTRAINT messages_attachment_type_check CHECK (attachment_type IS NULL OR (attachment_type = ANY (ARRAY['image'::text, 'video'::text, 'audio'::text, 'file'::text, 'call'::text]))),
  CONSTRAINT messages_audio_duration_seconds_check CHECK (audio_duration_seconds IS NULL OR audio_duration_seconds >= 1 AND audio_duration_seconds <= 1800),
  CONSTRAINT messages_body_check CHECK (char_length(body) >= 1 AND char_length(body) <= 5000),
  CONSTRAINT messages_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  recipient_id uuid NOT NULL,
  actor_id uuid,
  kind text NOT NULL,
  entity_id uuid,
  read_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT notifications_kind_check CHECK (kind = ANY (ARRAY['like'::text, 'comment'::text, 'friend_request'::text, 'friend_accepted'::text, 'group_invite'::text, 'message'::text])),
  CONSTRAINT notifications_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  provider text NOT NULL,
  provider_reference text,
  amount_mru numeric(14,2) NOT NULL,
  purpose text NOT NULL,
  status text DEFAULT 'pending'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  confirmed_at timestamp with time zone,
  CONSTRAINT payment_transactions_amount_mru_check CHECK (amount_mru > 0::numeric),
  CONSTRAINT payment_transactions_pkey PRIMARY KEY (id),
  CONSTRAINT payment_transactions_provider_check CHECK (provider = ANY (ARRAY['bankily'::text, 'sedad'::text, 'other'::text])),
  CONSTRAINT payment_transactions_provider_reference_key UNIQUE (provider_reference),
  CONSTRAINT payment_transactions_status_check CHECK (status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'failed'::text, 'refunded'::text]))
);

CREATE TABLE IF NOT EXISTS public.places (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  submitted_by uuid,
  name text NOT NULL,
  category text NOT NULL,
  city text NOT NULL,
  address_text text,
  phone text,
  description text,
  verification_status text DEFAULT 'pending'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  edited_at timestamp with time zone,
  CONSTRAINT places_description_check CHECK (description IS NULL OR char_length(description) <= 1000),
  CONSTRAINT places_name_check CHECK (char_length(name) >= 2 AND char_length(name) <= 100),
  CONSTRAINT places_pkey PRIMARY KEY (id),
  CONSTRAINT places_verification_status_check CHECK (verification_status = ANY (ARRAY['pending'::text, 'verified'::text, 'rejected'::text]))
);

CREATE TABLE IF NOT EXISTS public.post_likes (
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT post_likes_pkey PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.post_media (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  post_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  media_path text NOT NULL,
  media_type text NOT NULL,
  mime_type text NOT NULL,
  file_size_bytes bigint NOT NULL,
  "position" smallint DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT post_media_file_size_bytes_check CHECK (file_size_bytes > 0 AND file_size_bytes <= 26214400),
  CONSTRAINT post_media_media_path_key UNIQUE (media_path),
  CONSTRAINT post_media_media_type_check CHECK (media_type = ANY (ARRAY['image'::text, 'video'::text])),
  CONSTRAINT post_media_mime_type_check CHECK (mime_type = ANY (ARRAY['image/jpeg'::text, 'image/png'::text, 'image/webp'::text, 'video/mp4'::text, 'video/webm'::text])),
  CONSTRAINT post_media_mime_type_matches CHECK (media_type = 'image'::text AND (mime_type = ANY (ARRAY['image/jpeg'::text, 'image/png'::text, 'image/webp'::text])) AND file_size_bytes <= 4194304 OR media_type = 'video'::text AND (mime_type = ANY (ARRAY['video/mp4'::text, 'video/webm'::text])) AND file_size_bytes <= 26214400),
  CONSTRAINT post_media_pkey PRIMARY KEY (id),
  CONSTRAINT post_media_position_check CHECK ("position" >= 0 AND "position" <= 4),
  CONSTRAINT post_media_unique_position UNIQUE (post_id, "position")
);

CREATE TABLE IF NOT EXISTS public.posts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  author_id uuid NOT NULL,
  body text DEFAULT ''::text NOT NULL,
  image_path text,
  city text,
  visibility text DEFAULT 'public'::text NOT NULL,
  status text DEFAULT 'published'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  primary_media_path text,
  primary_media_type text,
  edited_at timestamp with time zone,
  CONSTRAINT posts_body_check CHECK (char_length(body) <= 5000),
  CONSTRAINT posts_has_content_check CHECK (char_length(TRIM(BOTH FROM body)) > 0 OR image_path IS NOT NULL OR primary_media_path IS NOT NULL AND primary_media_type IS NOT NULL),
  CONSTRAINT posts_pkey PRIMARY KEY (id),
  CONSTRAINT posts_primary_media_type_check CHECK (primary_media_type IS NULL OR (primary_media_type = ANY (ARRAY['image'::text, 'video'::text]))),
  CONSTRAINT posts_status_check CHECK (status = ANY (ARRAY['published'::text, 'hidden'::text, 'removed'::text])),
  CONSTRAINT posts_visibility_check CHECK (visibility = ANY (ARRAY['public'::text, 'friends'::text, 'group'::text]))
);

CREATE TABLE IF NOT EXISTS public.product_favorites (
  user_id uuid NOT NULL,
  product_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT product_favorites_pkey PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  seller_id uuid NOT NULL,
  title text NOT NULL,
  description text DEFAULT ''::text NOT NULL,
  category text NOT NULL,
  price_mru numeric(14,2),
  city text NOT NULL,
  image_path text,
  status text DEFAULT 'draft'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  edited_at timestamp with time zone,
  CONSTRAINT products_description_check CHECK (char_length(description) <= 1500),
  CONSTRAINT products_pkey PRIMARY KEY (id),
  CONSTRAINT products_price_mru_check CHECK (price_mru IS NULL OR price_mru >= 0::numeric),
  CONSTRAINT products_status_check CHECK (status = ANY (ARRAY['draft'::text, 'active'::text, 'paused'::text, 'sold'::text, 'removed'::text])),
  CONSTRAINT products_title_check CHECK (char_length(title) >= 2 AND char_length(title) <= 100)
);

CREATE TABLE IF NOT EXISTS public.profile_private_details (
  user_id uuid NOT NULL,
  birth_date date,
  gender text DEFAULT 'prefer_not_to_say'::text NOT NULL,
  city text DEFAULT 'غير محددة'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT profile_private_details_gender_check CHECK (gender = ANY (ARRAY['male'::text, 'female'::text, 'other'::text, 'prefer_not_to_say'::text])),
  CONSTRAINT profile_private_details_pkey PRIMARY KEY (user_id)
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid NOT NULL,
  display_name text DEFAULT 'عضو اطلعلي'::text NOT NULL,
  city text DEFAULT 'نواكشوط'::text NOT NULL,
  bio text DEFAULT ''::text NOT NULL,
  avatar_path text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  username text,
  cover_path text,
  CONSTRAINT profiles_bio_check CHECK (char_length(bio) <= 180),
  CONSTRAINT profiles_city_check CHECK (char_length(city) >= 1 AND char_length(city) <= 60),
  CONSTRAINT profiles_display_name_check CHECK (char_length(display_name) >= 1 AND char_length(display_name) <= 48),
  CONSTRAINT profiles_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  reporter_id uuid NOT NULL,
  target_type text NOT NULL,
  target_id uuid NOT NULL,
  reason text NOT NULL,
  status text DEFAULT 'open'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  CONSTRAINT reports_pkey PRIMARY KEY (id),
  CONSTRAINT reports_reason_check CHECK (char_length(reason) >= 3 AND char_length(reason) <= 500),
  CONSTRAINT reports_status_check CHECK (status = ANY (ARRAY['open'::text, 'reviewing'::text, 'resolved'::text, 'dismissed'::text])),
  CONSTRAINT reports_target_type_check CHECK (target_type = ANY (ARRAY['post'::text, 'comment'::text, 'profile'::text, 'product'::text, 'place'::text, 'message'::text, 'group'::text]))
);

CREATE TABLE IF NOT EXISTS public.saved_posts (
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT saved_posts_pkey PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.stories (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  body text DEFAULT ''::text NOT NULL,
  media_path text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  expires_at timestamp with time zone DEFAULT (now() + '24:00:00'::interval) NOT NULL,
  CONSTRAINT stories_body_length CHECK (char_length(body) <= 500),
  CONSTRAINT stories_expiry_window CHECK (expires_at > created_at AND expires_at <= (created_at + '24:00:00'::interval)),
  CONSTRAINT stories_has_content CHECK (char_length(btrim(body)) > 0 OR media_path IS NOT NULL),
  CONSTRAINT stories_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id uuid NOT NULL,
  blocked_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT user_blocks_check CHECK (blocker_id <> blocked_id),
  CONSTRAINT user_blocks_no_self CHECK (blocker_id <> blocked_id),
  CONSTRAINT user_blocks_pkey PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE IF NOT EXISTS public.user_presence (
  user_id uuid NOT NULL,
  last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
  show_activity boolean DEFAULT true NOT NULL,
  CONSTRAINT user_presence_pkey PRIMARY KEY (user_id)
);

ALTER TABLE ONLY public.account_preferences ADD CONSTRAINT account_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.account_private ADD CONSTRAINT account_private_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.account_recovery_codes ADD CONSTRAINT account_recovery_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.call_sessions ADD CONSTRAINT call_sessions_call_message_id_fkey FOREIGN KEY (call_message_id) REFERENCES messages(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.call_sessions ADD CONSTRAINT call_sessions_callee_id_fkey FOREIGN KEY (callee_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.call_sessions ADD CONSTRAINT call_sessions_caller_id_fkey FOREIGN KEY (caller_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.call_sessions ADD CONSTRAINT call_sessions_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.call_sessions ADD CONSTRAINT call_sessions_ended_by_fkey FOREIGN KEY (ended_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.call_signals ADD CONSTRAINT call_signals_call_session_id_fkey FOREIGN KEY (call_session_id) REFERENCES call_sessions(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.call_signals ADD CONSTRAINT call_signals_from_user_id_fkey FOREIGN KEY (from_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.call_signals ADD CONSTRAINT call_signals_to_user_id_fkey FOREIGN KEY (to_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.chat_activity ADD CONSTRAINT chat_activity_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.chat_activity ADD CONSTRAINT chat_activity_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.comments ADD CONSTRAINT comments_author_id_fkey FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.comments ADD CONSTRAINT comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.conversation_members ADD CONSTRAINT conversation_members_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.conversation_members ADD CONSTRAINT conversation_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.conversation_preferences ADD CONSTRAINT conversation_preferences_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.conversation_preferences ADD CONSTRAINT conversation_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.conversation_read_state ADD CONSTRAINT conversation_read_state_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.conversation_read_state ADD CONSTRAINT conversation_read_state_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.conversations ADD CONSTRAINT conversations_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);

ALTER TABLE ONLY public.conversations ADD CONSTRAINT conversations_group_id_fkey FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.friend_requests ADD CONSTRAINT friend_requests_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.friend_requests ADD CONSTRAINT friend_requests_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.group_members ADD CONSTRAINT group_members_group_id_fkey FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.group_members ADD CONSTRAINT group_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.groups ADD CONSTRAINT groups_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);

ALTER TABLE ONLY public.library_documents ADD CONSTRAINT library_documents_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.message_reactions ADD CONSTRAINT message_reactions_message_id_fkey FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.message_reactions ADD CONSTRAINT message_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.message_reads ADD CONSTRAINT message_reads_message_id_fkey FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.message_reads ADD CONSTRAINT message_reads_reader_id_fkey FOREIGN KEY (reader_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.messages ADD CONSTRAINT messages_call_session_id_fkey FOREIGN KEY (call_session_id) REFERENCES call_sessions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.messages ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.messages ADD CONSTRAINT messages_reply_to_id_fkey FOREIGN KEY (reply_to_id) REFERENCES messages(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.messages ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payment_transactions ADD CONSTRAINT payment_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.places ADD CONSTRAINT places_submitted_by_fkey FOREIGN KEY (submitted_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.post_likes ADD CONSTRAINT post_likes_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.post_likes ADD CONSTRAINT post_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.post_media ADD CONSTRAINT post_media_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.post_media ADD CONSTRAINT post_media_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.posts ADD CONSTRAINT posts_author_id_fkey FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_favorites ADD CONSTRAINT product_favorites_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_favorites ADD CONSTRAINT product_favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.products ADD CONSTRAINT products_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.profile_private_details ADD CONSTRAINT profile_private_details_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.reports ADD CONSTRAINT reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.reports ADD CONSTRAINT reports_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.saved_posts ADD CONSTRAINT saved_posts_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.saved_posts ADD CONSTRAINT saved_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.stories ADD CONSTRAINT stories_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.user_blocks ADD CONSTRAINT user_blocks_blocked_id_fkey FOREIGN KEY (blocked_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.user_blocks ADD CONSTRAINT user_blocks_blocker_id_fkey FOREIGN KEY (blocker_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.user_presence ADD CONSTRAINT user_presence_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION private.account_preferences_after_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform private.sync_profile_public_city(new.user_id);
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.are_friends(a uuid, b uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select a is not null and b is not null and a <> b
     and exists (
       select 1 from public.friend_requests fr
       where fr.status = 'accepted'
         and ((fr.sender_id = a and fr.recipient_id = b)
           or (fr.sender_id = b and fr.recipient_id = a))
     )
     and private.is_not_blocked(case when a = (select auth.uid()) then b else a end);
$function$
;

CREATE OR REPLACE FUNCTION private.are_friends(target_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT private.is_not_blocked(target_id)
     AND EXISTS (
       SELECT 1
       FROM public.friend_requests AS f
       WHERE f.status = 'accepted'
         AND (
           (f.sender_id = (SELECT auth.uid()) AND f.recipient_id = target_id)
           OR (f.recipient_id = (SELECT auth.uid()) AND f.sender_id = target_id)
         )
     );
$function$
;

CREATE OR REPLACE FUNCTION private.bootstrap_profile_privacy()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.profile_private_details(user_id,city)
  values(new.id,coalesce(nullif(btrim(new.city),''),'غير محددة'))
  on conflict(user_id) do nothing;

  insert into public.account_preferences(
    user_id,profile_visibility,allow_friend_requests,
    show_age,show_gender,show_city
  )
  values(new.id,'friends',true,false,false,false)
  on conflict(user_id) do nothing;

  update public.profiles set city='موريتانيا'
  where id=new.id and city is distinct from 'موريتانيا';

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.can_send_friend_request(target_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    (select auth.uid()) is not null
    and target_id is not null
    and target_id <> (select auth.uid())
    and private.is_not_blocked(target_id)
    and coalesce((select ap.allow_friend_requests from public.account_preferences ap where ap.user_id=target_id),true)
    and not (
      coalesce((
        select private.profile_age_years(d.birth_date)
        from public.profile_private_details d
        where d.user_id=(select auth.uid())
      ),18) >= 18
      and coalesce((
        select private.profile_age_years(d.birth_date)
        from public.profile_private_details d
        where d.user_id=target_id
      ),0) < 18
    )
    and not exists (
      select 1 from public.friend_requests fr
      where fr.status in ('pending','accepted')
        and (
          (fr.sender_id=(select auth.uid()) and fr.recipient_id=target_id)
          or (fr.sender_id=target_id and fr.recipient_id=(select auth.uid()))
        )
    );
$function$
;

CREATE OR REPLACE FUNCTION private.can_view_chat_activity(p_conversation_id uuid, p_actor_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
  select auth.uid() is not null
    and p_actor_id <> auth.uid()
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id=p_conversation_id and cm.user_id=auth.uid()
    )
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id=p_conversation_id and cm.user_id=p_actor_id
    )
    and private.chat_preference_enabled(p_conversation_id,auth.uid(),'show_composing')
    and private.chat_preference_enabled(p_conversation_id,p_actor_id,'show_composing');
$function$
;

CREATE OR REPLACE FUNCTION private.can_view_message_read_receipt(p_message_id uuid, p_reader_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
  select auth.uid() is not null
    and p_reader_id <> auth.uid()
    and exists (
      select 1
      from public.messages m
      where m.id=p_message_id
        and m.sender_id=auth.uid()
        and private.chat_preference_enabled(m.conversation_id,auth.uid(),'show_read_receipts')
        and private.chat_preference_enabled(m.conversation_id,p_reader_id,'show_read_receipts')
        and exists (
          select 1 from public.conversation_members cm
          where cm.conversation_id=m.conversation_id and cm.user_id=p_reader_id
        )
    );
$function$
;

CREATE OR REPLACE FUNCTION private.can_view_presence(p_target_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
  select auth.uid() is not null
    and p_target_id is not null
    and coalesce((select up.show_activity from public.user_presence up where up.user_id=auth.uid()),true)
    and coalesce((select target.show_activity from public.user_presence target where target.user_id=p_target_id),true);
$function$
;

CREATE OR REPLACE FUNCTION private.can_view_profile(target_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_visibility text;
  v_birth_date date;
  v_age integer;
begin
  if target_id is null or (select auth.uid()) is null then return false; end if;
  if target_id = (select auth.uid()) then return true; end if;
  if not private.is_not_blocked(target_id) then return false; end if;

  select d.birth_date into v_birth_date
  from public.profile_private_details d where d.user_id=target_id;
  v_age := private.profile_age_years(v_birth_date);

  -- Unknown-age and under-18 profiles are visible only to existing friends.
  if v_age is null or v_age < 18 then
    return private.are_friends(target_id,(select auth.uid()));
  end if;

  select ap.profile_visibility into v_visibility
  from public.account_preferences ap where ap.user_id=target_id;
  v_visibility := coalesce(v_visibility,'public');
  if v_visibility='public' then return true; end if;
  if v_visibility='friends' then
    return private.are_friends(target_id,(select auth.uid()));
  end if;
  return false;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.chat_preference_enabled(p_conversation_id uuid, p_user_id uuid, p_flag text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
  select case p_flag
    when 'show_read_receipts' then coalesce((
      select cp.show_read_receipts from public.conversation_preferences cp
      where cp.conversation_id=p_conversation_id and cp.user_id=p_user_id
    ),true)
    when 'show_composing' then coalesce((
      select cp.show_composing from public.conversation_preferences cp
      where cp.conversation_id=p_conversation_id and cp.user_id=p_user_id
    ),true)
    else false
  end;
$function$
;

CREATE OR REPLACE FUNCTION private.enforce_account_preferences_age()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_birth_date date; v_age integer;
begin
  select d.birth_date into v_birth_date
  from public.profile_private_details d
  where d.user_id=new.user_id;
  v_age := private.profile_age_years(v_birth_date);
  -- Teen accounts stay friends-only, but can still choose which details are shown to accepted friends.
  if v_age is null or v_age < 18 then
    new.profile_visibility := 'friends';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.enforce_post_media_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.post_id::text, 0));

  if new.media_type = 'video' then
    if exists (
      select 1 from public.post_media
      where post_id = new.post_id and media_type = 'video'
    ) then
      raise exception 'A post may contain only one video.'
        using errcode = '23514';
    end if;
  elsif new.media_type = 'image' then
    if (
      select count(*) from public.post_media
      where post_id = new.post_id and media_type = 'image'
    ) >= 4 then
      raise exception 'A post may contain at most four images.'
        using errcode = '23514';
    end if;
  end if;

  if split_part(new.media_path, '/', 2) <> new.post_id::text then
    raise exception 'Post media path must be scoped to its parent post.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.get_visible_profile_demographics_internal(target_id uuid)
 RETURNS TABLE(age integer, gender text, birth_date date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    case when coalesce(ap.show_age,false) then private.profile_age_years(d.birth_date) end,
    case when coalesce(ap.show_gender,false)
      then case d.gender when 'male' then 'ذكر' when 'female' then 'أنثى' when 'other' then 'آخر' else null end end,
    case when coalesce(ap.show_birth_date,false) then d.birth_date end
  from public.profile_private_details d
  left join public.account_preferences ap on ap.user_id=d.user_id
  where d.user_id=target_id
    and (select auth.uid()) is not null
    and private.can_view_profile(target_id);
$function$
;

CREATE OR REPLACE FUNCTION private.guard_call_session_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
begin
  if new.conversation_id<>old.conversation_id
     or new.caller_id<>old.caller_id
     or new.callee_id<>old.callee_id
     or new.call_type<>old.call_type
     or new.created_at<>old.created_at then
    raise exception 'Call participants and type are immutable';
  end if;
  if old.status in ('ended','rejected','missed','failed') and new.status<>old.status then
    raise exception 'Finished call status cannot be changed';
  end if;
  if old.status='ringing' and new.status not in ('ringing','accepted','rejected','missed','failed','ended') then
    raise exception 'Invalid call status transition';
  end if;
  if old.status='accepted' and new.status not in ('accepted','ended','failed') then
    raise exception 'Invalid call status transition';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.guard_friend_request_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_user uuid := (select auth.uid());
begin
  if new.sender_id is distinct from old.sender_id
     or new.recipient_id is distinct from old.recipient_id then
    raise exception 'Friend request participants cannot be changed' using errcode = '42501';
  end if;

  if old.status <> 'pending' then
    raise exception 'Only pending friend requests can be changed' using errcode = '42501';
  end if;

  if v_user = old.sender_id then
    if new.status <> 'cancelled' then
      raise exception 'The sender may only cancel a pending request' using errcode = '42501';
    end if;
  elsif v_user = old.recipient_id then
    if new.status not in ('accepted','declined') then
      raise exception 'The recipient may only accept or decline a pending request' using errcode = '42501';
    end if;
  else
    raise exception 'Only participants may change a friend request' using errcode = '42501';
  end if;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.guard_friend_request_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.recipient_id IS DISTINCT FROM OLD.recipient_id THEN
    RAISE EXCEPTION 'Friend request participants cannot be changed';
  END IF;

  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending friend requests can be updated';
  END IF;

  IF (SELECT auth.uid()) = OLD.recipient_id
     AND NEW.status IN ('accepted', 'declined') THEN
    RETURN NEW;
  END IF;

  IF (SELECT auth.uid()) = OLD.sender_id
     AND NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Not allowed to change this friend request';
END;
$function$
;

CREATE OR REPLACE FUNCTION private.is_conversation_creator(target_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.conversations AS c
       WHERE c.id = target_id
         AND c.created_by = (SELECT auth.uid())
     );
$function$
;

CREATE OR REPLACE FUNCTION private.is_conversation_member(target_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.conversation_members AS m
       WHERE m.conversation_id = target_id
         AND m.user_id = (SELECT auth.uid())
     )
     AND NOT EXISTS (
       SELECT 1
       FROM public.conversation_members AS peer
       JOIN public.user_blocks AS b
         ON (
           (b.blocker_id = (SELECT auth.uid()) AND b.blocked_id = peer.user_id)
           OR (b.blocker_id = peer.user_id AND b.blocked_id = (SELECT auth.uid()))
         )
       WHERE peer.conversation_id = target_id
         AND peer.user_id <> (SELECT auth.uid())
     );
$function$
;

CREATE OR REPLACE FUNCTION private.is_group_chat_member(target_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.conversations c
    join public.group_members gm on gm.group_id = c.group_id
    where c.id = target_id
      and c.group_id is not null
      and gm.user_id = (select auth.uid())
  );
$function$
;

CREATE OR REPLACE FUNCTION private.is_group_chat_member_for_user(target_id uuid, target_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.conversations c
    join public.group_members gm on gm.group_id = c.group_id
    where c.id = target_id
      and c.group_id is not null
      and gm.user_id = target_user
  );
$function$
;

CREATE OR REPLACE FUNCTION private.is_not_blocked(target_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND target_id IS NOT NULL
     AND target_id <> (SELECT auth.uid())
     AND NOT EXISTS (
       SELECT 1
       FROM public.user_blocks AS b
       WHERE (b.blocker_id = (SELECT auth.uid()) AND b.blocked_id = target_id)
          OR (b.blocker_id = target_id AND b.blocked_id = (SELECT auth.uid()))
     );
$function$
;

CREATE OR REPLACE FUNCTION private.normalize_profile_username()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.username is null or pg_catalog.btrim(new.username) = '' then
    new.username := null;
  else
    new.username := pg_catalog.lower(pg_catalog.btrim(new.username));
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.notify_rim_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_recipient uuid;
  v_actor uuid;
  v_kind text;
  v_entity uuid;
  v_member record;
  v_enabled boolean;
begin
  if tg_table_name = 'post_likes' then
    if new.user_id is distinct from (select auth.uid()) then return new; end if;
    select p.author_id into v_recipient from public.posts p where p.id = new.post_id;
    v_actor := new.user_id; v_kind := 'like'; v_entity := new.post_id;
    v_enabled := true;
    select coalesce(ap.notify_likes,true) into v_enabled
      from public.account_preferences ap where ap.user_id=v_recipient;

  elsif tg_table_name = 'comments' then
    if new.author_id is distinct from (select auth.uid()) then return new; end if;
    select p.author_id into v_recipient from public.posts p where p.id = new.post_id;
    v_actor := new.author_id; v_kind := 'comment'; v_entity := new.post_id;
    v_enabled := true;
    select coalesce(ap.notify_comments,true) into v_enabled
      from public.account_preferences ap where ap.user_id=v_recipient;

  elsif tg_table_name = 'friend_requests' then
    if tg_op = 'INSERT' then
      if new.sender_id is distinct from (select auth.uid()) or new.status <> 'pending' then return new; end if;
      v_recipient := new.recipient_id; v_actor := new.sender_id; v_kind := 'friend_request'; v_entity := new.id;
    elsif tg_op = 'UPDATE' then
      if new.status <> 'accepted' or old.status = 'accepted'
         or new.recipient_id is distinct from (select auth.uid()) then return new; end if;
      v_recipient := new.sender_id; v_actor := new.recipient_id; v_kind := 'friend_accepted'; v_entity := new.id;
    end if;
    v_enabled := true;
    select coalesce(ap.notify_friend_requests,true) into v_enabled
      from public.account_preferences ap where ap.user_id=v_recipient;

  elsif tg_table_name = 'messages' then
    if new.sender_id is distinct from (select auth.uid()) then return new; end if;
    for v_member in
      select cm.user_id
      from public.conversation_members cm
      where cm.conversation_id = new.conversation_id
        and cm.user_id <> new.sender_id
    loop
      v_enabled := true;
      select coalesce(ap.notify_messages,true) into v_enabled
        from public.account_preferences ap where ap.user_id=v_member.user_id;
      if coalesce(v_enabled,true) then
        insert into public.notifications(recipient_id, actor_id, kind, entity_id)
        values (v_member.user_id, new.sender_id, 'message', new.conversation_id);
      end if;
    end loop;
    return new;
  end if;

  if v_recipient is not null and v_actor is not null
     and v_recipient <> v_actor and coalesce(v_enabled,true) then
    insert into public.notifications(recipient_id, actor_id, kind, entity_id)
    values (v_recipient, v_actor, v_kind, v_entity);
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.prevent_birth_date_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if old.birth_date is not null and new.birth_date is distinct from old.birth_date then
    raise exception 'تغيير تاريخ الميلاد يتطلب مراجعة الدعم.';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.profile_age_years(p_birth_date date)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case when p_birth_date is null then null
    else extract(year from age(current_date, p_birth_date))::integer end;
$function$
;

CREATE OR REPLACE FUNCTION private.profile_private_details_after_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_age integer;
begin
  v_age := private.profile_age_years(new.birth_date);
  if v_age is null or v_age < 18 then
    update public.account_preferences
       set profile_visibility='friends',
           updated_at=now()
     where user_id=new.user_id;
  end if;
  perform private.sync_profile_public_city(new.user_id);
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.search_discoverable_profiles(p_query text)
 RETURNS TABLE(id uuid, display_name text, username text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_term text;
begin
  if v_uid is null then return; end if;

  v_term := lower(btrim(regexp_replace(coalesce(p_query, ''), '^@', '')));
  if char_length(v_term) < 2 then return; end if;

  return query
  select p.id, p.display_name, p.username
  from public.profiles p
  where p.id <> v_uid
    and private.is_not_blocked(p.id)
    and (
      position(v_term in lower(coalesce(p.display_name, ''))) > 0
      or position(v_term in lower(coalesce(p.username, ''))) > 0
    )
  order by
    case
      when lower(coalesce(p.username, '')) = v_term then 0
      when lower(coalesce(p.display_name, '')) = v_term then 1
      else 2
    end,
    lower(coalesce(p.display_name, p.username, ''))
  limit 20;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.search_member_directory_internal(search_text text, result_limit integer)
 RETURNS TABLE(id uuid, display_name text, city text, avatar_path text, username text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    p.id, p.display_name,
    case when private.can_view_profile(p.id) then p.city else 'موريتانيا' end,
    case when private.can_view_profile(p.id) then p.avatar_path else null end,
    case when private.can_view_profile(p.id) then p.username else null end,
    p.created_at
  from public.profiles p
  where (select auth.uid()) is not null
    and p.id <> (select auth.uid())
    and private.is_not_blocked(p.id)
    and (
      coalesce((select ap.allow_friend_requests from public.account_preferences ap where ap.user_id=p.id),true)
      or exists (
        select 1 from public.friend_requests fr
        where fr.status in ('pending','accepted')
          and ((fr.sender_id=(select auth.uid()) and fr.recipient_id=p.id)
            or (fr.sender_id=p.id and fr.recipient_id=(select auth.uid())))
      )
    )
    and (
      private.can_view_profile(p.id)
      or (
        coalesce((select private.profile_age_years(d.birth_date)
          from public.profile_private_details d where d.user_id=(select auth.uid())),18) between 13 and 17
        and coalesce((select private.profile_age_years(d.birth_date)
          from public.profile_private_details d where d.user_id=p.id),18) between 13 and 17
      )
      or exists (
        select 1 from public.friend_requests fr
        where fr.status='pending'
          and ((fr.sender_id=(select auth.uid()) and fr.recipient_id=p.id)
            or (fr.sender_id=p.id and fr.recipient_id=(select auth.uid())))
      )
    )
    and (
      coalesce((select ap.profile_visibility from public.account_preferences ap where ap.user_id=p.id),'public') <> 'private'
      or exists (
        select 1 from public.friend_requests fr
        where fr.status in ('pending','accepted')
          and ((fr.sender_id=(select auth.uid()) and fr.recipient_id=p.id)
            or (fr.sender_id=p.id and fr.recipient_id=(select auth.uid())))
      )
    )
    and (
      nullif(btrim(search_text),'') is null
      or p.display_name ilike '%'||btrim(search_text)||'%'
      or p.username ilike '%'||btrim(search_text)||'%'
      or p.city ilike '%'||btrim(search_text)||'%'
    )
  order by p.created_at desc
  limit greatest(1,least(coalesce(result_limit,150),150));
$function$
;

CREATE OR REPLACE FUNCTION private.sync_profile_public_city(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_city text;
  v_show_city boolean;
  v_public_city text;
begin
  select d.city,coalesce(ap.show_city,false)
    into v_city,v_show_city
  from public.profile_private_details d
  left join public.account_preferences ap on ap.user_id=d.user_id
  where d.user_id=p_user_id;

  if v_show_city and nullif(btrim(v_city),'') is not null then
    v_public_city := v_city;
  else
    v_public_city := 'موريتانيا';
  end if;

  update public.profiles
     set city=v_public_city
   where id=p_user_id and city is distinct from v_public_city;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.validate_message_thread_links()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
begin
  if new.reply_to_id is not null and not exists (
    select 1 from public.messages parent
    where parent.id=new.reply_to_id and parent.conversation_id=new.conversation_id
  ) then
    raise exception 'Reply target must belong to the same conversation';
  end if;
  if new.call_session_id is not null and not exists (
    select 1 from public.call_sessions cs
    where cs.id=new.call_session_id and cs.conversation_id=new.conversation_id
  ) then
    raise exception 'Call record must belong to the same conversation';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.validate_profile_private_details()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_age integer;
begin
  if new.birth_date is not null then
    v_age := private.profile_age_years(new.birth_date);
    if v_age is null or v_age < 13 then
      raise exception 'يجب أن يكون العمر 13 عاماً على الأقل.';
    end if;
    if v_age > 120 then
      raise exception 'تاريخ الميلاد غير صحيح.';
    end if;
  end if;
  if length(btrim(coalesce(new.city,''))) < 1 or length(new.city) > 60 then
    raise exception 'اسم المدينة غير صالح.';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.consume_auth_rate_limit(p_key_hash text, p_max_attempts integer, p_window_seconds integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_count integer;
begin
  if p_key_hash is null
     or p_key_hash !~ '^[a-f0-9]{64}$'
     or p_max_attempts is null or p_max_attempts < 1 or p_max_attempts > 1000
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate limit arguments' using errcode = '22023';
  end if;

  insert into private.auth_rate_limits as rl (
    key_hash, window_started_at, attempt_count, expires_at
  )
  values (
    p_key_hash, v_now, 1,
    v_now + pg_catalog.make_interval(secs => p_window_seconds)
  )
  on conflict (key_hash) do update
  set window_started_at = case
        when rl.expires_at <= v_now then v_now
        else rl.window_started_at
      end,
      attempt_count = case
        when rl.expires_at <= v_now then 1
        else rl.attempt_count + 1
      end,
      expires_at = case
        when rl.expires_at <= v_now then
          v_now + pg_catalog.make_interval(secs => p_window_seconds)
        else rl.expires_at
      end
  returning attempt_count into v_count;

  if pg_catalog.random() < 0.01 then
    delete from private.auth_rate_limits
    where expires_at < v_now - interval '1 day';
  end if;

  return v_count <= p_max_attempts;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.get_or_create_direct_conversation(p_peer_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_canonical uuid;
  v_new uuid;
  v_dup record;
BEGIN
  IF v_user IS NULL OR p_peer_id IS NULL OR p_peer_id = v_user THEN
    RAISE EXCEPTION 'invalid conversation participants' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      LEAST(v_user::text, p_peer_id::text) || ':' ||
      GREATEST(v_user::text, p_peer_id::text),
      0
    )
  );

  SELECT c.id
    INTO v_canonical
  FROM public.conversations AS c
  JOIN public.conversation_members AS mine
    ON mine.conversation_id = c.id AND mine.user_id = v_user
  JOIN public.conversation_members AS peer
    ON peer.conversation_id = c.id AND peer.user_id = p_peer_id
  WHERE c.is_group = false
    AND c.group_id IS NULL
    AND (
      SELECT count(*)
      FROM public.conversation_members AS all_members
      WHERE all_members.conversation_id = c.id
    ) = 2
  ORDER BY c.created_at ASC, c.id ASC
  LIMIT 1;

  IF v_canonical IS NOT NULL THEN
    FOR v_dup IN
      SELECT c.id
      FROM public.conversations AS c
      JOIN public.conversation_members AS mine
        ON mine.conversation_id = c.id AND mine.user_id = v_user
      JOIN public.conversation_members AS peer
        ON peer.conversation_id = c.id AND peer.user_id = p_peer_id
      WHERE c.id <> v_canonical
        AND c.is_group = false
        AND c.group_id IS NULL
        AND (
          SELECT count(*)
          FROM public.conversation_members AS all_members
          WHERE all_members.conversation_id = c.id
        ) = 2
      ORDER BY c.created_at ASC, c.id ASC
    LOOP
      UPDATE public.messages
      SET conversation_id = v_canonical
      WHERE conversation_id = v_dup.id;

      INSERT INTO public.conversation_members AS current_member
        (conversation_id, user_id, joined_at, last_read_at)
      SELECT v_canonical, old_member.user_id, old_member.joined_at, old_member.last_read_at
      FROM public.conversation_members AS old_member
      WHERE old_member.conversation_id = v_dup.id
      ON CONFLICT (conversation_id, user_id) DO UPDATE
      SET joined_at = LEAST(current_member.joined_at, EXCLUDED.joined_at),
          last_read_at = CASE
            WHEN current_member.last_read_at IS NULL THEN EXCLUDED.last_read_at
            WHEN EXCLUDED.last_read_at IS NULL THEN current_member.last_read_at
            ELSE GREATEST(current_member.last_read_at, EXCLUDED.last_read_at)
          END;

      INSERT INTO public.conversation_read_state AS current_state
        (conversation_id, user_id, last_read_at)
      SELECT v_canonical, old_state.user_id, old_state.last_read_at
      FROM public.conversation_read_state AS old_state
      WHERE old_state.conversation_id = v_dup.id
      ON CONFLICT (conversation_id, user_id) DO UPDATE
      SET last_read_at = GREATEST(current_state.last_read_at, EXCLUDED.last_read_at);

      INSERT INTO public.conversation_preferences
        (conversation_id, user_id, show_read_receipts, show_composing, updated_at)
      SELECT v_canonical, old_pref.user_id, old_pref.show_read_receipts,
             old_pref.show_composing, old_pref.updated_at
      FROM public.conversation_preferences AS old_pref
      WHERE old_pref.conversation_id = v_dup.id
      ON CONFLICT (conversation_id, user_id) DO NOTHING;

      INSERT INTO public.chat_activity AS current_activity
        (conversation_id, user_id, activity_type, updated_at)
      SELECT v_canonical, old_activity.user_id, old_activity.activity_type, old_activity.updated_at
      FROM public.chat_activity AS old_activity
      WHERE old_activity.conversation_id = v_dup.id
      ON CONFLICT (conversation_id, user_id) DO UPDATE
      SET activity_type = CASE
            WHEN EXCLUDED.updated_at > current_activity.updated_at
              THEN EXCLUDED.activity_type
            ELSE current_activity.activity_type
          END,
          updated_at = GREATEST(current_activity.updated_at, EXCLUDED.updated_at);

      DELETE FROM public.conversations
      WHERE id = v_dup.id;
    END LOOP;

    INSERT INTO public.conversation_members (conversation_id, user_id)
    VALUES (v_canonical, v_user), (v_canonical, p_peer_id)
    ON CONFLICT (conversation_id, user_id) DO NOTHING;

    RETURN v_canonical;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.friend_requests AS fr
    WHERE fr.status = 'accepted'
      AND (
        (fr.sender_id = v_user AND fr.recipient_id = p_peer_id)
        OR
        (fr.sender_id = p_peer_id AND fr.recipient_id = v_user)
      )
  ) THEN
    RAISE EXCEPTION 'friendship required' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.conversations (created_by, is_group)
  VALUES (v_user, false)
  RETURNING id INTO v_new;

  INSERT INTO public.conversation_members (conversation_id, user_id)
  VALUES (v_new, v_user), (v_new, p_peer_id)
  ON CONFLICT (conversation_id, user_id) DO NOTHING;

  RETURN v_new;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_visible_profile_demographics(target_id uuid)
 RETURNS TABLE(age integer, gender text, birth_date date)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select * from private.get_visible_profile_demographics_internal(target_id);
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, city)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''), 'عضو رِيم'),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'city'), ''), 'نواكشوط')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.is_report_moderator()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'role') IN ('moderator', 'admin'),
    false
  );
$function$
;

CREATE OR REPLACE FUNCTION public.rim_record_call_log(p_call_session_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_call public.call_sessions%rowtype;
  v_message_id uuid;
  v_body text;
begin
  select * into v_call
  from public.call_sessions
  where id=p_call_session_id
  for update;
  if not found then raise exception 'Call session not found'; end if;
  if auth.uid() is null or auth.uid() not in (v_call.caller_id,v_call.callee_id) then
    raise exception 'Not a participant in this call';
  end if;
  if v_call.call_message_id is not null then return v_call.call_message_id; end if;
  if v_call.status not in ('ended','rejected','missed','failed') then
    raise exception 'Call has not finished';
  end if;

  v_body :=
    case v_call.call_type when 'video' then 'مكالمة فيديو' else 'مكالمة صوتية' end
    || case v_call.status
      when 'missed' then ' · لم يتم الرد'
      when 'rejected' then ' · تم رفض المكالمة'
      when 'failed' then ' · تعذر الاتصال'
      else ' · المدة ' || lpad((v_call.duration_seconds/60)::text,2,'0') || ':' || lpad((v_call.duration_seconds%60)::text,2,'0')
    end;

  insert into public.messages(conversation_id,sender_id,body,attachment_type,call_session_id)
  values(v_call.conversation_id,v_call.caller_id,v_body,'call',v_call.id)
  returning id into v_message_id;

  update public.call_sessions set call_message_id=v_message_id where id=v_call.id;
  return v_message_id;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.search_discoverable_profiles(p_query text)
 RETURNS TABLE(id uuid, display_name text, username text)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select * from private.search_discoverable_profiles(p_query);
$function$
;

CREATE OR REPLACE FUNCTION public.search_member_directory(search_text text DEFAULT NULL::text, result_limit integer DEFAULT 150)
 RETURNS TABLE(id uuid, display_name text, city text, avatar_path text, username text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select * from private.search_member_directory_internal(search_text, result_limit);
$function$
;

CREATE OR REPLACE FUNCTION public.set_report_review_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.reviewed_by := auth.uid();
    NEW.reviewed_at := now();
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE INDEX account_preferences_search_discoverable_idx ON public.account_preferences USING btree (search_discoverable, user_id) WHERE (search_discoverable = true);

CREATE UNIQUE INDEX account_private_phone_e164_uidx ON public.account_private USING btree (phone_e164);

CREATE UNIQUE INDEX account_recovery_codes_user_hash_unique ON public.account_recovery_codes USING btree (user_id, code_hash);

CREATE INDEX account_recovery_codes_user_unused_idx ON public.account_recovery_codes USING btree (user_id) WHERE (used_at IS NULL);

CREATE INDEX call_sessions_call_message_id_idx ON public.call_sessions USING btree (call_message_id);

CREATE INDEX call_sessions_callee_status_idx ON public.call_sessions USING btree (callee_id, status, created_at DESC);

CREATE INDEX call_sessions_caller_id_idx ON public.call_sessions USING btree (caller_id);

CREATE INDEX call_sessions_conversation_idx ON public.call_sessions USING btree (conversation_id, created_at DESC);

CREATE INDEX call_sessions_ended_by_idx ON public.call_sessions USING btree (ended_by);

CREATE INDEX call_signals_from_user_id_idx ON public.call_signals USING btree (from_user_id);

CREATE INDEX call_signals_session_idx ON public.call_signals USING btree (call_session_id, created_at);

CREATE INDEX call_signals_to_user_id_idx ON public.call_signals USING btree (to_user_id);

CREATE INDEX chat_activity_user_id_idx ON public.chat_activity USING btree (user_id);

CREATE INDEX comments_author_id_idx ON public.comments USING btree (author_id);

CREATE INDEX comments_post_idx ON public.comments USING btree (post_id, created_at);

CREATE INDEX idx_conversation_members_user_id ON public.conversation_members USING btree (user_id, conversation_id);

CREATE INDEX conversation_preferences_user_id_idx ON public.conversation_preferences USING btree (user_id);

CREATE INDEX conversation_read_state_user_id_idx ON public.conversation_read_state USING btree (user_id);

CREATE INDEX conversations_created_by_idx ON public.conversations USING btree (created_by);

CREATE UNIQUE INDEX conversations_group_id_unique ON public.conversations USING btree (group_id) WHERE (group_id IS NOT NULL);

CREATE UNIQUE INDEX friend_requests_one_accepted_pair ON public.friend_requests USING btree (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id)) WHERE (status = 'accepted'::text);

CREATE UNIQUE INDEX friend_requests_one_pending_pair ON public.friend_requests USING btree (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id)) WHERE (status = 'pending'::text);

CREATE UNIQUE INDEX friend_requests_pending_unique ON public.friend_requests USING btree (sender_id, recipient_id) WHERE (status = 'pending'::text);

CREATE INDEX friend_requests_recipient_id_idx ON public.friend_requests USING btree (recipient_id);

CREATE INDEX friend_requests_sender_id_idx ON public.friend_requests USING btree (sender_id);

CREATE INDEX group_members_user_id_idx ON public.group_members USING btree (user_id);

CREATE INDEX groups_created_by_idx ON public.groups USING btree (created_by);

CREATE INDEX library_documents_owner_created_idx ON public.library_documents USING btree (user_id, created_at DESC);

CREATE INDEX message_reactions_message_idx ON public.message_reactions USING btree (message_id);

CREATE INDEX message_reactions_user_id_idx ON public.message_reactions USING btree (user_id);

CREATE INDEX message_reads_reader_id_idx ON public.message_reads USING btree (reader_id);

CREATE INDEX messages_call_session_id_idx ON public.messages USING btree (call_session_id);

CREATE INDEX messages_conversation_idx ON public.messages USING btree (conversation_id, created_at);

CREATE INDEX messages_reply_to_id_idx ON public.messages USING btree (reply_to_id);

CREATE INDEX messages_sender_id_idx ON public.messages USING btree (sender_id);

CREATE INDEX notifications_actor_id_idx ON public.notifications USING btree (actor_id);

CREATE INDEX notifications_inbox_idx ON public.notifications USING btree (recipient_id, created_at DESC);

CREATE INDEX payment_transactions_user_id_idx ON public.payment_transactions USING btree (user_id);

CREATE INDEX places_browse_idx ON public.places USING btree (verification_status, city, category);

CREATE INDEX places_submitted_by_idx ON public.places USING btree (submitted_by);

CREATE INDEX post_likes_user_id_idx ON public.post_likes USING btree (user_id);

CREATE INDEX post_media_owner_created_idx ON public.post_media USING btree (owner_id, created_at DESC);

CREATE INDEX post_media_post_position_idx ON public.post_media USING btree (post_id, "position");

CREATE INDEX posts_author_id_idx ON public.posts USING btree (author_id);

CREATE INDEX posts_feed_idx ON public.posts USING btree (status, created_at DESC);

CREATE INDEX product_favorites_product_idx ON public.product_favorites USING btree (product_id, created_at DESC);

CREATE INDEX products_browse_idx ON public.products USING btree (status, city, category, created_at DESC);

CREATE INDEX products_seller_id_idx ON public.products USING btree (seller_id);

CREATE INDEX profiles_username_normalized_idx ON public.profiles USING btree (lower(btrim(username))) WHERE ((username IS NOT NULL) AND (btrim(username) <> ''::text));

CREATE INDEX reports_reporter_id_idx ON public.reports USING btree (reporter_id);

CREATE INDEX reports_reviewed_by_idx ON public.reports USING btree (reviewed_by);

CREATE INDEX reports_status_created_at_idx ON public.reports USING btree (status, created_at DESC);

CREATE INDEX saved_posts_user_id_idx ON public.saved_posts USING btree (user_id);

CREATE INDEX stories_active_created_idx ON public.stories USING btree (expires_at DESC, created_at DESC);

CREATE INDEX stories_owner_created_idx ON public.stories USING btree (user_id, created_at DESC);

CREATE INDEX user_blocks_blocked_id_idx ON public.user_blocks USING btree (blocked_id);

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

CREATE TRIGGER account_preferences_age_guard BEFORE INSERT OR UPDATE ON account_preferences FOR EACH ROW EXECUTE FUNCTION private.enforce_account_preferences_age();

CREATE TRIGGER account_preferences_city_sync AFTER INSERT OR UPDATE OF show_city, profile_visibility ON account_preferences FOR EACH ROW EXECUTE FUNCTION private.account_preferences_after_change();

CREATE TRIGGER call_sessions_guard_update BEFORE UPDATE ON call_sessions FOR EACH ROW EXECUTE FUNCTION private.guard_call_session_update();

CREATE TRIGGER rim_notify_comment AFTER INSERT ON comments FOR EACH ROW EXECUTE FUNCTION private.notify_rim_activity();

CREATE TRIGGER friend_request_state_guard BEFORE UPDATE ON friend_requests FOR EACH ROW EXECUTE FUNCTION private.guard_friend_request_transition();

CREATE TRIGGER guard_friend_request_update BEFORE UPDATE ON friend_requests FOR EACH ROW EXECUTE FUNCTION private.guard_friend_request_update();

CREATE TRIGGER rim_notify_friend_request AFTER INSERT OR UPDATE OF status ON friend_requests FOR EACH ROW EXECUTE FUNCTION private.notify_rim_activity();

CREATE TRIGGER messages_validate_thread_links BEFORE INSERT OR UPDATE OF conversation_id, reply_to_id, call_session_id ON messages FOR EACH ROW EXECUTE FUNCTION private.validate_message_thread_links();

CREATE TRIGGER rim_notify_message AFTER INSERT ON messages FOR EACH ROW EXECUTE FUNCTION private.notify_rim_activity();

CREATE TRIGGER rim_notify_post_like AFTER INSERT ON post_likes FOR EACH ROW EXECUTE FUNCTION private.notify_rim_activity();

CREATE TRIGGER post_media_enforce_limits BEFORE INSERT ON post_media FOR EACH ROW EXECUTE FUNCTION private.enforce_post_media_limits();

CREATE TRIGGER profile_birth_date_immutable BEFORE UPDATE OF birth_date ON profile_private_details FOR EACH ROW EXECUTE FUNCTION private.prevent_birth_date_change();

CREATE TRIGGER profile_private_details_sync AFTER INSERT OR UPDATE OF birth_date, gender, city ON profile_private_details FOR EACH ROW EXECUTE FUNCTION private.profile_private_details_after_change();

CREATE TRIGGER profile_private_details_validate BEFORE INSERT OR UPDATE ON profile_private_details FOR EACH ROW EXECUTE FUNCTION private.validate_profile_private_details();

CREATE TRIGGER profiles_bootstrap_privacy AFTER INSERT ON profiles FOR EACH ROW EXECUTE FUNCTION private.bootstrap_profile_privacy();

CREATE TRIGGER profiles_normalize_username BEFORE INSERT OR UPDATE OF username ON profiles FOR EACH ROW EXECUTE FUNCTION private.normalize_profile_username();

CREATE TRIGGER reports_set_review_audit BEFORE UPDATE OF status ON reports FOR EACH ROW EXECUTE FUNCTION set_report_review_audit();

CREATE POLICY account_preferences_delete_self ON public.account_preferences AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY account_preferences_insert_self ON public.account_preferences AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY account_preferences_read_self ON public.account_preferences AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY account_preferences_update_self ON public.account_preferences AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY account_private_insert_self ON public.account_private AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY account_private_read_self ON public.account_private AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY account_private_update_self ON public.account_private AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY call_sessions_insert_caller ON public.call_sessions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((caller_id = ( SELECT auth.uid() AS uid)) AND private.is_conversation_member(conversation_id) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = call_sessions.conversation_id) AND (cm.user_id = call_sessions.callee_id)))) AND (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.id = call_sessions.conversation_id) AND (c.is_group = false) AND (c.group_id IS NULL))))));

CREATE POLICY call_sessions_read_participants ON public.call_sessions AS PERMISSIVE FOR SELECT TO authenticated USING ((((caller_id = ( SELECT auth.uid() AS uid)) OR (callee_id = ( SELECT auth.uid() AS uid))) AND private.is_conversation_member(conversation_id) AND (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.id = call_sessions.conversation_id) AND (c.is_group = false) AND (c.group_id IS NULL))))));

CREATE POLICY call_sessions_update_participants ON public.call_sessions AS PERMISSIVE FOR UPDATE TO authenticated USING ((((caller_id = ( SELECT auth.uid() AS uid)) OR (callee_id = ( SELECT auth.uid() AS uid))) AND private.is_conversation_member(conversation_id) AND (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.id = call_sessions.conversation_id) AND (c.is_group = false) AND (c.group_id IS NULL)))))) WITH CHECK ((((caller_id = ( SELECT auth.uid() AS uid)) OR (callee_id = ( SELECT auth.uid() AS uid))) AND private.is_conversation_member(conversation_id) AND (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.id = call_sessions.conversation_id) AND (c.is_group = false) AND (c.group_id IS NULL))))));

CREATE POLICY call_signals_delete_sender ON public.call_signals AS PERMISSIVE FOR DELETE TO authenticated USING (((from_user_id = ( SELECT auth.uid() AS uid)) OR (to_user_id = ( SELECT auth.uid() AS uid))));

CREATE POLICY call_signals_insert_sender ON public.call_signals AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((from_user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM call_sessions cs
  WHERE ((cs.id = call_signals.call_session_id) AND (cs.status = ANY (ARRAY['ringing'::text, 'accepted'::text])) AND (((cs.caller_id = call_signals.from_user_id) AND (cs.callee_id = call_signals.to_user_id)) OR ((cs.callee_id = call_signals.from_user_id) AND (cs.caller_id = call_signals.to_user_id))) AND private.is_conversation_member(cs.conversation_id))))));

CREATE POLICY call_signals_read_participants ON public.call_signals AS PERMISSIVE FOR SELECT TO authenticated USING (((from_user_id = ( SELECT auth.uid() AS uid)) OR (to_user_id = ( SELECT auth.uid() AS uid))));

CREATE POLICY chat_activity_delete_self ON public.chat_activity AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY chat_activity_insert_self ON public.chat_activity AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND private.chat_preference_enabled(conversation_id, ( SELECT auth.uid() AS uid), 'show_composing'::text) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = chat_activity.conversation_id) AND (cm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY chat_activity_select_mutual ON public.chat_activity AS PERMISSIVE FOR SELECT TO authenticated USING ((private.can_view_chat_activity(conversation_id, user_id) OR (user_id = ( SELECT auth.uid() AS uid))));

CREATE POLICY chat_activity_update_self ON public.chat_activity AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND private.chat_preference_enabled(conversation_id, ( SELECT auth.uid() AS uid), 'show_composing'::text) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = chat_activity.conversation_id) AND (cm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY comments_delete_author_or_post_owner ON public.comments AS PERMISSIVE FOR DELETE TO authenticated USING (((author_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM posts p
  WHERE ((p.id = comments.post_id) AND (p.author_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY comments_insert_self ON public.comments AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((author_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM posts p
  WHERE ((p.id = comments.post_id) AND (p.status = 'published'::text))))));

CREATE POLICY comments_read ON public.comments AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM posts p
  WHERE ((p.id = comments.post_id) AND ((p.status = 'published'::text) OR (p.author_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY comments_update_self ON public.comments AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.uid() AS uid) = author_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = author_id));

CREATE POLICY conversation_members_delete_self ON public.conversation_members AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY conversation_members_insert ON public.conversation_members AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((private.is_conversation_creator(conversation_id) AND ((user_id = ( SELECT auth.uid() AS uid)) OR private.are_friends(user_id) OR private.is_group_chat_member_for_user(conversation_id, user_id))) OR ((user_id = ( SELECT auth.uid() AS uid)) AND private.is_group_chat_member(conversation_id))));

CREATE POLICY conversation_members_read ON public.conversation_members AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = ( SELECT ( SELECT auth.uid() AS uid) AS uid)) OR private.is_conversation_member(conversation_id)));

CREATE POLICY conversation_members_update_self ON public.conversation_members AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY conversation_preferences_insert_self ON public.conversation_preferences AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = conversation_preferences.conversation_id) AND (cm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY conversation_preferences_read_self ON public.conversation_preferences AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY conversation_preferences_update_self ON public.conversation_preferences AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = conversation_preferences.conversation_id) AND (cm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY conversation_read_state_insert_self ON public.conversation_read_state AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = conversation_read_state.conversation_id) AND (cm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY conversation_read_state_read_self ON public.conversation_read_state AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY conversation_read_state_update_self ON public.conversation_read_state AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = conversation_read_state.conversation_id) AND (cm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY conversations_create_self ON public.conversations AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((created_by = ( SELECT auth.uid() AS uid)));

CREATE POLICY conversations_read_authorized ON public.conversations AS PERMISSIVE FOR SELECT TO authenticated USING ((private.is_conversation_member(id) OR private.is_group_chat_member(id)));

CREATE POLICY friend_requests_delete_received_pending ON public.friend_requests AS PERMISSIVE FOR DELETE TO authenticated USING (((recipient_id = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text)));

CREATE POLICY friend_requests_insert_sender ON public.friend_requests AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((sender_id = ( SELECT auth.uid() AS uid)) AND (recipient_id <> ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND private.can_send_friend_request(recipient_id)));

CREATE POLICY friend_requests_read_participants ON public.friend_requests AS PERMISSIVE FOR SELECT TO authenticated USING (((sender_id = ( SELECT auth.uid() AS uid)) OR (recipient_id = ( SELECT auth.uid() AS uid))));

CREATE POLICY friend_requests_update_pending ON public.friend_requests AS PERMISSIVE FOR UPDATE TO authenticated USING (((status = 'pending'::text) AND ((sender_id = ( SELECT auth.uid() AS uid)) OR (recipient_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((((sender_id = ( SELECT auth.uid() AS uid)) AND (status = 'cancelled'::text)) OR ((recipient_id = ( SELECT auth.uid() AS uid)) AND (status = ANY (ARRAY['accepted'::text, 'declined'::text])))));

CREATE POLICY group_members_delete_owner_or_self ON public.group_members AS PERMISSIVE FOR DELETE TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM groups g
  WHERE ((g.id = group_members.group_id) AND (g.created_by = ( SELECT auth.uid() AS uid)) AND (group_members.user_id <> ( SELECT auth.uid() AS uid)))))));

CREATE POLICY group_members_insert_self ON public.group_members AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT ( SELECT auth.uid() AS uid) AS uid)) AND (EXISTS ( SELECT 1
   FROM groups g
  WHERE ((g.id = group_members.group_id) AND (g.visibility = 'public'::text) AND ((group_members.role = 'member'::text) OR ((group_members.role = 'owner'::text) AND (g.created_by = ( SELECT ( SELECT auth.uid() AS uid) AS uid)))))))));

CREATE POLICY group_members_read ON public.group_members AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM groups g
  WHERE ((g.id = group_members.group_id) AND ((g.visibility = 'public'::text) OR (g.created_by = ( SELECT auth.uid() AS uid))))))));

CREATE POLICY groups_create_self ON public.groups AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((created_by = ( SELECT auth.uid() AS uid)));

CREATE POLICY groups_delete_creator ON public.groups AS PERMISSIVE FOR DELETE TO authenticated USING ((created_by = ( SELECT auth.uid() AS uid)));

CREATE POLICY groups_read_public ON public.groups AS PERMISSIVE FOR SELECT TO authenticated USING (((visibility = 'public'::text) OR (created_by = ( SELECT auth.uid() AS uid))));

CREATE POLICY groups_update_creator ON public.groups AS PERMISSIVE FOR UPDATE TO authenticated USING ((created_by = ( SELECT auth.uid() AS uid))) WITH CHECK ((created_by = ( SELECT auth.uid() AS uid)));

CREATE POLICY "RIM document owners add metadata" ON public.library_documents AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (split_part(file_path, '/'::text, 1) = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "RIM document owners delete metadata" ON public.library_documents AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "RIM document owners read metadata" ON public.library_documents AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY message_reactions_delete_self ON public.message_reactions AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY message_reactions_insert_self_members ON public.message_reactions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM messages m
  WHERE ((m.id = message_reactions.message_id) AND private.is_conversation_member(m.conversation_id))))));

CREATE POLICY message_reactions_read_members ON public.message_reactions AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM messages m
  WHERE ((m.id = message_reactions.message_id) AND private.is_conversation_member(m.conversation_id)))));

CREATE POLICY message_reactions_update_self_members ON public.message_reactions AS PERMISSIVE FOR UPDATE TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM messages m
  WHERE ((m.id = message_reactions.message_id) AND private.is_conversation_member(m.conversation_id)))))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM messages m
  WHERE ((m.id = message_reactions.message_id) AND private.is_conversation_member(m.conversation_id))))));

CREATE POLICY message_reads_delete_self ON public.message_reads AS PERMISSIVE FOR DELETE TO authenticated USING ((reader_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY message_reads_insert_self_mutual ON public.message_reads AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((reader_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM messages m
  WHERE ((m.id = message_reads.message_id) AND (m.sender_id <> ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
           FROM conversation_members cm
          WHERE ((cm.conversation_id = m.conversation_id) AND (cm.user_id = ( SELECT auth.uid() AS uid))))) AND private.chat_preference_enabled(m.conversation_id, ( SELECT auth.uid() AS uid), 'show_read_receipts'::text) AND private.chat_preference_enabled(m.conversation_id, m.sender_id, 'show_read_receipts'::text))))));

CREATE POLICY message_reads_select_sender_mutual ON public.message_reads AS PERMISSIVE FOR SELECT TO authenticated USING ((private.can_view_message_read_receipt(message_id, reader_id) OR (reader_id = ( SELECT auth.uid() AS uid))));

CREATE POLICY message_reads_update_self_mutual ON public.message_reads AS PERMISSIVE FOR UPDATE TO authenticated USING ((reader_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((reader_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY messages_delete_sender ON public.messages AS PERMISSIVE FOR DELETE TO authenticated USING ((sender_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY messages_insert_member ON public.messages AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((sender_id = ( SELECT auth.uid() AS uid)) AND private.is_conversation_member(conversation_id) AND ((EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.id = messages.conversation_id) AND (c.is_group = true)))) OR (NOT (EXISTS ( SELECT 1
   FROM (conversation_members peer
     JOIN user_blocks b ON ((((b.blocker_id = ( SELECT auth.uid() AS uid)) AND (b.blocked_id = peer.user_id)) OR ((b.blocker_id = peer.user_id) AND (b.blocked_id = ( SELECT auth.uid() AS uid))))))
  WHERE ((peer.conversation_id = messages.conversation_id) AND (peer.user_id <> ( SELECT auth.uid() AS uid)))))))));

CREATE POLICY messages_read_member ON public.messages AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_conversation_member(conversation_id));

CREATE POLICY messages_update_sender ON public.messages AS PERMISSIVE FOR UPDATE TO authenticated USING (((sender_id = ( SELECT auth.uid() AS uid)) AND (created_at >= (now() - '00:15:00'::interval)) AND private.is_conversation_member(conversation_id))) WITH CHECK (((sender_id = ( SELECT auth.uid() AS uid)) AND (created_at >= (now() - '00:15:00'::interval)) AND private.is_conversation_member(conversation_id)));

CREATE POLICY notifications_delete_self ON public.notifications AS PERMISSIVE FOR DELETE TO authenticated USING ((recipient_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY notifications_read_self ON public.notifications AS PERMISSIVE FOR SELECT TO authenticated USING ((recipient_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY notifications_update_self ON public.notifications AS PERMISSIVE FOR UPDATE TO authenticated USING ((recipient_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((recipient_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY places_delete_own_pending ON public.places AS PERMISSIVE FOR DELETE TO authenticated USING (((submitted_by = ( SELECT auth.uid() AS uid)) AND (verification_status = 'pending'::text)));

CREATE POLICY places_read_verified ON public.places AS PERMISSIVE FOR SELECT TO authenticated USING (((verification_status = 'verified'::text) OR (submitted_by = ( SELECT auth.uid() AS uid))));

CREATE POLICY places_submit_pending ON public.places AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((submitted_by = ( SELECT auth.uid() AS uid)) AND (verification_status = 'pending'::text)));

CREATE POLICY places_update_own_pending ON public.places AS PERMISSIVE FOR UPDATE TO authenticated USING (((submitted_by = ( SELECT auth.uid() AS uid)) AND (verification_status = 'pending'::text))) WITH CHECK (((submitted_by = ( SELECT auth.uid() AS uid)) AND (verification_status = 'pending'::text)));

CREATE POLICY likes_delete_self ON public.post_likes AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY likes_insert_self ON public.post_likes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY likes_read_auth ON public.post_likes AS PERMISSIVE FOR SELECT TO authenticated USING (true);

CREATE POLICY post_media_delete_own ON public.post_media AS PERMISSIVE FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY post_media_insert_own_posts ON public.post_media AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND (split_part(media_path, '/'::text, 1) = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM posts p
  WHERE ((p.id = post_media.post_id) AND (p.author_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY post_media_select ON public.post_media AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM posts p
  WHERE ((p.id = post_media.post_id) AND ((p.author_id = ( SELECT auth.uid() AS uid)) OR ((p.status = 'published'::text) AND private.can_view_profile(p.author_id) AND ((p.visibility = 'public'::text) OR ((p.visibility = 'friends'::text) AND private.are_friends(p.author_id, ( SELECT auth.uid() AS uid))))))))));

CREATE POLICY posts_delete_self ON public.posts AS PERMISSIVE FOR DELETE TO authenticated USING ((author_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY posts_insert_self ON public.posts AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((author_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY posts_read ON public.posts AS PERMISSIVE FOR SELECT TO authenticated USING (((author_id = ( SELECT auth.uid() AS uid)) OR ((status = 'published'::text) AND private.can_view_profile(author_id) AND ((visibility = 'public'::text) OR ((visibility = 'friends'::text) AND private.are_friends(author_id, ( SELECT auth.uid() AS uid)))))));

CREATE POLICY posts_update_self ON public.posts AS PERMISSIVE FOR UPDATE TO authenticated USING ((author_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((author_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY product_favorites_owner_delete ON public.product_favorites AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY product_favorites_owner_insert ON public.product_favorites AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY product_favorites_owner_select ON public.product_favorites AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY products_delete_self ON public.products AS PERMISSIVE FOR DELETE TO authenticated USING ((seller_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY products_insert_self ON public.products AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((seller_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY products_read_active ON public.products AS PERMISSIVE FOR SELECT TO authenticated USING (((status = 'active'::text) OR (seller_id = ( SELECT auth.uid() AS uid))));

CREATE POLICY products_update_self ON public.products AS PERMISSIVE FOR UPDATE TO authenticated USING ((seller_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((seller_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY profile_private_details_insert_self ON public.profile_private_details AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY profile_private_details_read_self ON public.profile_private_details AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY profile_private_details_update_self ON public.profile_private_details AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY profiles_insert_self ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY profiles_read_auth ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING (((id = ( SELECT auth.uid() AS uid)) OR private.can_view_profile(id)));

CREATE POLICY profiles_update_self ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((id = ( SELECT auth.uid() AS uid))) WITH CHECK ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY reports_insert_self ON public.reports AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((reporter_id = ( SELECT auth.uid() AS uid)) AND (status = 'open'::text)));

CREATE POLICY reports_read_self_or_moderators ON public.reports AS PERMISSIVE FOR SELECT TO authenticated USING (((reporter_id = ( SELECT auth.uid() AS uid)) OR is_report_moderator()));

CREATE POLICY reports_update_moderators ON public.reports AS PERMISSIVE FOR UPDATE TO authenticated USING (is_report_moderator()) WITH CHECK (is_report_moderator());

CREATE POLICY saved_posts_self ON public.saved_posts AS PERMISSIVE FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY stories_delete_own ON public.stories AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY stories_insert_own ON public.stories AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (expires_at > now()) AND (expires_at <= (now() + '24:00:00'::interval))));

CREATE POLICY stories_read_active ON public.stories AS PERMISSIVE FOR SELECT TO authenticated USING ((expires_at > now()));

CREATE POLICY blocks_owner ON public.user_blocks AS PERMISSIVE FOR ALL TO authenticated USING ((blocker_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((blocker_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY user_presence_insert_self ON public.user_presence AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY user_presence_read_mutual_visibility ON public.user_presence AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.can_view_presence(user_id)));

CREATE POLICY user_presence_update_self ON public.user_presence AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "RIM conversation members delete chat images" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'rim-chat'::text) AND ((storage.foldername(name))[2] = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = ((storage.foldername(objects.name))[1])::uuid) AND (cm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "RIM conversation members read chat images" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'rim-chat'::text) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = ((storage.foldername(objects.name))[1])::uuid) AND (cm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "RIM conversation members upload chat images" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'rim-chat'::text) AND ((storage.foldername(name))[2] = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM conversation_members cm
  WHERE ((cm.conversation_id = ((storage.foldername(objects.name))[1])::uuid) AND (cm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "RIM group owners delete media" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'rim-group-media'::text) AND (EXISTS ( SELECT 1
   FROM groups g
  WHERE ((g.id = ((storage.foldername(objects.name))[1])::uuid) AND (g.created_by = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "RIM group owners upload media" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'rim-group-media'::text) AND (EXISTS ( SELECT 1
   FROM groups g
  WHERE ((g.id = ((storage.foldername(objects.name))[1])::uuid) AND (g.created_by = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "RIM public read avatars and products" ON storage.objects AS PERMISSIVE FOR SELECT TO public USING ((bucket_id = ANY (ARRAY['rim-avatars'::text, 'rim-products'::text])));

CREATE POLICY "RIM users delete own PDFs" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'rim-documents'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "RIM users delete own avatar" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'rim-avatars'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "RIM users delete own post images" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'rim-posts'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "RIM users delete own product images" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'rim-products'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "RIM users read own PDFs" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'rim-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

CREATE POLICY "RIM users update own avatar" ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated USING (((bucket_id = 'rim-avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text))) WITH CHECK (((bucket_id = 'rim-avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

CREATE POLICY "RIM users upload own avatar" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'rim-avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

CREATE POLICY "RIM users upload post images" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'rim-posts'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

CREATE POLICY "RIM users upload private PDFs" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'rim-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

CREATE POLICY "RIM users upload product images" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'rim-products'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

CREATE POLICY "RIM visible groups read media" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'rim-group-media'::text) AND ((storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'::text) AND (EXISTS ( SELECT 1
   FROM groups g
  WHERE ((g.id = ((storage.foldername(objects.name))[1])::uuid) AND ((g.created_by = ( SELECT auth.uid() AS uid)) OR (g.visibility = 'public'::text) OR (EXISTS ( SELECT 1
           FROM group_members gm
          WHERE ((gm.group_id = g.id) AND (gm.user_id = ( SELECT auth.uid() AS uid)))))))))));

CREATE POLICY "RIM visible posts and active stories media" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'rim-posts'::text) AND ((EXISTS ( SELECT 1
   FROM stories s
  WHERE ((s.media_path = objects.name) AND (s.expires_at > now())))) OR (EXISTS ( SELECT 1
   FROM posts p
  WHERE ((split_part(objects.name, '/'::text, 1) = (p.author_id)::text) AND (split_part(objects.name, '/'::text, 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'::text) AND (p.id = (split_part(objects.name, '/'::text, 2))::uuid) AND ((p.author_id = ( SELECT auth.uid() AS uid)) OR ((p.status = 'published'::text) AND private.can_view_profile(p.author_id) AND ((p.visibility = 'public'::text) OR ((p.visibility = 'friends'::text) AND private.are_friends(p.author_id, ( SELECT auth.uid() AS uid))))))))))));

ALTER TABLE private.auth_rate_limits ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.account_preferences ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.account_private ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.account_recovery_codes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.call_sessions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.call_signals ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.chat_activity ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.conversation_preferences ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.conversation_read_state ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.library_documents ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.message_reads ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.post_media ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.product_favorites ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profile_private_details ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.saved_posts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role;GRANT USAGE ON SCHEMA private TO authenticated;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role;GRANT USAGE ON SCHEMA private TO service_role;

REVOKE ALL ON SCHEMA public FROM PUBLIC, anon, authenticated, service_role;GRANT USAGE ON SCHEMA public TO anon;

REVOKE ALL ON SCHEMA public FROM PUBLIC, anon, authenticated, service_role;GRANT USAGE ON SCHEMA public TO authenticated;

REVOKE ALL ON SCHEMA public FROM PUBLIC, anon, authenticated, service_role;GRANT USAGE ON SCHEMA public TO service_role;

REVOKE ALL PRIVILEGES ON TABLE private.auth_rate_limits FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL PRIVILEGES ON TABLE public.account_preferences FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.account_preferences TO authenticated;
GRANT INSERT ON TABLE public.account_preferences TO authenticated;
GRANT UPDATE ON TABLE public.account_preferences TO authenticated;
GRANT DELETE ON TABLE public.account_preferences TO authenticated;
GRANT SELECT ON TABLE public.account_preferences TO service_role;
GRANT INSERT ON TABLE public.account_preferences TO service_role;
GRANT UPDATE ON TABLE public.account_preferences TO service_role;
GRANT DELETE ON TABLE public.account_preferences TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.account_private FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.account_private TO authenticated;
GRANT INSERT ON TABLE public.account_private TO authenticated;
GRANT UPDATE ON TABLE public.account_private TO authenticated;
GRANT SELECT ON TABLE public.account_private TO service_role;
GRANT INSERT ON TABLE public.account_private TO service_role;
GRANT UPDATE ON TABLE public.account_private TO service_role;
GRANT DELETE ON TABLE public.account_private TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.account_recovery_codes FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.account_recovery_codes TO service_role;
GRANT INSERT ON TABLE public.account_recovery_codes TO service_role;
GRANT UPDATE ON TABLE public.account_recovery_codes TO service_role;
GRANT DELETE ON TABLE public.account_recovery_codes TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.call_sessions FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.call_sessions TO authenticated;
GRANT INSERT ON TABLE public.call_sessions TO authenticated;
GRANT UPDATE ON TABLE public.call_sessions TO authenticated;
GRANT DELETE ON TABLE public.call_sessions TO authenticated;
GRANT SELECT ON TABLE public.call_sessions TO service_role;
GRANT INSERT ON TABLE public.call_sessions TO service_role;
GRANT UPDATE ON TABLE public.call_sessions TO service_role;
GRANT DELETE ON TABLE public.call_sessions TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.call_signals FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.call_signals TO authenticated;
GRANT INSERT ON TABLE public.call_signals TO authenticated;
GRANT UPDATE ON TABLE public.call_signals TO authenticated;
GRANT DELETE ON TABLE public.call_signals TO authenticated;
GRANT SELECT ON TABLE public.call_signals TO service_role;
GRANT INSERT ON TABLE public.call_signals TO service_role;
GRANT UPDATE ON TABLE public.call_signals TO service_role;
GRANT DELETE ON TABLE public.call_signals TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.chat_activity FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.chat_activity TO authenticated;
GRANT INSERT ON TABLE public.chat_activity TO authenticated;
GRANT UPDATE ON TABLE public.chat_activity TO authenticated;
GRANT DELETE ON TABLE public.chat_activity TO authenticated;
GRANT SELECT ON TABLE public.chat_activity TO service_role;
GRANT INSERT ON TABLE public.chat_activity TO service_role;
GRANT UPDATE ON TABLE public.chat_activity TO service_role;
GRANT DELETE ON TABLE public.chat_activity TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.comments FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.comments TO authenticated;
GRANT INSERT ON TABLE public.comments TO authenticated;
GRANT UPDATE ON TABLE public.comments TO authenticated;
GRANT DELETE ON TABLE public.comments TO authenticated;
GRANT SELECT ON TABLE public.comments TO service_role;
GRANT INSERT ON TABLE public.comments TO service_role;
GRANT UPDATE ON TABLE public.comments TO service_role;
GRANT DELETE ON TABLE public.comments TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.conversation_members FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.conversation_members TO authenticated;
GRANT INSERT ON TABLE public.conversation_members TO authenticated;
GRANT DELETE ON TABLE public.conversation_members TO authenticated;
GRANT SELECT ON TABLE public.conversation_members TO service_role;
GRANT INSERT ON TABLE public.conversation_members TO service_role;
GRANT UPDATE ON TABLE public.conversation_members TO service_role;
GRANT DELETE ON TABLE public.conversation_members TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.conversation_preferences FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.conversation_preferences TO authenticated;
GRANT INSERT ON TABLE public.conversation_preferences TO authenticated;
GRANT UPDATE ON TABLE public.conversation_preferences TO authenticated;
GRANT DELETE ON TABLE public.conversation_preferences TO authenticated;
GRANT SELECT ON TABLE public.conversation_preferences TO service_role;
GRANT INSERT ON TABLE public.conversation_preferences TO service_role;
GRANT UPDATE ON TABLE public.conversation_preferences TO service_role;
GRANT DELETE ON TABLE public.conversation_preferences TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.conversation_read_state FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.conversation_read_state TO authenticated;
GRANT INSERT ON TABLE public.conversation_read_state TO authenticated;
GRANT UPDATE ON TABLE public.conversation_read_state TO authenticated;
GRANT DELETE ON TABLE public.conversation_read_state TO authenticated;
GRANT SELECT ON TABLE public.conversation_read_state TO service_role;
GRANT INSERT ON TABLE public.conversation_read_state TO service_role;
GRANT UPDATE ON TABLE public.conversation_read_state TO service_role;
GRANT DELETE ON TABLE public.conversation_read_state TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.conversations FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.conversations TO authenticated;
GRANT INSERT ON TABLE public.conversations TO authenticated;
GRANT UPDATE ON TABLE public.conversations TO authenticated;
GRANT DELETE ON TABLE public.conversations TO authenticated;
GRANT SELECT ON TABLE public.conversations TO service_role;
GRANT INSERT ON TABLE public.conversations TO service_role;
GRANT UPDATE ON TABLE public.conversations TO service_role;
GRANT DELETE ON TABLE public.conversations TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.friend_requests FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.friend_requests TO authenticated;
GRANT INSERT ON TABLE public.friend_requests TO authenticated;
GRANT UPDATE ON TABLE public.friend_requests TO authenticated;
GRANT DELETE ON TABLE public.friend_requests TO authenticated;
GRANT SELECT ON TABLE public.friend_requests TO service_role;
GRANT INSERT ON TABLE public.friend_requests TO service_role;
GRANT UPDATE ON TABLE public.friend_requests TO service_role;
GRANT DELETE ON TABLE public.friend_requests TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.group_members FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.group_members TO authenticated;
GRANT INSERT ON TABLE public.group_members TO authenticated;
GRANT UPDATE ON TABLE public.group_members TO authenticated;
GRANT DELETE ON TABLE public.group_members TO authenticated;
GRANT SELECT ON TABLE public.group_members TO service_role;
GRANT INSERT ON TABLE public.group_members TO service_role;
GRANT UPDATE ON TABLE public.group_members TO service_role;
GRANT DELETE ON TABLE public.group_members TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.groups FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.groups TO authenticated;
GRANT INSERT ON TABLE public.groups TO authenticated;
GRANT UPDATE ON TABLE public.groups TO authenticated;
GRANT DELETE ON TABLE public.groups TO authenticated;
GRANT SELECT ON TABLE public.groups TO service_role;
GRANT INSERT ON TABLE public.groups TO service_role;
GRANT UPDATE ON TABLE public.groups TO service_role;
GRANT DELETE ON TABLE public.groups TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.library_documents FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.library_documents TO authenticated;
GRANT INSERT ON TABLE public.library_documents TO authenticated;
GRANT UPDATE ON TABLE public.library_documents TO authenticated;
GRANT DELETE ON TABLE public.library_documents TO authenticated;
GRANT SELECT ON TABLE public.library_documents TO service_role;
GRANT INSERT ON TABLE public.library_documents TO service_role;
GRANT UPDATE ON TABLE public.library_documents TO service_role;
GRANT DELETE ON TABLE public.library_documents TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.message_reactions FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.message_reactions TO authenticated;
GRANT INSERT ON TABLE public.message_reactions TO authenticated;
GRANT UPDATE ON TABLE public.message_reactions TO authenticated;
GRANT DELETE ON TABLE public.message_reactions TO authenticated;
GRANT SELECT ON TABLE public.message_reactions TO service_role;
GRANT INSERT ON TABLE public.message_reactions TO service_role;
GRANT UPDATE ON TABLE public.message_reactions TO service_role;
GRANT DELETE ON TABLE public.message_reactions TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.message_reads FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.message_reads TO authenticated;
GRANT INSERT ON TABLE public.message_reads TO authenticated;
GRANT UPDATE ON TABLE public.message_reads TO authenticated;
GRANT DELETE ON TABLE public.message_reads TO authenticated;
GRANT SELECT ON TABLE public.message_reads TO service_role;
GRANT INSERT ON TABLE public.message_reads TO service_role;
GRANT UPDATE ON TABLE public.message_reads TO service_role;
GRANT DELETE ON TABLE public.message_reads TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.messages FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.messages TO authenticated;
GRANT INSERT ON TABLE public.messages TO authenticated;
GRANT DELETE ON TABLE public.messages TO authenticated;
GRANT SELECT ON TABLE public.messages TO service_role;
GRANT INSERT ON TABLE public.messages TO service_role;
GRANT UPDATE ON TABLE public.messages TO service_role;
GRANT DELETE ON TABLE public.messages TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.notifications FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.notifications TO authenticated;
GRANT INSERT ON TABLE public.notifications TO authenticated;
GRANT UPDATE ON TABLE public.notifications TO authenticated;
GRANT DELETE ON TABLE public.notifications TO authenticated;
GRANT SELECT ON TABLE public.notifications TO service_role;
GRANT INSERT ON TABLE public.notifications TO service_role;
GRANT UPDATE ON TABLE public.notifications TO service_role;
GRANT DELETE ON TABLE public.notifications TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.payment_transactions FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.payment_transactions TO service_role;
GRANT INSERT ON TABLE public.payment_transactions TO service_role;
GRANT UPDATE ON TABLE public.payment_transactions TO service_role;
GRANT DELETE ON TABLE public.payment_transactions TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.places FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.places TO authenticated;
GRANT INSERT ON TABLE public.places TO authenticated;
GRANT UPDATE ON TABLE public.places TO authenticated;
GRANT DELETE ON TABLE public.places TO authenticated;
GRANT SELECT ON TABLE public.places TO service_role;
GRANT INSERT ON TABLE public.places TO service_role;
GRANT UPDATE ON TABLE public.places TO service_role;
GRANT DELETE ON TABLE public.places TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.post_likes FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.post_likes TO authenticated;
GRANT INSERT ON TABLE public.post_likes TO authenticated;
GRANT UPDATE ON TABLE public.post_likes TO authenticated;
GRANT DELETE ON TABLE public.post_likes TO authenticated;
GRANT SELECT ON TABLE public.post_likes TO service_role;
GRANT INSERT ON TABLE public.post_likes TO service_role;
GRANT UPDATE ON TABLE public.post_likes TO service_role;
GRANT DELETE ON TABLE public.post_likes TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.post_media FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.post_media TO authenticated;
GRANT INSERT ON TABLE public.post_media TO authenticated;
GRANT DELETE ON TABLE public.post_media TO authenticated;
GRANT SELECT ON TABLE public.post_media TO service_role;
GRANT INSERT ON TABLE public.post_media TO service_role;
GRANT UPDATE ON TABLE public.post_media TO service_role;
GRANT DELETE ON TABLE public.post_media TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.posts FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.posts TO authenticated;
GRANT INSERT ON TABLE public.posts TO authenticated;
GRANT UPDATE ON TABLE public.posts TO authenticated;
GRANT DELETE ON TABLE public.posts TO authenticated;
GRANT SELECT ON TABLE public.posts TO service_role;
GRANT INSERT ON TABLE public.posts TO service_role;
GRANT UPDATE ON TABLE public.posts TO service_role;
GRANT DELETE ON TABLE public.posts TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.product_favorites FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.product_favorites TO authenticated;
GRANT INSERT ON TABLE public.product_favorites TO authenticated;
GRANT DELETE ON TABLE public.product_favorites TO authenticated;
GRANT SELECT ON TABLE public.product_favorites TO service_role;
GRANT INSERT ON TABLE public.product_favorites TO service_role;
GRANT UPDATE ON TABLE public.product_favorites TO service_role;
GRANT DELETE ON TABLE public.product_favorites TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.products FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.products TO authenticated;
GRANT INSERT ON TABLE public.products TO authenticated;
GRANT UPDATE ON TABLE public.products TO authenticated;
GRANT DELETE ON TABLE public.products TO authenticated;
GRANT SELECT ON TABLE public.products TO service_role;
GRANT INSERT ON TABLE public.products TO service_role;
GRANT UPDATE ON TABLE public.products TO service_role;
GRANT DELETE ON TABLE public.products TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.profile_private_details FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.profile_private_details TO authenticated;
GRANT INSERT ON TABLE public.profile_private_details TO authenticated;
GRANT UPDATE ON TABLE public.profile_private_details TO authenticated;
GRANT DELETE ON TABLE public.profile_private_details TO authenticated;
GRANT SELECT ON TABLE public.profile_private_details TO service_role;
GRANT INSERT ON TABLE public.profile_private_details TO service_role;
GRANT UPDATE ON TABLE public.profile_private_details TO service_role;
GRANT DELETE ON TABLE public.profile_private_details TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.profiles FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT INSERT ON TABLE public.profiles TO authenticated;
GRANT UPDATE ON TABLE public.profiles TO authenticated;
GRANT DELETE ON TABLE public.profiles TO authenticated;
GRANT SELECT ON TABLE public.profiles TO service_role;
GRANT INSERT ON TABLE public.profiles TO service_role;
GRANT UPDATE ON TABLE public.profiles TO service_role;
GRANT DELETE ON TABLE public.profiles TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.reports FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.reports TO authenticated;
GRANT DELETE ON TABLE public.reports TO authenticated;
GRANT SELECT ON TABLE public.reports TO service_role;
GRANT INSERT ON TABLE public.reports TO service_role;
GRANT UPDATE ON TABLE public.reports TO service_role;
GRANT DELETE ON TABLE public.reports TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.saved_posts FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.saved_posts TO authenticated;
GRANT INSERT ON TABLE public.saved_posts TO authenticated;
GRANT UPDATE ON TABLE public.saved_posts TO authenticated;
GRANT DELETE ON TABLE public.saved_posts TO authenticated;
GRANT SELECT ON TABLE public.saved_posts TO service_role;
GRANT INSERT ON TABLE public.saved_posts TO service_role;
GRANT UPDATE ON TABLE public.saved_posts TO service_role;
GRANT DELETE ON TABLE public.saved_posts TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.stories FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.stories TO authenticated;
GRANT INSERT ON TABLE public.stories TO authenticated;
GRANT DELETE ON TABLE public.stories TO authenticated;
GRANT SELECT ON TABLE public.stories TO service_role;
GRANT INSERT ON TABLE public.stories TO service_role;
GRANT UPDATE ON TABLE public.stories TO service_role;
GRANT DELETE ON TABLE public.stories TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.user_blocks FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.user_blocks TO authenticated;
GRANT INSERT ON TABLE public.user_blocks TO authenticated;
GRANT UPDATE ON TABLE public.user_blocks TO authenticated;
GRANT DELETE ON TABLE public.user_blocks TO authenticated;
GRANT SELECT ON TABLE public.user_blocks TO service_role;
GRANT INSERT ON TABLE public.user_blocks TO service_role;
GRANT UPDATE ON TABLE public.user_blocks TO service_role;
GRANT DELETE ON TABLE public.user_blocks TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.user_presence FROM PUBLIC, anon, authenticated, service_role;GRANT SELECT ON TABLE public.user_presence TO authenticated;
GRANT INSERT ON TABLE public.user_presence TO authenticated;
GRANT UPDATE ON TABLE public.user_presence TO authenticated;
GRANT DELETE ON TABLE public.user_presence TO authenticated;
GRANT SELECT ON TABLE public.user_presence TO service_role;
GRANT INSERT ON TABLE public.user_presence TO service_role;
GRANT UPDATE ON TABLE public.user_presence TO service_role;
GRANT DELETE ON TABLE public.user_presence TO service_role;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

REVOKE EXECUTE ON FUNCTION private.is_conversation_member(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.is_conversation_member(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.is_conversation_creator(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.is_conversation_creator(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.is_not_blocked(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.is_not_blocked(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.are_friends(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.are_friends(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.guard_friend_request_update() FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.notify_rim_activity() FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.is_group_chat_member(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.is_group_chat_member(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.is_group_chat_member_for_user(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.is_group_chat_member_for_user(uuid, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.enforce_post_media_limits() FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.enforce_post_media_limits() TO anon;
GRANT EXECUTE ON FUNCTION private.enforce_post_media_limits() TO authenticated;
GRANT EXECUTE ON FUNCTION private.enforce_post_media_limits() TO service_role;

REVOKE EXECUTE ON FUNCTION private.are_friends(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.are_friends(uuid, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.can_view_profile(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.can_view_profile(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.can_send_friend_request(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.can_send_friend_request(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.guard_friend_request_transition() FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.guard_friend_request_transition() TO anon;
GRANT EXECUTE ON FUNCTION private.guard_friend_request_transition() TO authenticated;
GRANT EXECUTE ON FUNCTION private.guard_friend_request_transition() TO service_role;

REVOKE EXECUTE ON FUNCTION private.profile_age_years(date) FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.enforce_account_preferences_age() FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.sync_profile_public_city(uuid) FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.profile_private_details_after_change() FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.account_preferences_after_change() FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.prevent_birth_date_change() FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.validate_profile_private_details() FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.bootstrap_profile_privacy() FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_visible_profile_demographics(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION public.get_visible_profile_demographics(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_visible_profile_demographics(uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION public.search_member_directory(text, integer) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION public.search_member_directory(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_member_directory(text, integer) TO service_role;

REVOKE EXECUTE ON FUNCTION private.normalize_profile_username() FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.normalize_profile_username() TO anon;
GRANT EXECUTE ON FUNCTION private.normalize_profile_username() TO authenticated;
GRANT EXECUTE ON FUNCTION private.normalize_profile_username() TO service_role;

REVOKE EXECUTE ON FUNCTION private.get_visible_profile_demographics_internal(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.get_visible_profile_demographics_internal(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.search_member_directory_internal(text, integer) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.search_member_directory_internal(text, integer) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.consume_auth_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION public.consume_auth_rate_limit(text, integer, integer) TO service_role;

REVOKE EXECUTE ON FUNCTION public.is_report_moderator() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_report_moderator() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_report_moderator() TO service_role;

REVOKE EXECUTE ON FUNCTION public.set_report_review_audit() FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION public.set_report_review_audit() TO anon;
GRANT EXECUTE ON FUNCTION public.set_report_review_audit() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_report_review_audit() TO service_role;

REVOKE EXECUTE ON FUNCTION private.chat_preference_enabled(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.chat_preference_enabled(uuid, uuid, text) TO anon;
GRANT EXECUTE ON FUNCTION private.chat_preference_enabled(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.chat_preference_enabled(uuid, uuid, text) TO service_role;

REVOKE EXECUTE ON FUNCTION private.can_view_presence(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.can_view_presence(uuid) TO anon;
GRANT EXECUTE ON FUNCTION private.can_view_presence(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_presence(uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION private.can_view_chat_activity(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.can_view_chat_activity(uuid, uuid) TO anon;
GRANT EXECUTE ON FUNCTION private.can_view_chat_activity(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_chat_activity(uuid, uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION private.can_view_message_read_receipt(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.can_view_message_read_receipt(uuid, uuid) TO anon;
GRANT EXECUTE ON FUNCTION private.can_view_message_read_receipt(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_message_read_receipt(uuid, uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION public.search_discoverable_profiles(text) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION public.search_discoverable_profiles(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_discoverable_profiles(text) TO service_role;

REVOKE EXECUTE ON FUNCTION private.search_discoverable_profiles(text) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.search_discoverable_profiles(text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION private.validate_message_thread_links() FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.validate_message_thread_links() TO anon;
GRANT EXECUTE ON FUNCTION private.validate_message_thread_links() TO authenticated;
GRANT EXECUTE ON FUNCTION private.validate_message_thread_links() TO service_role;

REVOKE EXECUTE ON FUNCTION public.rim_record_call_log(uuid) FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION public.rim_record_call_log(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rim_record_call_log(uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION private.guard_call_session_update() FROM PUBLIC, anon, authenticated, service_role;GRANT EXECUTE ON FUNCTION private.guard_call_session_update() TO anon;
GRANT EXECUTE ON FUNCTION private.guard_call_session_update() TO authenticated;
GRANT EXECUTE ON FUNCTION private.guard_call_session_update() TO service_role;

-- Service-role permissions (the live service_role has full access to application-owned tables).
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA private TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA private TO service_role;

-- Column-level privileges are security-relevant and are not represented by table grants.
-- Message edits are restricted to the four mutable content/attachment columns.
GRANT UPDATE (attachment_path, attachment_type, body, edited_at)
  ON TABLE public.messages TO authenticated;

-- Reporting clients may submit only the report payload columns; status remains server/moderator controlled.
GRANT INSERT (reason, reporter_id, target_id, target_type)
  ON TABLE public.reports TO authenticated;
GRANT UPDATE (status)
  ON TABLE public.reports TO authenticated;



-- ===== Messenger Suite v100 database delta (applied 2026-12-02) =====
-- This is the current state patch after the original production schema snapshot.
-- Messenger v100: durable per-user conversation controls, saved/hidden messages,
-- pinned messages, expanded reactions, and server-enforced message edit/delete windows.

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.conversation_preferences
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz,
  ADD COLUMN IF NOT EXISTS is_favorite boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS muted_until timestamptz,
  ADD COLUMN IF NOT EXISTS theme_key text NOT NULL DEFAULT 'default';

ALTER TABLE public.conversation_preferences
  DROP CONSTRAINT IF EXISTS conversation_preferences_theme_key_check;
ALTER TABLE public.conversation_preferences
  ADD CONSTRAINT conversation_preferences_theme_key_check
  CHECK (theme_key IN ('default','emerald','ocean','violet','sunset','dark'));

ALTER TABLE public.message_reactions
  DROP CONSTRAINT IF EXISTS message_reactions_emoji_check;
ALTER TABLE public.message_reactions
  ADD CONSTRAINT message_reactions_emoji_check
  CHECK (char_length(emoji) BETWEEN 1 AND 16);

CREATE TABLE IF NOT EXISTS public.message_hidden_for_users (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hidden_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id,user_id)
);
ALTER TABLE public.message_hidden_for_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.message_hidden_for_users FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.message_hidden_for_users TO authenticated;
GRANT ALL ON TABLE public.message_hidden_for_users TO service_role;
CREATE POLICY message_hidden_select_self_member
  ON public.message_hidden_for_users FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_hidden_for_users.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY message_hidden_insert_self_member
  ON public.message_hidden_for_users FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_hidden_for_users.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY message_hidden_delete_self_member
  ON public.message_hidden_for_users FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_hidden_for_users.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );

CREATE TABLE IF NOT EXISTS public.saved_messages (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id,user_id)
);
ALTER TABLE public.saved_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.saved_messages FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.saved_messages TO authenticated;
GRANT ALL ON TABLE public.saved_messages TO service_role;
CREATE POLICY saved_messages_select_self_member
  ON public.saved_messages FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = saved_messages.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY saved_messages_insert_self_member
  ON public.saved_messages FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = saved_messages.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY saved_messages_delete_self_member
  ON public.saved_messages FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = saved_messages.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );

CREATE TABLE IF NOT EXISTS public.message_pins (
  message_id uuid PRIMARY KEY REFERENCES public.messages(id) ON DELETE CASCADE,
  pinned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pinned_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);
ALTER TABLE public.message_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.message_pins FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.message_pins TO authenticated;
GRANT ALL ON TABLE public.message_pins TO service_role;
CREATE POLICY message_pins_select_members
  ON public.message_pins FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_pins.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY message_pins_insert_member_self
  ON public.message_pins FOR INSERT TO authenticated
  WITH CHECK (
    pinned_by = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_pins.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );
CREATE POLICY message_pins_delete_members
  ON public.message_pins FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_pins.message_id
        AND private.is_conversation_member(m.conversation_id)
    )
  );

CREATE INDEX IF NOT EXISTS message_hidden_user_time_idx
  ON public.message_hidden_for_users(user_id,hidden_at DESC);
CREATE INDEX IF NOT EXISTS saved_messages_user_time_idx
  ON public.saved_messages(user_id,saved_at DESC);
CREATE INDEX IF NOT EXISTS message_pins_expiry_idx
  ON public.message_pins(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS messages_deleted_at_idx
  ON public.messages(conversation_id,deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS conversation_preferences_user_archived_idx
  ON public.conversation_preferences(user_id,archived_at);
CREATE INDEX IF NOT EXISTS conversation_preferences_user_pinned_idx
  ON public.conversation_preferences(user_id,pinned_at DESC);
CREATE INDEX IF NOT EXISTS conversation_preferences_user_favorites_idx
  ON public.conversation_preferences(user_id,is_favorite) WHERE is_favorite;

CREATE OR REPLACE FUNCTION private.enforce_message_pin_limit_v100()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_conversation_id uuid;
  v_pin_count integer;
BEGIN
  SELECT m.conversation_id INTO v_conversation_id
  FROM public.messages m
  WHERE m.id = NEW.message_id;

  IF v_conversation_id IS NULL THEN
    RAISE EXCEPTION 'Pinned message is unavailable';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_conversation_id::text, 0)
  );

  SELECT count(*)::integer INTO v_pin_count
  FROM public.message_pins mp
  JOIN public.messages m ON m.id = mp.message_id
  WHERE m.conversation_id = v_conversation_id
    AND (mp.expires_at IS NULL OR mp.expires_at > pg_catalog.now())
    AND mp.message_id <> NEW.message_id;

  IF v_pin_count >= 4 THEN
    RAISE EXCEPTION 'A conversation can have at most four active pinned messages'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER message_pins_limit_v100
  BEFORE INSERT OR UPDATE OF message_id,expires_at
  ON public.message_pins
  FOR EACH ROW EXECUTE FUNCTION private.enforce_message_pin_limit_v100();
REVOKE ALL ON FUNCTION private.enforce_message_pin_limit_v100() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.enforce_message_pin_limit_v100() TO service_role;

CREATE OR REPLACE FUNCTION private.guard_message_mutations_v100()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_now timestamptz := pg_catalog.now();
BEGIN
  IF v_uid IS NULL OR OLD.sender_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Only the message sender may edit or withdraw this message'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
     OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.reply_to_id IS DISTINCT FROM OLD.reply_to_id
     OR NEW.audio_duration_seconds IS DISTINCT FROM OLD.audio_duration_seconds
     OR NEW.call_session_id IS DISTINCT FROM OLD.call_session_id THEN
    RAISE EXCEPTION 'Message identity and thread links are immutable'
      USING ERRCODE = '22023';
  END IF;

  IF OLD.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'A withdrawn message cannot be changed again'
      USING ERRCODE = '22023';
  END IF;

  IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
    IF NEW.deleted_at IS NULL OR NEW.deleted_by IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'Invalid message withdrawal'
        USING ERRCODE = '22023';
    END IF;
    IF OLD.created_at < v_now - interval '48 hours' THEN
      RAISE EXCEPTION 'The message withdrawal period has expired'
        USING ERRCODE = '22023';
    END IF;
    NEW.deleted_at := v_now;
    NEW.deleted_by := v_uid;
    NEW.body := 'تم حذف هذه الرسالة';
    NEW.attachment_path := NULL;
    NEW.attachment_type := NULL;
    NEW.edited_at := NULL;
    RETURN NEW;
  END IF;

  IF NEW.deleted_by IS DISTINCT FROM OLD.deleted_by
     OR NEW.attachment_path IS DISTINCT FROM OLD.attachment_path
     OR NEW.attachment_type IS DISTINCT FROM OLD.attachment_type
     OR NEW.edited_at IS DISTINCT FROM OLD.edited_at THEN
    RAISE EXCEPTION 'Only message text may be edited'
      USING ERRCODE = '22023';
  END IF;

  IF NEW.body IS DISTINCT FROM OLD.body THEN
    IF OLD.created_at < v_now - interval '15 minutes' THEN
      RAISE EXCEPTION 'The message edit period has expired'
        USING ERRCODE = '22023';
    END IF;
    IF pg_catalog.char_length(NEW.body) < 1 OR pg_catalog.char_length(NEW.body) > 5000 THEN
      RAISE EXCEPTION 'The edited message length is invalid'
        USING ERRCODE = '22023';
    END IF;
    NEW.edited_at := v_now;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER messages_guard_mutations_v100
  BEFORE UPDATE OF body,edited_at,deleted_at,deleted_by,attachment_path,attachment_type
  ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.guard_message_mutations_v100();
REVOKE ALL ON FUNCTION private.guard_message_mutations_v100() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.guard_message_mutations_v100() TO service_role;

DROP POLICY IF EXISTS messages_update_sender ON public.messages;
CREATE POLICY messages_update_sender
  ON public.messages FOR UPDATE TO authenticated
  USING (
    sender_id = (SELECT auth.uid())
    AND created_at >= now() - interval '48 hours'
    AND private.is_conversation_member(conversation_id)
  )
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND created_at >= now() - interval '48 hours'
    AND private.is_conversation_member(conversation_id)
  );

DROP POLICY IF EXISTS messages_delete_sender ON public.messages;
REVOKE DELETE ON TABLE public.messages FROM authenticated;
GRANT UPDATE (body,edited_at,deleted_at,deleted_by) ON TABLE public.messages TO authenticated;

-- Per-conversation notification mute behavior.
-- Respect per-conversation mute preferences when creating in-app message notifications.
CREATE OR REPLACE FUNCTION private.notify_rim_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_recipient uuid;
  v_actor uuid;
  v_kind text;
  v_entity uuid;
  v_member record;
  v_enabled boolean;
begin
  if tg_table_name = 'post_likes' then
    if new.user_id is distinct from (select auth.uid()) then return new; end if;
    select p.author_id into v_recipient from public.posts p where p.id = new.post_id;
    v_actor := new.user_id; v_kind := 'like'; v_entity := new.post_id;
    v_enabled := true;
    select coalesce(ap.notify_likes,true) into v_enabled
      from public.account_preferences ap where ap.user_id=v_recipient;

  elsif tg_table_name = 'comments' then
    if new.author_id is distinct from (select auth.uid()) then return new; end if;
    select p.author_id into v_recipient from public.posts p where p.id = new.post_id;
    v_actor := new.author_id; v_kind := 'comment'; v_entity := new.post_id;
    v_enabled := true;
    select coalesce(ap.notify_comments,true) into v_enabled
      from public.account_preferences ap where ap.user_id=v_recipient;

  elsif tg_table_name = 'friend_requests' then
    if tg_op = 'INSERT' then
      if new.sender_id is distinct from (select auth.uid()) or new.status <> 'pending' then return new; end if;
      v_recipient := new.recipient_id; v_actor := new.sender_id; v_kind := 'friend_request'; v_entity := new.id;
    elsif tg_op = 'UPDATE' then
      if new.status <> 'accepted' or old.status = 'accepted'
         or new.recipient_id is distinct from (select auth.uid()) then return new; end if;
      v_recipient := new.sender_id; v_actor := new.recipient_id; v_kind := 'friend_accepted'; v_entity := new.id;
    end if;
    v_enabled := true;
    select coalesce(ap.notify_friend_requests,true) into v_enabled
      from public.account_preferences ap where ap.user_id=v_recipient;

  elsif tg_table_name = 'messages' then
    if new.sender_id is distinct from (select auth.uid()) then return new; end if;
    for v_member in
      select cm.user_id
      from public.conversation_members cm
      where cm.conversation_id = new.conversation_id
        and cm.user_id <> new.sender_id
    loop
      v_enabled := true;
      select coalesce(ap.notify_messages,true) into v_enabled
        from public.account_preferences ap where ap.user_id=v_member.user_id;
      IF EXISTS (
        SELECT 1
        FROM public.conversation_preferences cp
        WHERE cp.conversation_id = new.conversation_id
          AND cp.user_id = v_member.user_id
          AND cp.muted_until > pg_catalog.now()
      ) THEN
        v_enabled := false;
      END IF;

      if coalesce(v_enabled,true) then
        insert into public.notifications(recipient_id, actor_id, kind, entity_id)
        values (v_member.user_id, new.sender_id, 'message', new.conversation_id);
      end if;
    end loop;
    return new;
  end if;

  if v_recipient is not null and v_actor is not null
     and v_recipient <> v_actor and coalesce(v_enabled,true) then
    insert into public.notifications(recipient_id, actor_id, kind, entity_id)
    values (v_recipient, v_actor, v_kind, v_entity);
  end if;
  return new;
end;
$function$;


-- ===== legacy messenger compatibility bridge =====
-- Compatibility bridge for the still-serving v93 UI.
-- The new v100 UI uses soft withdrawal through UPDATE; the old UI sends DELETE.
-- Keep the legacy path working only for the sender and only within the same
-- 48-hour withdrawal window while the v100 frontend awaits deployment.

GRANT DELETE ON TABLE public.messages TO authenticated;

DROP POLICY IF EXISTS messages_delete_sender ON public.messages;
CREATE POLICY messages_delete_sender
  ON public.messages FOR DELETE TO authenticated
  USING (
    sender_id = (SELECT auth.uid())
    AND created_at >= now() - interval '48 hours'
    AND private.is_conversation_member(conversation_id)
  );

COMMENT ON POLICY messages_delete_sender ON public.messages IS
  'Temporary v100 compatibility for the legacy messenger client. Restricted to the sender and 48-hour window; v100 frontend uses soft withdrawal.';


-- ===== group collaboration v102 =====

-- Source migration: supabase/migrations/20261202231403_group_collaboration_tools_v102.sql
-- Group collaboration v102: moderation, polls, and shared events.
-- All member data is protected by membership-aware RLS.

CREATE OR REPLACE FUNCTION private.is_group_member(target_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM public.group_members gm
       WHERE gm.group_id = target_group_id
         AND gm.user_id = (SELECT auth.uid())
     );
$function$;

CREATE OR REPLACE FUNCTION private.is_group_owner(target_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM public.groups g
       WHERE g.id = target_group_id
         AND g.created_by = (SELECT auth.uid())
     );
$function$;

CREATE OR REPLACE FUNCTION private.is_group_admin(target_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.is_group_owner(target_group_id)
      OR EXISTS (
        SELECT 1 FROM public.group_members gm
        WHERE gm.group_id = target_group_id
          AND gm.user_id = (SELECT auth.uid())
          AND gm.role IN ('owner','moderator')
      );
$function$;

REVOKE ALL ON FUNCTION private.is_group_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_group_owner(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_group_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_group_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_group_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_group_admin(uuid) TO authenticated;

-- Owners and moderators can moderate members; moderators can only remove regular members.
DROP POLICY IF EXISTS group_members_read ON public.group_members;
CREATE POLICY group_members_read_v102
  ON public.group_members FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR private.is_group_member(group_id)
    OR private.is_group_owner(group_id)
  );

DROP POLICY IF EXISTS group_members_delete_owner_or_self ON public.group_members;
CREATE POLICY group_members_delete_owner_moderator_or_self_v102
  ON public.group_members FOR DELETE TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND role <> 'owner')
    OR (
      user_id <> (SELECT auth.uid())
      AND private.is_group_admin(group_id)
      AND (
        private.is_group_owner(group_id)
        OR role = 'member'
      )
    )
  );

DROP POLICY IF EXISTS group_members_update_owner_roles_v102 ON public.group_members;
CREATE POLICY group_members_update_owner_roles_v102
  ON public.group_members FOR UPDATE TO authenticated
  USING (
    private.is_group_owner(group_id)
    AND user_id <> (SELECT auth.uid())
    AND role <> 'owner'
  )
  WITH CHECK (
    private.is_group_owner(group_id)
    AND user_id <> (SELECT auth.uid())
    AND role IN ('member','moderator')
  );

CREATE OR REPLACE FUNCTION private.guard_group_member_update_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
    RAISE EXCEPTION 'Group membership identity is immutable'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role
     AND NOT private.is_group_owner(OLD.group_id) THEN
    RAISE EXCEPTION 'Only the group owner may change member roles'
      USING ERRCODE = '42501';
  END IF;
  IF OLD.role = 'owner' OR NEW.role = 'owner' THEN
    RAISE EXCEPTION 'Group ownership cannot be changed through member-role editing'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_members_guard_update_v102 ON public.group_members;
CREATE TRIGGER group_members_guard_update_v102
  BEFORE UPDATE ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_member_update_v102();
REVOKE ALL ON FUNCTION private.guard_group_member_update_v102() FROM PUBLIC, anon, authenticated, service_role;

-- Keep the chat roster aligned when an administrator removes a group member.
DROP POLICY IF EXISTS conversation_members_delete_group_admin_v102 ON public.conversation_members;
CREATE POLICY conversation_members_delete_group_admin_v102
  ON public.conversation_members FOR DELETE TO authenticated
  USING (
    user_id <> (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.conversations c
      JOIN public.group_members target_member
        ON target_member.group_id = c.group_id
       AND target_member.user_id = conversation_members.user_id
      WHERE c.id = conversation_members.conversation_id
        AND c.is_group = true
        AND c.group_id IS NOT NULL
        AND private.is_group_admin(c.group_id)
        AND (
          private.is_group_owner(c.group_id)
          OR target_member.role = 'member'
        )
    )
  );

-- The group owner may update the chat title, but cannot reassign the room.
DROP POLICY IF EXISTS conversations_update_group_owner_v102 ON public.conversations;
CREATE POLICY conversations_update_group_owner_v102
  ON public.conversations FOR UPDATE TO authenticated
  USING (group_id IS NOT NULL AND private.is_group_owner(group_id))
  WITH CHECK (group_id IS NOT NULL AND private.is_group_owner(group_id));

CREATE OR REPLACE FUNCTION private.guard_group_conversation_update_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.is_group IS DISTINCT FROM OLD.is_group
     OR NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Group conversation identity is immutable'
      USING ERRCODE = '42501';
  END IF;
  IF OLD.group_id IS NULL OR NOT private.is_group_owner(OLD.group_id) THEN
    RAISE EXCEPTION 'Only the group owner may rename this conversation'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_conversations_guard_update_v102 ON public.conversations;
CREATE TRIGGER group_conversations_guard_update_v102
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW
  WHEN (OLD.group_id IS NOT NULL)
  EXECUTE FUNCTION private.guard_group_conversation_update_v102();
REVOKE ALL ON FUNCTION private.guard_group_conversation_update_v102() FROM PUBLIC, anon, authenticated, service_role;

-- Groups that are private should still be visible to their existing members.
DROP POLICY IF EXISTS groups_read_public ON public.groups;
CREATE POLICY groups_read_public_v102
  ON public.groups FOR SELECT TO authenticated
  USING (
    visibility = 'public'
    OR created_by = (SELECT auth.uid())
    OR private.is_group_member(id)
  );

CREATE TABLE IF NOT EXISTS public.group_polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question text NOT NULL CHECK (char_length(question) BETWEEN 3 AND 180),
  is_closed boolean NOT NULL DEFAULT false,
  closes_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_polls_group_created_idx
  ON public.group_polls(group_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.group_poll_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.group_polls(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 100),
  sort_order smallint NOT NULL DEFAULT 0,
  CONSTRAINT group_poll_options_poll_id_id_unique UNIQUE (poll_id,id)
);
CREATE INDEX IF NOT EXISTS group_poll_options_poll_order_idx
  ON public.group_poll_options(poll_id,sort_order,id);

CREATE TABLE IF NOT EXISTS public.group_poll_votes (
  poll_id uuid NOT NULL REFERENCES public.group_polls(id) ON DELETE CASCADE,
  option_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id,user_id),
  CONSTRAINT group_poll_votes_option_belongs_to_poll_fk
    FOREIGN KEY (poll_id,option_id)
    REFERENCES public.group_poll_options(poll_id,id)
    ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS group_poll_votes_option_idx
  ON public.group_poll_votes(poll_id,option_id);

ALTER TABLE public.group_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_poll_votes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.group_polls FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.group_poll_options FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.group_poll_votes FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, UPDATE ON TABLE public.group_polls TO authenticated;
GRANT SELECT ON TABLE public.group_poll_options TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.group_poll_votes TO authenticated;
GRANT ALL ON TABLE public.group_polls TO service_role;
GRANT ALL ON TABLE public.group_poll_options TO service_role;
GRANT ALL ON TABLE public.group_poll_votes TO service_role;

CREATE POLICY group_polls_read_members_v102
  ON public.group_polls FOR SELECT TO authenticated
  USING (private.is_group_member(group_id));
CREATE POLICY group_polls_update_admin_v102
  ON public.group_polls FOR UPDATE TO authenticated
  USING (
    private.is_group_member(group_id)
    AND (created_by = (SELECT auth.uid()) OR private.is_group_admin(group_id))
  )
  WITH CHECK (
    private.is_group_member(group_id)
    AND (created_by = (SELECT auth.uid()) OR private.is_group_admin(group_id))
  );

CREATE POLICY group_poll_options_read_members_v102
  ON public.group_poll_options FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_options.poll_id
        AND private.is_group_member(p.group_id)
    )
  );

CREATE POLICY group_poll_votes_read_members_v102
  ON public.group_poll_votes FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
    )
  );
CREATE POLICY group_poll_votes_insert_own_open_v102
  ON public.group_poll_votes FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
        AND p.is_closed = false
        AND (p.closes_at IS NULL OR p.closes_at > now())
    )
  );
CREATE POLICY group_poll_votes_update_own_open_v102
  ON public.group_poll_votes FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
        AND p.is_closed = false
        AND (p.closes_at IS NULL OR p.closes_at > now())
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
        AND p.is_closed = false
        AND (p.closes_at IS NULL OR p.closes_at > now())
    )
  );

-- A SECURITY DEFINER RPC is used only for atomic poll+options creation.
-- It validates the authenticated caller and current group membership explicitly.
CREATE OR REPLACE FUNCTION public.rim_create_group_poll_v102(
  target_group_id uuid,
  poll_question text,
  poll_options text[],
  poll_closes_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_poll_id uuid := pg_catalog.gen_random_uuid();
  v_option text;
  v_order smallint := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT private.is_group_member(target_group_id) THEN
    RAISE EXCEPTION 'Only group members can create polls' USING ERRCODE = '42501';
  END IF;
  IF poll_question IS NULL OR pg_catalog.char_length(pg_catalog.btrim(poll_question)) NOT BETWEEN 3 AND 180 THEN
    RAISE EXCEPTION 'Poll question must contain 3 to 180 characters' USING ERRCODE = '22023';
  END IF;
  IF poll_options IS NULL OR COALESCE(pg_catalog.array_length(poll_options,1),0) NOT BETWEEN 2 AND 6 THEN
    RAISE EXCEPTION 'A poll must contain between 2 and 6 options' USING ERRCODE = '22023';
  END IF;
  IF poll_closes_at IS NOT NULL AND poll_closes_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'Poll close time must be in the future' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM (
      SELECT pg_catalog.lower(pg_catalog.btrim(value)) AS normalized
      FROM pg_catalog.unnest(poll_options) AS options(value)
      GROUP BY 1 HAVING pg_catalog.count(*) > 1
    ) duplicates
  ) THEN
    RAISE EXCEPTION 'Poll options must be unique' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.unnest(poll_options) AS options(value)
    WHERE pg_catalog.char_length(pg_catalog.btrim(value)) NOT BETWEEN 1 AND 100
  ) THEN
    RAISE EXCEPTION 'Each poll option must contain 1 to 100 characters' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.group_polls(id,group_id,created_by,question,closes_at)
  VALUES (v_poll_id,target_group_id,v_uid,pg_catalog.btrim(poll_question),poll_closes_at);
  FOR v_option IN
    SELECT pg_catalog.btrim(value)
    FROM pg_catalog.unnest(poll_options) AS options(value)
  LOOP
    INSERT INTO public.group_poll_options(poll_id,label,sort_order)
    VALUES (v_poll_id,v_option,v_order);
    v_order := v_order + 1;
  END LOOP;
  RETURN v_poll_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_create_group_poll_v102(uuid,text,text[],timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_create_group_poll_v102(uuid,text,text[],timestamptz) TO authenticated;

-- Only each member's own vote row is visible; group totals are returned without voter identities.
DROP POLICY IF EXISTS group_poll_votes_read_members_v102 ON public.group_poll_votes;
CREATE POLICY group_poll_votes_read_own_v102
  ON public.group_poll_votes FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_votes.poll_id
        AND private.is_group_member(p.group_id)
    )
  );

CREATE OR REPLACE FUNCTION public.rim_group_poll_results_v102(target_group_id uuid)
RETURNS TABLE(poll_id uuid,option_id uuid,vote_count bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT private.is_group_member(target_group_id) THEN
    RAISE EXCEPTION 'Only group members can view poll results' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT v.poll_id,v.option_id,pg_catalog.count(*) AS vote_count
    FROM public.group_poll_votes v
    JOIN public.group_polls p ON p.id = v.poll_id
    WHERE p.group_id = target_group_id
    GROUP BY v.poll_id,v.option_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_group_poll_results_v102(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_group_poll_results_v102(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.guard_group_poll_update_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.closes_at IS DISTINCT FROM OLD.closes_at THEN
    RAISE EXCEPTION 'Poll identity and voting deadline are immutable'
      USING ERRCODE = '42501';
  END IF;
  IF OLD.is_closed AND NOT NEW.is_closed THEN
    RAISE EXCEPTION 'A closed poll cannot be reopened'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.question IS DISTINCT FROM OLD.question THEN
    IF OLD.created_by IS DISTINCT FROM (SELECT auth.uid())
       OR OLD.created_at < pg_catalog.now() - interval '15 minutes'
       OR OLD.is_closed THEN
      RAISE EXCEPTION 'Only the poll author may edit an open poll within 15 minutes'
        USING ERRCODE = '42501';
    END IF;
    IF pg_catalog.char_length(NEW.question) NOT BETWEEN 3 AND 180 THEN
      RAISE EXCEPTION 'Poll question length is invalid'
        USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_polls_guard_update_v102 ON public.group_polls;
CREATE TRIGGER group_polls_guard_update_v102
  BEFORE UPDATE ON public.group_polls
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_poll_update_v102();
REVOKE ALL ON FUNCTION private.guard_group_poll_update_v102() FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.group_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 800),
  location text NOT NULL DEFAULT '' CHECK (char_length(location) <= 180),
  starts_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_events_group_start_idx
  ON public.group_events(group_id,starts_at ASC);
ALTER TABLE public.group_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.group_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.group_events TO authenticated;
GRANT ALL ON TABLE public.group_events TO service_role;

CREATE POLICY group_events_read_members_v102
  ON public.group_events FOR SELECT TO authenticated
  USING (private.is_group_member(group_id));
CREATE POLICY group_events_insert_members_v102
  ON public.group_events FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND private.is_group_member(group_id)
  );
CREATE POLICY group_events_update_creator_admin_v102
  ON public.group_events FOR UPDATE TO authenticated
  USING (
    private.is_group_member(group_id)
    AND (created_by = (SELECT auth.uid()) OR private.is_group_admin(group_id))
  )
  WITH CHECK (
    private.is_group_member(group_id)
    AND (created_by = (SELECT auth.uid()) OR private.is_group_admin(group_id))
  );

CREATE OR REPLACE FUNCTION private.guard_group_event_update_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Group event identity is immutable'
      USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_events_guard_update_v102 ON public.group_events;
CREATE TRIGGER group_events_guard_update_v102
  BEFORE UPDATE ON public.group_events
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_event_update_v102();
REVOKE ALL ON FUNCTION private.guard_group_event_update_v102() FROM PUBLIC, anon, authenticated, service_role;

-- Realtime keeps polls, votes, and event changes in sync across open group chats.
DO $publication$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'group_polls') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.group_polls;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'group_poll_votes') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.group_poll_votes;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'group_events') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.group_events;
    END IF;
  END IF;
END;
$publication$;


-- Atomic member removal keeps the social roster and the group chat roster consistent.
CREATE OR REPLACE FUNCTION public.rim_remove_group_member_v102(
  target_group_id uuid,
  target_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_target_role text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF target_user_id IS NULL OR target_user_id = v_actor THEN
    RAISE EXCEPTION 'Choose another group member to remove' USING ERRCODE = '22023';
  END IF;
  IF NOT private.is_group_admin(target_group_id) THEN
    RAISE EXCEPTION 'Only group administrators can remove members' USING ERRCODE = '42501';
  END IF;

  SELECT gm.role INTO v_target_role
  FROM public.group_members gm
  WHERE gm.group_id = target_group_id
    AND gm.user_id = target_user_id
  FOR UPDATE;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Group member was not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_target_role = 'owner' THEN
    RAISE EXCEPTION 'The group owner cannot be removed' USING ERRCODE = '42501';
  END IF;
  IF NOT private.is_group_owner(target_group_id) AND v_target_role <> 'member' THEN
    RAISE EXCEPTION 'Moderators may remove regular members only' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.conversation_members cm
  USING public.conversations c
  WHERE c.group_id = target_group_id
    AND c.is_group = true
    AND cm.conversation_id = c.id
    AND cm.user_id = target_user_id;

  DELETE FROM public.group_members gm
  WHERE gm.group_id = target_group_id
    AND gm.user_id = target_user_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_remove_group_member_v102(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_remove_group_member_v102(uuid,uuid) TO authenticated;

-- Update group metadata and the associated chat title in one transaction.
CREATE OR REPLACE FUNCTION public.rim_update_group_details_v102(
  target_group_id uuid,
  group_name text,
  group_description text,
  group_city text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
  DECLARE v_uid uuid := (SELECT auth.uid());
BEGIN
  IF v_uid IS NULL OR NOT private.is_group_owner(target_group_id) THEN
    RAISE EXCEPTION 'Only the group owner can edit group details' USING ERRCODE = '42501';
  END IF;
  IF group_name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(group_name)) NOT BETWEEN 2 AND 70 THEN
    RAISE EXCEPTION 'Group name must contain 2 to 70 characters' USING ERRCODE = '22023';
  END IF;
  IF group_description IS NOT NULL AND pg_catalog.char_length(group_description) > 500 THEN
    RAISE EXCEPTION 'Group description cannot exceed 500 characters' USING ERRCODE = '22023';
  END IF;
  IF group_city IS NOT NULL AND pg_catalog.char_length(group_city) > 100 THEN
    RAISE EXCEPTION 'Group city cannot exceed 100 characters' USING ERRCODE = '22023';
  END IF;

  UPDATE public.groups
  SET name = pg_catalog.btrim(group_name),
      description = COALESCE(group_description,''),
      city = NULLIF(pg_catalog.btrim(COALESCE(group_city,'')),''),
      edited_at = pg_catalog.now()
  WHERE id = target_group_id
    AND created_by = v_uid;

  UPDATE public.conversations
  SET title = pg_catalog.btrim(group_name)
  WHERE group_id = target_group_id
    AND is_group = true;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_update_group_details_v102(uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_update_group_details_v102(uuid,text,text,text) TO authenticated;


CREATE TABLE IF NOT EXISTS public.group_event_responses (
  event_id uuid NOT NULL REFERENCES public.group_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  response text NOT NULL CHECK (response IN ('going','maybe','not_going')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id,user_id)
);
CREATE INDEX IF NOT EXISTS group_event_responses_event_idx
  ON public.group_event_responses(event_id,response);
ALTER TABLE public.group_event_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.group_event_responses FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.group_event_responses TO authenticated;
GRANT ALL ON TABLE public.group_event_responses TO service_role;

CREATE POLICY group_event_responses_read_own_v102
  ON public.group_event_responses FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_events e
      WHERE e.id = group_event_responses.event_id
        AND private.is_group_member(e.group_id)
    )
  );
CREATE POLICY group_event_responses_insert_own_v102
  ON public.group_event_responses FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_events e
      WHERE e.id = group_event_responses.event_id
        AND private.is_group_member(e.group_id)
        AND e.status = 'scheduled'
    )
  );
CREATE POLICY group_event_responses_update_own_v102
  ON public.group_event_responses FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_events e
      WHERE e.id = group_event_responses.event_id
        AND private.is_group_member(e.group_id)
        AND e.status = 'scheduled'
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.group_events e
      WHERE e.id = group_event_responses.event_id
        AND private.is_group_member(e.group_id)
        AND e.status = 'scheduled'
    )
  );

CREATE OR REPLACE FUNCTION public.rim_group_event_response_counts_v102(target_group_id uuid)
RETURNS TABLE(event_id uuid,response text,response_count bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT private.is_group_member(target_group_id) THEN
    RAISE EXCEPTION 'Only group members can view event responses' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT r.event_id,r.response,pg_catalog.count(*) AS response_count
    FROM public.group_event_responses r
    JOIN public.group_events e ON e.id = r.event_id
    WHERE e.group_id = target_group_id
    GROUP BY r.event_id,r.response;
END;
$function$;
REVOKE ALL ON FUNCTION public.rim_group_event_response_counts_v102(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rim_group_event_response_counts_v102(uuid) TO authenticated;

DO $publication_responses$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'group_event_responses'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.group_event_responses;
  END IF;
END;
$publication_responses$;


-- Source migration: supabase/migrations/20261202231436_group_collaboration_policy_tightening_v102.sql
-- Tighten v102 group collaboration: use invoker RPCs where table RLS can enforce access,
-- and consolidate conversation-member deletion into one policy.

ALTER FUNCTION public.rim_create_group_poll_v102(uuid,text,text[],timestamptz) SECURITY INVOKER;
ALTER FUNCTION public.rim_remove_group_member_v102(uuid,uuid) SECURITY INVOKER;
ALTER FUNCTION public.rim_update_group_details_v102(uuid,text,text,text) SECURITY INVOKER;

GRANT INSERT ON TABLE public.group_polls TO authenticated;
GRANT INSERT ON TABLE public.group_poll_options TO authenticated;

CREATE POLICY group_polls_insert_member_v102
  ON public.group_polls FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND private.is_group_member(group_id)
  );

CREATE POLICY group_poll_options_insert_creator_v102
  ON public.group_poll_options FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.group_polls p
      WHERE p.id = group_poll_options.poll_id
        AND p.created_by = (SELECT auth.uid())
        AND private.is_group_member(p.group_id)
        AND p.is_closed = false
    )
  );

DROP POLICY IF EXISTS conversation_members_delete_self ON public.conversation_members;
DROP POLICY IF EXISTS conversation_members_delete_group_admin_v102 ON public.conversation_members;
CREATE POLICY conversation_members_delete_self_or_group_admin_v102
  ON public.conversation_members FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (
      user_id <> (SELECT auth.uid())
      AND EXISTS (
        SELECT 1
        FROM public.conversations c
        JOIN public.group_members target_member
          ON target_member.group_id = c.group_id
         AND target_member.user_id = conversation_members.user_id
        WHERE c.id = conversation_members.conversation_id
          AND c.is_group = true
          AND c.group_id IS NOT NULL
          AND private.is_group_admin(c.group_id)
          AND (
            private.is_group_owner(c.group_id)
            OR target_member.role = 'member'
          )
      )
    )
  );



-- Source migration: supabase/migrations/20261202231533_group_poll_option_integrity_v102.sql
-- Ensure every poll is created atomically with 2-6 valid options.
CREATE OR REPLACE FUNCTION private.guard_group_poll_option_insert_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_count integer;
BEGIN
  SELECT pg_catalog.count(*)::integer INTO v_count
  FROM public.group_poll_options
  WHERE poll_id = NEW.poll_id;

  IF v_count >= 6 THEN
    RAISE EXCEPTION 'A poll can contain at most six options'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS group_poll_options_limit_v102 ON public.group_poll_options;
CREATE TRIGGER group_poll_options_limit_v102
  BEFORE INSERT ON public.group_poll_options
  FOR EACH ROW EXECUTE FUNCTION private.guard_group_poll_option_insert_v102();
REVOKE ALL ON FUNCTION private.guard_group_poll_option_insert_v102() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.enforce_group_poll_option_count_v102()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_count integer;
BEGIN
  SELECT pg_catalog.count(*)::integer INTO v_count
  FROM public.group_poll_options
  WHERE poll_id = NEW.id;

  IF v_count NOT BETWEEN 2 AND 6 THEN
    RAISE EXCEPTION 'A poll must contain between two and six options'
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$function$;
DROP TRIGGER IF EXISTS group_polls_require_options_v102 ON public.group_polls;
CREATE CONSTRAINT TRIGGER group_polls_require_options_v102
  AFTER INSERT ON public.group_polls
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION private.enforce_group_poll_option_count_v102();
REVOKE ALL ON FUNCTION private.enforce_group_poll_option_count_v102() FROM PUBLIC, anon, authenticated, service_role;

