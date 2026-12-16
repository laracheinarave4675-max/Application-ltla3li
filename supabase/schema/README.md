# Supabase schema recovery reference

> **Current-state warning — 16 December 2026**
>
> The live Supabase project now reports **77 applied migrations**. This repository tracks **28 SQL migration files**: 21 filenames match a live migration version, seven use version prefixes that do not exist in the live ledger, and 56 live records have no same-version SQL file here. See [applied_migrations.md](./applied_migrations.md) for the complete ledger and mismatch list.
>
> `production_snapshot.sql` remains a **2 December 2026 historical baseline**, not the current v126 schema and not a certified restore. It misses later audience, push, library-personalization, and phone-privilege changes. Do not replay the migration folder or apply this snapshot to production. A restore must first be tested on a separate, disposable Supabase project.
>
> The live `account_private` privileges were checked on 16 December: authenticated users can SELECT under the existing row policy but cannot INSERT or UPDATE. The matching source file for migration `20261216214347` has been restored to the repository.
>
This directory is the recovery baseline for the live application database as observed on 2026-12-02.

## Why this exists

The live project reported **60 applied migration records**, while the repository tracked eight migration SQL files. The original historical SQL bodies are not present in this repository. Reconstructing those old migration bodies from version labels would be unsafe.

To close the operational gap, this directory now contains:

- `production_snapshot.sql`: a schema-only baseline generated from PostgreSQL catalogs. It captures application-owned `public` and `private` objects, current function definitions, indexes, triggers, policies, row-level security settings, and grants. Storage policies are included because Storage is part of the application access model.
- `applied_migrations.md`: the exact version/name inventory returned by Supabase for the live project at snapshot time.

The snapshot is **not** an incremental migration and must never be applied to the existing live database.

## Restore procedure

1. Create a new Supabase project in the same region/data residency required by the application.
2. Confirm the standard Supabase `auth` and `storage` schemas exist, and that required extensions are available.
3. Review `production_snapshot.sql` before running it. Apply it only to the new, empty project's SQL editor or a controlled restore process.
4. Recreate the Storage buckets below with the exact privacy and MIME settings. The SQL snapshot captures Storage RLS policies but does not create provider-managed buckets.
5. Deploy the five Edge Functions from `supabase/functions/` and set their secrets in the new project. Never copy secret values into GitHub.
6. Configure Authentication settings, redirect URLs, SMTP, rate limits, leaked-password protection, and any enabled providers explicitly in the new project.
7. Run the acceptance checklist in `OPERATIONS_REQUIRED.md` before changing any application endpoint to the new project.

The baseline has not yet been validated against a disposable Supabase project. Treat it as a highly useful recovery reference, not as a certified one-click restore.

## Storage buckets (live configuration observed 2026-12-02)

| Bucket | Public | Max size | Allowed types |
|---|---:|---:|---|
| `rim-avatars` | Yes | 2 MiB | JPEG, PNG, WebP |
| `rim-chat` | No | 25 MiB | DOC/DOCX, XLS/XLSX, PPT/PPTX, PDF, MP3/MP4 audio, OGG, WebM, GIF, JPEG, PNG, WebP, TXT, MP4/WebM video |
| `rim-documents` | No | 10 MiB | PDF |
| `rim-group-media` | No | 5 MiB | JPEG, PNG, WebP |
| `rim-posts` | No | 25 MiB | JPEG, PNG, WebP, MP4, WebM |
| `rim-products` | Yes | 5 MiB | JPEG, PNG, WebP |

Public reads are intentional only for the avatar and product buckets. Chat, documents, group media, and post media remain private and depend on Storage RLS plus signed URLs.

## Edge Function inventory

The live project had these functions active at snapshot time:

| Function | Live version | JWT gateway check |
|---|---:|---|
| `rim-register` | 12 | Disabled; validates request/origin and rate-limits internally |
| `rim-username-auth` | 11 | Disabled; validates credentials/session internally |
| `rim-recovery` | 3 | Disabled; validates recovery flow internally |
| `rim-delete-account` | 4 | Disabled; validates bearer session and current password internally |
| `rim-turn-credentials` | 1 | Enabled; requires a valid signed-in user JWT |

Their source files are stored under `supabase/functions/`. For a new project, review each function's verification mode and origin allow-list before deployment. TURN remains optional; the endpoint returns `configured:false` until both TURN secrets are configured.

Required function secrets include `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and a publishable/anon key where used. Add provider-specific TURN secrets only after a TURN server is provisioned. Never commit secret values.

## Important exclusions

This snapshot does not include user rows, Auth users/password hashes, Storage objects, Supabase-managed internals, organization settings, Auth leaked-password configuration, SMTP credentials, redirect URL settings, Edge Function secrets, DNS, or external TURN infrastructure. Those must be reconfigured and verified separately.

## TURN credential endpoint added after this snapshot

On 2026-12-02, `rim-turn-credentials` was added and deployed separately from the original four-function inventory. It requires a signed-in user JWT (`verify_jwt=true`) and rate-limits each user. It does not require any TURN secret to exist: without both `TURN_SERVER_URLS` and `TURN_SHARED_SECRET`, it returns `configured:false`. Configure both secrets only after provisioning a TURN server that uses the same shared-secret HMAC authentication. See `OPERATIONS_REQUIRED.md`.


## Messenger Suite v100 schema additions

The v100 migrations add three RLS-protected user/message relationship tables:

- `message_hidden_for_users`: hides one message for the current user only.
- `saved_messages`: stores the current user's saved messages.
- `message_pins`: conversation-wide pinned messages, with expiry and a server-enforced maximum of four active pins per conversation.

They also add soft-withdrawal metadata to messages, per-conversation archive/pin/favorite/mute/theme preferences, and widen allowed reaction strings. A database trigger enforces a 15-minute edit window and a 48-hour delete-for-everyone window. The notification trigger now checks each recipient's `muted_until` preference before creating a message notification.

All three tables are RLS-enabled; direct anonymous access is revoked. The SQL snapshot appends both v100 migrations after the original schema baseline.


The migration `20261202215542_messenger_suite_v100_legacy_delete_compatibility.sql` restores a temporary, sender-only DELETE policy for the already-serving v93 client, limited to messages no older than 48 hours. The v100 frontend uses the soft-withdrawal UPDATE path. This compatibility policy should be removed only after the new frontend is deployed and its rollout is confirmed.


## Group collaboration v102 schema additions

The three v102 migrations add five RLS-enabled tables: `group_polls`, `group_poll_options`, `group_poll_votes`, `group_events`, and `group_event_responses`.

Poll creation is atomic and validates 2–6 unique choices. Poll authors can edit the question for 15 minutes; voting closes at the configured deadline or when an owner/moderator closes the poll. Votes are private per member: a member can read only their own vote row, while a guarded aggregate RPC returns option totals without voter identities.

Group events support scheduled/cancelled state and member RSVP values (`going`, `maybe`, `not_going`). Members read only their own RSVP row; an aggregate RPC returns event response totals without member identities.

Group owners can edit group details and promote/demote members. Owners and moderators can remove members within their permitted roles. Removal from `group_members` and `conversation_members` is atomic. The v102 migration SQL files are appended to `production_snapshot.sql` for recovery reference.

The live project has 60 applied migrations at this snapshot point.
