# Supabase schema recovery reference

This directory contains a historical schema reference generated on 2026-12-02, not a current complete export of production.

## Current production inventory (checked 2026-12-16)

- Supabase has **77 applied migration records**.
- The repository tracks **28 SQL migration files**, which are only a partial historical set and cannot reproduce the database from an empty project.
- `production_snapshot.sql` is dated 2026-12-02. It predates later production changes including v110, v118, v120, v121, v126, and the account-phone privilege hardening.
- The snapshot is therefore **stale** and must not be described or treated as the current production schema, nor used as a one-click disaster-recovery artifact without refresh and validation.

## Why this exists

The original historical SQL bodies for many applied migrations are not present in this repository. Reconstructing those old migration bodies from version labels would be unsafe.

The directory currently contains:
- `production_snapshot.sql`: a schema-only reference captured on 2026-12-02. It contains useful historical schema information, but does not include all later production changes.
- `applied_migrations.md`: the exact version/name inventory returned by Supabase for production on 2026-12-16.

The snapshot is **not** an incremental migration and must never be applied to the existing live database.

## Recovery status and required next step

A reliable recovery baseline is not yet complete. Before relying on this repository for disaster recovery:

1. Generate a fresh schema-only export from the current production database, including application-owned schemas, functions, policies, grants, indexes, triggers, and Storage policies.
2. Compare the export with the tracked source and review every difference.
3. Restore the export to a disposable Supabase project.
4. Recreate Storage buckets, Edge Functions, secrets, Auth configuration, and other provider-managed settings separately.
5. Run the application acceptance suite against the disposable project before calling recovery validated.

Do not use `supabase db push` against production to compensate for missing historical migration files. Reconcile migration history deliberately and verify the target project before applying any migration.

## Storage buckets (configuration observed on 2026-12-02)

| Bucket | Public | Max size | Allowed types |
|---|---:|---:|---|
| `rim-avatars` | Yes | 2 MiB | JPEG, PNG, WebP |
| `rim-chat` | No | 25 MiB | DOC/DOCX, XLS/XLSX, PPT/PPTX, PDF, MP3/MP4 audio, OGG, WebM, GIF, JPEG, PNG, WebP, TXT, MP4/WebM video |
| `rim-documents` | No | 10 MiB | PDF |
| `rim-group-media` | No | 5 MiB | JPEG, PNG, WebP |
| `rim-posts` | No | 25 MiB | JPEG, PNG, WebP, MP4, WebM |
| `rim-products` | Yes | 5 MiB | JPEG, PNG, WebP |

Public reads are intentional only for the avatar and product buckets. Chat, documents, group media, and post media remain private and depend on Storage RLS plus signed URLs. Recheck live bucket configuration before restoring.

## Edge Functions

The 2026-12-02 inventory listed the original account, recovery, delete-account, and TURN functions. The live project now has later versions and an additional `rim-push` function. Always query the live Edge Function inventory and compare source before restoring; do not rely on the old version numbers in the historical SQL snapshot.

Required function secrets include `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and a publishable/anon key where used. Never commit secret values. Provider-specific TURN and Web Push secrets must be recreated securely in the target project.

## Important exclusions

The historical SQL snapshot does not include user rows, Auth users/password hashes, Storage objects, Supabase-managed internals, organization settings, Auth leaked-password configuration, SMTP credentials, redirect URL settings, Edge Function secrets, DNS, or external TURN infrastructure. Those must be reconfigured and verified separately.

## Later schema additions

Later migrations add Messenger lifecycle and preferences, group collaboration tools, social Pages and managed Page identities, follows and replies, reactions and story views, advanced post audiences, Web Push subscriptions, Library personalization, and the account-private write restriction. Their exact versions and names are listed in `applied_migrations.md`. The 2026-12-02 snapshot does not contain all these later additions.
