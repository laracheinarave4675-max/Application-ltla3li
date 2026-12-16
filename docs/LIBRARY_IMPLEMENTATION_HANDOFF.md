# Library Feature — Implementation Handoff

Last updated: 2026-12-16 (UTC)
Project: اطلعلي (Otlaaly)
Purpose: durable project checkpoint for continuing the in-app digital library across ChatGPT conversations.

## 1. Project and deployment context

- GitHub repository: https://github.com/laracheinarave4675-max/Application-ltla3li
- Working/deployment branch: `codex/otlaaly-stability-hardening`
- Branch HEAD when this checkpoint was written: `251e604f25b9498ad241869735652f39587f47d9`
- Render app: https://otla3li-community.onrender.com
- Render static service ID: `srv-dc85davlot8c73a81hcg`
- Render is configured to follow `codex/otlaaly-stability-hardening`; auto-deploy was previously confirmed OFF. Do not assume a GitHub commit is live. Check Render service/deploy status and manually trigger only after a release is verified.
- Supabase project ref: `rkrrbbjnqutuclicxdck`
- Supabase schema/auth/storage and the app's static HTML/CSS/JS architecture must be respected. Do not replace the project with a new app or alter unrelated features.

## 2. User's product requirement

The user wants the Library tab to behave as a real library inside Otlaaly, not as a directory that sends users to another website.

Required experience:
- A user taps a book cover and remains inside Otlaaly.
- Read pages in an in-app reader; do not navigate the top-level browser to a third-party site.
- Provide search, categories, cover, title, author, language, availability labels, favourites/saved books, reading progress, bookmarks, and reading history.
- Support Arabic, French, and English, with Arabic-first UX and RTL support.
- Support reading and offline download only where the relevant source/license permits it.
- Distinguish full free reading/download, limited preview, controlled lending/borrow, and metadata-only records. Never represent a preview or a borrow-only copy as an unrestricted downloadable book.
- The ambition is a very large catalogue (potentially millions of records), but not millions of files stored in Otlaaly. Keep metadata/cache in Otlaaly and load permitted book content from its lawful source or licensed storage.
- The user prioritizes reliability and wants progress documented so a new conversation can continue without repeating discovery.

## 3. Verified state of the existing Library (inspected 2026-12-16)

### Frontend
- `index.html` contains the current screen `#library` around line 1178.
- Current UI is titled “مكتبة المعرفة” and asks users to add a PDF file.
- Elements include `#pdfFile` (PDF upload input) and `#pdfList`.
- The home tile around line 1115 describes it as “مكتبة PDF”.
- `scripts/legacy-local-shell-v90.js` owns the current legacy PDF behaviour:
  - `pdfs=read('pdfs',[])` loads from localStorage key `rim_pdfs`.
  - `renderPdfs()` renders a download anchor for each stored data URL; it does not open an in-app reader.
  - `#pdfFile.onchange` reads the whole file as a data URL and stores it in localStorage.
  - The actual JS file-size limit is 900,000 bytes (about 900 KB), while the visible HTML notice says 10 MB. This mismatch must be corrected as part of replacing the legacy path.
- The legacy library currently has no global catalogue search, no provider integration, and no built-in PDF/EPUB reader.
- Existing code must be preserved until a tested replacement is ready; avoid duplicate event listeners or conflicting IDs.

### Supabase database and storage
A live read-only inspection was performed against project `rkrrbbjnqutuclicxdck`.

- Table `public.library_documents` already exists, with columns:
  - `id uuid`
  - `user_id uuid`
  - `title text`
  - `file_path text`
  - `file_size_bytes bigint`
  - `created_at timestamptz`
- Constraints: title length 1–160; file size 1–10,485,760 bytes; file path unique; user_id references auth.users with ON DELETE CASCADE.
- RLS is enabled. Existing policies allow authenticated users to insert/read/delete only their own metadata. Insert checks that user_id equals auth.uid() and the first path segment equals the user's UUID.
- Private Storage bucket `rim-documents` already exists; allowed MIME type is PDF; maximum file size is 10 MiB.
- Storage object policies for `rim-documents` allow users to insert/read/delete only objects in their own UUID folder.
- At inspection time, `public.library_documents` contained 0 rows and `storage.objects` contained 0 objects in `rim-documents`.
- These existing structures are for users' private PDFs; they are not yet a shared/global book catalogue. Do not weaken their owner-only policies to make public books work. Use separate tables/buckets or source adapters for the public catalogue if needed.

## 4. Architecture findings

- The web app is a static PWA (HTML/CSS/JavaScript), with Supabase JS initialized in `scripts/supabase-bootstrap-v90.js` and exposed as `window.rimSupabase`.
- Existing app entry and global script ordering are in `index.html`; inspect this before adding library scripts.
- The current service worker is `sw.js`; any new same-origin reader assets need correct precache/version strategy, cache-busting, and an update test.
- The current user document bucket is private. For displaying user-owned PDFs, use authenticated access or short-lived signed URLs after owner verification; do not make the bucket public.
- The static frontend should not contain service-role keys, provider secrets, or privileged credentials.

## 5. Candidate content sources (not integrated yet)

These are candidates to evaluate, not promises that every item can be read or downloaded in-app:
- Open Library: useful discovery/metadata and some read/borrow records. Respect API rate limits, identifiers, lending terms, and embed rules.
- Internet Archive BookReader: an in-page reading option for records that explicitly permit BookReader access/embedding. Not all records qualify; controlled lending/DRM restrictions must not be bypassed.
- Project Gutenberg: public-domain-focused text/ebook catalogue. Verify the rights applicable to the user's country and the source's terms; avoid bulk mirroring.
- DOAB and OAPEN: scholarly open-access book metadata and files. Check each item's licence before displaying, caching, or downloading its full text.
- Hindawi: valuable Arabic catalogue, but full-text in-app display/rehosting requires permissions or a licence; metadata/linking alone does not grant content rights.
- Google Books: discovery/preview where API terms and the specific book's preview permissions allow. A preview is not a full book.
- Add other sources only after API, embedding, licensing, privacy, and rate-limit checks.

## 6. Agreed implementation direction

Build the Library in phases, integrating into the current app:

### Phase A — Inspect and plan (next immediate task)
1. Re-open current branch HEAD and inspect the library-related frontend, Supabase bootstrap/auth lifecycle, CSS, service worker, and current tests.
2. Trace the existing user-PDF upload/list/delete code and confirm the exact Supabase session lifecycle/API patterns.
3. Check current provider API/embedding terms and current reader library versions before selecting dependencies.
4. Write a small implementation spec and tests before changing production schema.

### Phase B — Replace the legacy library UI
- Build an Otlaaly-native library home with search, language filters, categories, book cards, and explicit availability badges.
- Keep personal PDFs in a separate “ملفاتي” section.
- Add in-app reader navigation/route/screen that does not change top-level location to a third-party site.
- Make the reader work with permitted content formats and handle loading, network failure, access expiry, and unsupported records cleanly.
- Save reading progress/bookmarks/favourites per authenticated user, using ownership-protected records.
- Add robust loading/empty/error states and Arabic RTL accessibility.

### Phase C — Source integrations
- Prefer a server-side aggregation/cache layer (e.g. Supabase Edge Function) for search, normalizing provider records, enforcing request limits, caching metadata, and avoiding direct uncontrolled multi-provider traffic from every client.
- Begin with one provider/format that can be legally and reliably rendered in-app; then add sources incrementally.
- Never download or store millions of books. Cache only allowed metadata and content; respect provider rate limits.
- Do not iframe arbitrary provider pages blindly. Use only supported reader/embed endpoints and validate allowed origins/URLs. If a reader is in a frame, apply appropriate sandbox/referrer settings and verify actual mobile/PWA behaviour.

### Phase D — QA, security, and release
- Unit/contract tests for normalisation, availability, reader routing, and storage ownership.
- Test PDF/EPUB rendering, Arabic RTL, page/position persistence, offline/online handling, small screens, and signed URL expiration.
- Verify RLS and storage policies; never expose service-role keys.
- Regression-test existing feed, messenger, profile, navigation, and PWA service worker.
- Commit to the Render-tracked branch, verify the exact commit, deploy manually (autoDeploy is OFF), and confirm the Render deployment is Live before announcing success.
- Keep a test report and update this handoff after each meaningful milestone.

## 7. Non-negotiable safety/quality rules

- Do not upload copyrighted books or copy source files unless the licence/permission explicitly permits it.
- Do not bypass lending controls, access controls, or DRM.
- Do not label metadata or preview-only content as a free full book.
- Do not change existing database policies or production schema speculatively.
- Do not deploy while tests are failing or before verifying the target branch/commit.
- Do not claim a feature, commit, test, or deployment succeeded unless its result has been checked.
- Preserve the current app; change only the library-related areas unless a dependency requires a documented shared change.

## 8. Current exact stopping point

- Completed: repository/library code inspection; live Supabase table/storage/policy inspection; confirmation that the old UI is only a localStorage PDF download list; identification of existing private user-document table and bucket.
- Not yet done: no library feature implementation, no new migration, no new Edge Function, no provider integration, no reader installation, no library tests, and no Render deployment for this feature.
- No production database changes were made during this inspection.
- Immediate next action: continue Phase A by inspecting the full script load order and Supabase client/session events, then produce the implementation spec and a minimal test-first change plan.

## 9. Conversation handoff instruction

When continuing this project in a new conversation, first read this file from the GitHub branch `codex/otlaaly-stability-hardening`. Then verify the live branch HEAD and current Render status before editing. Treat this document as a checkpoint, not as proof that any not-yet-done implementation work exists. Update this document with a new commit SHA and new verified test/deploy facts at each milestone.
