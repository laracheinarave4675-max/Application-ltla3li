# Applied Supabase migration inventory

Generated from the live `rim-mauritania` project on 2026-12-02. This is a **version/name inventory**, not a copy of the historical migration bodies.

- Applied migration records: **60**
- SQL migration files currently tracked under `supabase/migrations/`: **11**
- The executable current-state schema reference is `production_snapshot.sql`.
- Do not infer that historical migrations can be replayed from this inventory alone.

| Version | Migration |
|---|---|
| `20261129161231` | `rim_initial_social_schema` |
| `20261129161243` | `rim_storage_buckets` |
| `20261129161333` | `rim_profile_signup_metadata` |
| `20261129171814` | `rim_activity_notifications_and_realtime` |
| `20261129174003` | `rim_chat_group_media_and_receipts` |
| `20261129175212` | `consolidate_conversation_read_policy` |
| `20261129201651` | `username_password_and_private_unique_phone` |
| `20261129201813` | `account_private_phone_owner_policies` |
| `20261129204014` | `rim_username_phone_auth` |
| `20261129220148` | `social_profile_stories_product_favorites` |
| `20261129220915` | `restrict_social_feature_table_grants` |
| `20261129221731` | `add_post_media_images_videos` |
| `20261129222226` | `allow_media_only_posts` |
| `20261129223014` | `enforce_post_media_attachment_limits` |
| `20261129232004` | `allow_authors_to_edit_comments_and_track_edits` |
| `20261129232041` | `allow_post_owners_to_moderate_comments` |
| `20261129232320` | `add_product_edit_tracking_and_new_brand_default` |
| `20261129232826` | `add_message_edit_tracking` |
| `20261129235038` | `v29_profile_privacy_preferences_groups_places_and_avatar_stability` |
| `20261129235855` | `v29_allow_group_owners_to_review_private_members` |
| `20261130072824` | `v29_1_post_media_privacy_alignment` |
| `20261130080126` | `friend_request_center_and_no_self_requests` |
| `20261130080932` | `private_post_media_signed_access` |
| `20261130124334` | `friends_request_delete_v32` |
| `20261130130758` | `friend_request_state_machine_v33` |
| `20261130161746` | `security_hardening_conversation_membership_and_payments` |
| `20261130161747` | `enforce_unique_normalized_profile_usernames` |
| `20261130161750` | `move_profile_rpc_definers_to_private_schema` |
| `20261130161752` | `persistent_auth_rate_limits` |
| `20261130161858` | `consolidate_permissive_delete_policies` |
| `20261130163717` | `revoke_anon_and_nonessential_authenticated_privileges` |
| `20261130170506` | `allow_duplicate_profile_usernames` |
| `20261130182356` | `secure_report_moderation_workflow` |
| `20261130182542` | `index_report_reviewers_and_merge_read_policy` |
| `20261201065908` | `account_recovery_codes` |
| `20261201071709` | `add_private_chat_presence` |
| `20261201073732` | `chat_privacy_receipts_activity_media_v49` |
| `20261201074154` | `allow_self_cleanup_message_receipts_v49` |
| `20261201074935` | `tighten_chat_state_membership_policies_v49` |
| `20261201081336` | `chat_calls_gif_support_v50` |
| `20261201081920` | `enforce_chat_block_and_private_call_signals_v50` |
| `20261201085744` | `restrict_messages_update_columns` |
| `20261201085747` | `group_media_read_policy` |
| `20261201131105` | `dedupe_direct_conversations_and_get_or_create` |
| `20261201131220` | `make_direct_conversation_creation_atomic` |
| `20261201133339` | `atomic_direct_conversations` |
| `20261201204253` | `fix_chat_upsert_rls_and_attachment_types` |
| `20261202124850` | `chat_security_and_policy_performance_v73` |
| `20261202125001` | `restrict_calls_to_direct_conversations_v74` |
| `20261202164851` | `fix_group_media_storage_read_policy` |
| `20261202164936` | `qualify_group_media_object_path_in_storage_policy` |
| `20261202170730` | `account_recovery_codes_constraints` |
| `20261202204528` | `harden_call_log_search_path` |
| `20261202210040` | `restrict_report_moderator_predicate` |
| `20261202213014` | `messenger_suite_v100_message_lifecycle_and_preferences` |
| `20261202213718` | `messenger_suite_v100_respect_conversation_mute` |
| `20261202215542` | `messenger_suite_v100_legacy_delete_compatibility` |

| `20261202231403` | `group_collaboration_tools_v102` |
| `20261202231436` | `group_collaboration_policy_tightening_v102` |
| `20261202231533` | `group_poll_option_integrity_v102` |
