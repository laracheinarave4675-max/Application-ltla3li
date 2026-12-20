# Library Feature — Implementation Handoff

Last updated: 2026-12-20 (UTC)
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


## 10. Phase A — extended inspection and source research (2026-12-16)

### Script order and authentication lifecycle
- The relevant markup in `index.html` loads `scripts/legacy-local-shell-v90.js` first, then the authentication dialog and TUS client, then `scripts/supabase-bootstrap-v90.js`, followed by live-data/community/UI features.
- The Supabase bootstrap creates the client and assigns `window.rimSupabase = sb` synchronously, then registers `sb.auth.onAuthStateChange` and calls `sb.auth.getSession()` to initialize the signed-in user/profile.
- The authenticated `user` variable is closure-local inside the bootstrap IIFE; a library module must not depend on reading that variable. It should use the existing global Supabase client, its documented `auth.getSession()` and `auth.onAuthStateChange()` APIs, and its own explicit loading/auth state.
- Load a new library module after the Supabase bootstrap script. It may render public catalogue discovery before sign-in if product policy allows, while requiring a valid session only for personal shelves, bookmarks, private uploads, and saved progress.
- Preserve existing login code; do not introduce a second authentication implementation.

### PWA cache and asset ordering
- Current service worker cache is `otlaaly-shell-v121`.
- `sw.js` has a manually maintained `CORE_ASSETS` list. Assets in this list are cached and served cache-first; a newly added library module, stylesheet, PDF.js worker/runtime, or other same-origin reader file must be handled deliberately.
- For a library release: add the new app-owned assets to `CORE_ASSETS`, increment the shell cache version (e.g. v122 only when the release is ready), version the new script references consistently, and test first-install/update/old-cache cleanup on a real mobile PWA.
- Third-party reader assets should be pinned to an exact release; do not use floating `latest` CDN URLs.

### Current source research
- Internet Archive has an official Advanced Search API and a cursor-based Scraping API. Sorted paged Advanced Search is limited to 10,000 results; the Scraping API is intended for cursor-based deeper paging. This is not a reason to crawl or pre-download their whole catalogue. Use user-initiated paged searches and cache carefully.
  - Docs: https://doc-tools.readthedocs.io/en/ia-test-gsod/item-search-apis.html
- Internet Archive's Book Services documentation distinguishes millions of publicly accessible texts from Open Library's much larger bibliographic catalogue, where many records are records-only or controlled reading/borrowing. Their documentation says content may be available in different capacities; do not claim all catalogue records are unrestricted books.
  - Docs: https://doc-tools.readthedocs.io/en/ia-test-gsod/book-services.html
- Internet Archive BookReader officially supports iframe embedding. Current BookReader repository docs list the `/embed/{identifier}` URL form and iframe messaging; Open Library's BookReader guide also documents `?ui=embed` and capabilities including zoom, page modes, RTL progression, and search. Confirm the exact URL and availability per item at runtime; only use the embed for items whose access status permits it.
  - Docs: https://github.com/internetarchive/bookreader
  - Docs: https://openlibrary.org/dev/docs/bookreader
- BookReader v5 is currently described by its repository as beta and warns of possible public API changes. Prefer the stable hosted embed rather than bundling its beta JS into the app; monitor the project before any custom local integration.
- Open Library API guidelines say its APIs are for human-centered, time-sensitive discovery, not bulk metadata harvesting or a high-traffic commercial backend. It asks applications to register their use case, identify themselves with a User-Agent/contact, cache responses, and notes 1 req/sec by default or 3 req/sec when identified. Do not rely on it as the sole catalogue backend.
  - Docs: https://openlibrary.org/developers/api
- Project Gutenberg's terms advise non-US users to verify local copyright status; prohibit large-scale deep-linking to its hosted ebook files; and require OPDS apps to use an identifying User-Agent/contact and limit requests. Avoid a Gutenberg file-mirroring or ad-supported proxy approach unless licensing/permissions and catalog-feed terms are reviewed and satisfied.
  - Terms: https://www.gutenberg.org/policy/terms_of_use.html
- Google Books has an official Embedded Viewer API for book previews. Use only where the specific record provides an allowed preview; never present a preview as a full free copy.
  - Docs: https://developers.google.com/books/docs/viewer/developers_guide
- Mozilla PDF.js official getting-started page currently identifies stable v6.5.438 and advises customizing/re-skinning the viewer if embedding it in an app. This is a candidate for in-app PDF rendering; pin the exact tested release and verify worker compatibility with this app's static/PWA setup.
  - Docs: https://mozilla.github.io/pdf.js/getting_started/
- EPUB.js latest release found in its official repository is v0.3.88. It is a candidate only after testing RTL, Arabic font rendering, navigation, and security on actual EPUB samples.
  - Releases: https://github.com/futurepress/epub.js/releases

### Updated technical direction
- First source prototype should prioritize Internet Archive records with official in-app BookReader embedding, not an all-provider aggregator on day one.
- Initial catalogue search must use one page at a time, show honest availability states, and preserve the provider identifier and canonical source metadata.
- Reader navigation must stay on the Otlaaly screen; iframe navigation is contained in the reader area. Validate postMessage events by expected origin and expected iframe window before saving page/mode progress.
- Private user-uploaded PDFs remain separate from public catalogue books. Their existing bucket stays private and owner-only.
- Gutenberg integration is deferred pending a closer review of its catalog-feed/permission conditions and country-specific copyright implications. Open Library is optional discovery, subject to registration/rate limits/caching. Google Books is preview-only.

## 11. Updated exact stopping point and next tasks

- Additional completed work: verified script load order; verified Supabase client/auth lifecycle; verified current service worker cache strategy; checked official Internet Archive search/BookReader documentation, Open Library API guidelines, Project Gutenberg terms, Google Books embedded preview docs, and current PDF.js/EPUB.js release documentation.
- Still no code changes to the library UI, no library migrations, no new Edge Functions, no installed reader runtime, and no library-related production DB changes.
- The durable handoff document itself was added to this branch in commit `ef73285da79a5c1f2f4b46246f326e37a6799431`; this only changes documentation and was not deployed to Render.
- Immediate next implementation steps:
  1. Write tests for a normalized Internet Archive result model, status mapping, safe embed URL generation, iframe origin/message validation, and no top-level external navigation.
  2. Add a dedicated library screen/module/style after Supabase bootstrap, keeping public discovery and personal user files separate.
  3. Prototype one-page paginated Internet Archive search and BookReader embed with an explicitly verified sample identifier; manually test on desktop and Android/PWA before broadening providers.
  4. Add PDF.js for supported private PDFs with a pinned release and local worker; add EPUB support only after separate RTL/security tests.
  5. Design user reading-progress/bookmark tables and catalogue cache only after the MVP UI/data flow is validated; add a migration with explicit RLS and no changes to current private document policies.
  6. Run targeted + full existing regression tests, then update this file before any release commit/deploy.


## 12. Library v122 — first implementation committed (2026-12-16)

- Implemented a new in-app Library catalogue screen in `index.html`.
- Added client-side, paginated Internet Archive Advanced Search (20 results/page) for text items; supports Arabic/French/English language filter.
- Normalizes provider records and rejects unsafe identifiers; creates only the official `https://archive.org/embed/{identifier}?ui=embed` reader URL.
- Book cards show a clear note that availability must be checked at open time; they do not promise full free access or downloads.
- Added in-app reader shell using the Internet Archive hosted BookReader embed. Reader stays in the Otlaaly screen; iframe is sandboxed with scripts/same-origin/forms only, and uses no top-level external navigation.
- Added locally saved book list (device-local only) and separate private-PDF list. Legacy `rim_pdfs` data URLs remain on-device; the module adds a read-in-app action using a Blob URL in an iframe. It does not upload these files or change the existing private Supabase bucket.
- Added dedicated CSS and script, updated PWA shell cache to v122 and precache list.
- No Supabase migration, Edge Function, RLS or Storage policy changes were made.
- Important limitation: the catalogue is a live search against Internet Archive, not a bulk local mirror. Some records will not have a full reader, may require a borrow/login, or may not be readable. No progress-position persistence for the embedded BookReader is implemented yet.
- Important implementation caution: the existing legacy PDF upload still uses a 900 KB localStorage cap. This version does not claim cloud synchronization or offline PDF persistence.
- QA status at commit time: syntax and automated app integration checks are still pending; do not deploy until these pass and a manual browser/mobile test confirms actual IA iframe behavior and PDF opening.
- Immediate next step: run JS syntax checks and repository tests; inspect generated HTML/CSS/JS integration; fix issues; then verify the Internet Archive reader embed on desktop and Android/PWA before considering production deployment.


## 13. v122 CI feedback and corrections (2026-12-16)

- First GitHub Actions run for feature commit `576c3a569bb8357c3ded150c96f07004899f8287` completed with failure. It exposed a genuine integration oversight: the HTML app version and SW cache were v122, but the service-worker registration URL remained v121 and a contract test still expected v121. These are being corrected.
- That run reported 168/203 tests passing and 35 failures overall. At least the two version/cache assertions were directly attributable to the v122 bump; the remaining failures need triage against the previous baseline and must not be described as passing.
- Follow-up commit `4f4ead17e660509805e580c26333ad21e82edba5` aligned the service-worker registration query and cache-name contract. It has not yet been confirmed by a completed Actions run.
- A small reader-state correction is also applied so the bookmark control is shown again after switching from a local PDF to a catalogue book.
- Restore the existing `otlaaly-v110.css` to its pre-v122 contents; all new Library styles belong only in `otlaaly-library-v122.css` to avoid unrelated stylesheet modification.
- Do not deploy v122 yet. First obtain a green targeted syntax/contract run, investigate baseline failures, and perform real browser testing of Internet Archive iframe behavior.


## 14. Follow-up test baseline analysis

- The next Actions run for `4f4ead17e660509805e580c26333ad21e82edba5` still failed. The remaining version-contract failure was a second hard-coded assertion expecting app-version 121; it is updated to 122.
- The run showed numerous legacy contract tests hard-coded to v90/v104/v113/v115/v116/v117/v118/v119/v120/v121 and one test expecting a removed duplicate v118 migration filename. These are historical snapshot assertions and need careful maintenance or a baseline comparison; they are not all evidence of a v122 runtime regression.
- Social-core tests also fail on existing source-contract assumptions (e.g. FEED_SELECT query shape / Page wiring). Do not alter unrelated social implementation merely to make those legacy assertions green.
- The newly added `tests/library-v122.test.mjs` provides focused static checks for syntax, safe reader URL generation, and separation from privileged Supabase credentials. Confirm its execution result in the next Actions run.
- Current status: v122 is committed to the Render-tracked GitHub branch but NOT deployed. Existing CI is not green; deployment remains blocked pending focused tests, review of the test baseline, and actual reader/embed smoke testing.


## 15. Latest verified CI result (commit `edaa23debcc485d10e767222cdc6706838f923e7`)

- GitHub Actions run `49855248542` completed with failure: 175 passed, 32 failed.
- All four new Library v122 tests passed:
  1. Library module parses as classic JavaScript.
  2. Embed URL is restricted to the official Internet Archive origin and does not navigate the top-level window.
  3. Invalid identifiers are rejected before URL construction.
  4. Personal PDFs remain in the existing local storage flow and no privileged Supabase secret is introduced.
- The PWA layout/version contract test passed after aligning the app version, worker cache name, and worker registration URL to v122.
- The remaining 32 failures are predominantly legacy snapshot tests that hard-code earlier feature/app versions (v88–v121), plus existing social/Page contract failures and the historical v118 migration filename assertion. A previous pre-feature checkpoint run `49847057746` had 186 passed / 17 failed, so not all failures are newly introduced. The increase includes old tests that now reject a correctly bumped v122 shell. Do not mask these failures; update or retire stale assertions carefully in a separate test-maintenance pass.
- Feature implementation is committed to the deployment branch, latest code commit at the time of this note is `edaa23debcc485d10e767222cdc6706838f923e7`.
- NOT deployed to Render. Reason: full CI is not green and the live Internet Archive embed has not yet been smoke-tested in a real browser/PWA.
- Next: (a) isolate stale version-specific assertions and update them to test feature presence rather than old app version; (b) manually test IA search API + reader embed on Android and desktop; (c) fix any provider/CSP/iframe issues; (d) only then request/trigger a Render deploy.


## 16. v122 baseline cleanup and verified CI result (2026-12-16)

- Latest Render-tracked branch: `codex/otlaaly-stability-hardening`.
- Current HEAD before this handoff update: `db8355327cb66b27d2d323bb0734a5f944a22601`.
- Added `tests/helpers/assert-shell-version.mjs`, a shared assertion that compares the HTML `app-version`, the service-worker cache suffix, and (where supplied) the service-worker registration query.
- Updated 17 historical feature tests that had pinned the global PWA shell to v121. These tests now assert version alignment without weakening their feature-specific assertions. No application JS/CSS, Supabase schema, RLS policy, Edge Function, or Storage code was changed in this test-maintenance pass.
- GitHub Actions run `49857859949` on commit `db8355327cb66b27d2d323bb0734a5f944a22601` completed with **190 passed / 17 failed (207 total)**.
- All four `tests/library-v122.test.mjs` tests passed. The PWA shell alignment check also passed. All stale hard-coded v121 shell-version failures disappeared.
- The 17 remaining failing test names match the pre-library baseline run `49847057746` on commit `f64b890fde1859ee25c803bf347c7577518a5fb4`, which had 186 passed / 17 failed (203 total). The four extra passing tests in the current run are the new Library v122 tests. Remaining legacy failures concern group/messenger v102/v100 contracts, a historical v118 migration filename, and Page/social-core v103 source-contract expectations. These failures predate the Library implementation; do not weaken or delete them to manufacture a green build. They still need a separate product-level triage because they may indicate older feature drift.
- Review of `otlaaly-library-v122.js`: search is paginated at 20 items/page; result identifiers are validated; the reader URL is constructed only from the official `https://archive.org` origin; the UI labels access honestly; locally stored PDFs remain local and are not uploaded to Supabase.
- The browser-based runtime check is **not complete**. The current web retrieval environment could not fetch the Advanced Search JSON, item metadata JSON, or the hosted embedded reader URL from `archive.org`. Consequently there is no verified live API response, no verified sample book availability, and no desktop/Android/PWA iframe smoke-test result. Static tests do not prove these runtime behaviors.
- Official BookReader repository documentation confirms the supported iframe URL form `https://archive.org/embed/{identifier}` and documents iframe `postMessage` events; it does not prove that every item supports a full reader or unrestricted access. Reference: https://github.com/internetarchive/bookreader
- Internet Archive's Advanced Search API has a 10,000-result limit for sorted offset/page results; deep paging is provided by its cursor-based Scraping API. Keep the current user-driven paginated discovery model and do not bulk-mirror the catalogue. Reference: https://doc-tools.readthedocs.io/en/ia-test-gsod/item-search-apis.html
- **Deployment status: NOT deployed.** Render service `srv-dc85davlot8c73a81hcg` remains a static site on this branch with manual deploy / autoDeploy disabled. Do not trigger deployment until the hosted API and BookReader are tested in a real browser, including at least one sample for each supported language and a local-PDF open test on a mobile/PWA device.
- Next: perform those real-browser checks; if any fail, fix and add focused integration coverage. Then investigate the 17 pre-existing group/messenger/social contracts separately, record a new Actions result, and only consider Render deployment after the reader behavior and required regression gates are accepted.


## 17. Library v122 retry fix, PWA v123 and independent QA gates (2026-12-16)

- Latest verified branch HEAD at this update: `ae33803753d9adaefe4b8831778696a0ba6255d8`.
- The library module remains named `otlaaly-library-v122.js`; the app shell/cache were bumped to **v123** so service workers and installed PWAs fetch the retry fix rather than reusing the v122 shell.
- Fixed paginated-search retry state:
  - A fresh search hides the previous page's “load more” control until results are returned.
  - If a later-page request fails, the page counter is rolled back so retry does not skip a page.
  - Both the search and “load more” buttons are re-enabled in `finally`, including on network/JSON failures.
- Added a dedicated test for this behavior.
- Added explicit PWA contract assertions: HTML app version 123, the library CSS/JS query version 123, the v123 service-worker cache, both library assets in the precache list, the service-worker registration query v123, and script ordering after Supabase bootstrap.
- Added `integration/internet-archive-smoke.test.mjs` and a separate GitHub Actions job that performs live HTTPS requests to Internet Archive:
  - Advanced Search for Arabic, French and English text items.
  - Browser CORS response header for the deployed app origin.
  - Metadata retrieval for a sample result in each language.
  - The official hosted BookReader embed response for a documented sample item.
- Added a separate `library-regression` Actions job that runs `node --check otlaaly-library-v122.js` and all focused tests in `tests/library-v122.test.mjs`.
- Latest Actions run: `49861289431`, on commit `ae33803753d9adaefe4b8831778696a0ba6255d8`.
  - `library-regression`: **success**.
  - `internet-archive-smoke`: **success**.
  - Full static contract suite: **192 passed / 17 failed (209 total)**.
  - The 17 failing test names are exactly the same pre-existing failures seen in baseline run `49847057746`; the library's added tests all pass. Those unrelated failures are group/messenger v102/v100 wiring contracts, the historical v118 migration path, and Page/social-core v103 wiring contracts. They remain open product/maintenance work and are not represented as a clean full-suite result.
- Current deployed Render service commit, checked from the service's live deploy list: `251e604f25b9498ad241869735652f39587f47d9`. The current Git branch head is 37 commits ahead of that live commit. Version 123 and the library retry fix are therefore **not yet live**.
- **Deployment status: NOT deployed.** The API/CORS/BookReader endpoint smoke check is now green, but an actual visual browser/PWA check of the Otlaaly screen and a local-PDF open in a mobile installed PWA have not been performed. The deployment remains intentionally held; do not claim Android/Desktop UI validation from the GitHub HTTP smoke test.
- Next: perform a real browser check of the candidate v123 app (library tab, search results, opening an item, back navigation, saved books, local PDF Blob viewer), then perform Android/PWA verification. Re-triage the 17 baseline group/messenger/social failures separately without deleting/weakening their assertions. Only deploy after the library's actual in-app reader and local PDF path are accepted.


## 18. Chromium browser QA gate and conditional deployment authorization (2026-12-16)

- Browser-based QA has now been added as a dedicated GitHub Actions job, `library-browser`, in `.github/workflows/quality-checks.yml`.
- Test file: `integration/library-browser-smoke.test.mjs`. It launches Chromium at a mobile-sized viewport, mocks a deterministic Internet Archive search response and embedded reader, and verifies:
  1. The Library tab opens in the app.
  2. A search result is rendered.
  3. A book can be saved and appears in the saved shelf.
  4. The reader opens at the official archive.org embed URL without hiding the in-app reader shell.
  5. Back navigation returns to the catalogue.
  6. A pre-existing local PDF stored in `rim_pdfs` is exposed in the in-app PDF iframe through a Blob URL.
- The local-PDF browser assertion validates the application's Blob URL wiring and iframe visibility; it does not prove that the Android/WebView PDF engine renders every PDF correctly.
- CI installs Playwright + Chromium, serves the static app locally, and runs the browser smoke test. The browser test uses mocked search/reader content, so live provider reliability continues to be checked separately by `internet-archive-smoke`.
- The first run `49862484517` completed before the workflow edit adding `library-browser` was active. It therefore did not execute Chromium. Its `library-regression` and `internet-archive-smoke` jobs passed, while the full historical static suite remained at its known 17 pre-existing failures. This run is not acceptance of the browser gate.
- The browser test now explicitly selects the mobile bottom-navigation Library button and includes a synthetic local PDF record for the Blob-reader path.
- Latest implementation/test commit at this checkpoint: `6eb763178f33a53ff739900640cc75d5d54022d1`.
- The user explicitly authorized a direct Render deployment **after the new Chromium browser test succeeds**. This authorization applies to deploying the exact tested branch HEAD only; it does not authorize deploying after a failed, skipped, stale, or unrelated test run.
- Before deployment, verify that the latest branch HEAD equals the tested commit, and require `library-browser`, `library-regression`, and `internet-archive-smoke` to succeed. The historical full-suite job can continue to report the already documented 17 unrelated baseline failures; do not hide or weaken those tests. Then manually trigger Render because auto-deploy is disabled, and verify that the Render deploy becomes Live at that exact commit.
- Android installed-PWA and actual local-PDF rendering still require the user's device after deployment; do not represent the Chromium mock test as a physical-device test.
- Deployment remains **NOT deployed** until the conditional release gate above is satisfied.


## 19. Library Chromium verification and Render deployment (2026-12-16)

### Browser-discovered integration fixes
- Chromium mobile-viewport testing exposed a real legacy integration issue: entering the Library calls the older `show('library')` function, which in turn calls legacy `renderPdfs()` and replaces the new in-app PDF reader actions with download-only links.
- Fixed in `otlaaly-library-v122.js`: after a user clicks any Library tab entry point, the module reapplies its local-PDF list renderer in a microtask after the legacy navigation handler completes.
- Chromium also exposed a CSS issue: `.rim-library-reader-frame { display:block }` overrode the browser's default hidden behavior. Added `.rim-library-reader-frame[hidden] { display:none!important }` so the inactive Archive or local-PDF iframe is actually hidden.
- These fixes are part of app commit `7ea43c10ed04392b5336bc5f7fc0fdd99506dffe`.

### Verified GitHub Actions
- Quality-checks run: `49866490944`.
- Tested commit: `7ea43c10ed04392b5336bc5f7fc0fdd99506dffe`.
- `library-browser`: **success**. It launched Chromium at a 390×844 viewport, opened the Library, searched a deterministic mocked record, saved it and verified visible saved state, opened the official-origin reader URL in the app shell, returned to the catalogue, then opened an existing-style local PDF data URL and verified its Blob URL and iframe visibility while the Archive iframe was hidden.
- `library-regression`: **success**.
- `internet-archive-smoke`: **success** (live Arabic/French/English API/CORS/metadata and official reader endpoint checks).
- Full `static-contract-tests`: **192 passed / 17 failed (209 total)**. The same previously documented legacy test family remains failing (group/messenger v100/v102 and social/Page v103/v104 source-contract expectations). These are not Library gate failures and were not weakened or removed. Overall workflow conclusion is therefore `failure` even though all three Library release gates above passed.
- Branch HEAD was verified equal to the exact tested commit before triggering Render.

### Render deployment
- User explicitly authorized a direct deployment after the Chromium test succeeded.
- Render service: `srv-dc85davlot8c73a81hcg`, static site, branch `codex/otlaaly-stability-hardening`, `autoDeploy=no`.
- Deployment ID: `dep-dchd4eijnfac739f0op0`.
- Deployment status: **live**, confirmed at `2026-12-16T18:02:44Z`.
- Deployed commit: `7ea43c10ed04392b5336bc5f7fc0fdd99506dffe`.
- Public app URL: https://otla3li-community.onrender.com
- This release is the v123 shell / Library v122 feature. Do not claim an Android installed-PWA test has been performed. Chromium confirmed the UI/DOM/Blob URL wiring and the correct iframe visibility; the user still needs to check actual PDF rendering and installed-PWA behavior on their phone.

### Next checkpoint
1. Ask the user to open the app and check Library search, opening a permitted record, saved books, and especially opening one of their own local PDFs after updating/reloading the installed PWA.
2. If the phone still shows the old UI, close/reopen the installed PWA and use its normal refresh/update flow; do not assume Render deployment automatically clears every existing client cache.
3. Keep the 17 legacy group/messenger/social test failures as separate triage; do not alter them to make the Library release appear green.

## 20. Library v124 visual and reading-experience upgrade (2026-12-16)

### Scope and UI work
- Replaced the previous plain search/list presentation with a bookstore-style discovery screen: a refined library hero, clearer hierarchy, topical quick-search chips, language filtering, result metadata, saved shelf, and a distinct personal-PDF shelf.
- Refined result cards with typographic hierarchy, language/year metadata, a clear availability disclaimer, cover fallback artwork, and compact actions. Missing provider covers no longer leave an invisible image hole.
- Search now reacts while the user types (460 ms debounce), displays the entered query while waiting, uses skeleton placeholders, reports result counts, and has explicit empty/error states. Previous requests are aborted so slower older responses cannot overwrite the latest query. The provider still returns a completed page response; the interface does not claim token-by-token/streaming search results.
- Rebuilt the reader shell as a fixed viewport overlay (100vw × 100dvh) that removes the surrounding app navigation and page scroll while reading. The title/control strip floats over the reader, auto-hides after 2.8 seconds, and a small reveal control remains available. Escape closes the reader. Both Internet Archive and locally stored PDFs use this shell.
- Added theme-aware library tokens for light and dark modes. Search input, filters, cards, statuses, skeletons, private files, reader background, and buttons have dark-mode values; the library no longer uses white fallback surfaces in dark mode. The BookReader/PDF content itself is rendered by the embedded source/browser viewer, so the colour of the scanned paper/page is source-controlled and is not forcibly recoloured.
- Kept the existing local rim_pdfs storage model and official Internet Archive embed origin. No Supabase schema, RLS policy, storage bucket, or privileged key was changed.

### PWA cache and asset alignment
- Application shell/meta version is now 124.
- Library CSS/JS are referenced with ?v=124.
- Service worker cache is otlaaly-shell-v124; legacy registration now requests /sw.js?v=124.
- Updated tests/source-contracts.test.mjs so the shell contract checks v124 instead of the prior v123 identifiers.

### Automated verification
- Dedicated library regression suite: 9 passed on workflow run 49880017808.
- Internet Archive API/CORS/reader endpoint smoke test: success on workflow run 49880017808.
- Chromium mobile viewport test: **success** on run 49880245744. It checked automatic search while typing, non-white dark-mode search styling, full-viewport reader dimensions, toolbar auto-hide/reveal, back navigation, and the local-PDF Blob URL/iframe visibility path.
- Full historical static-contract suite: 195 passed / 17 failed (212 total) on run 49880017808. The 17 failures are the already known unrelated group/messenger v100/v102 and social/Page v103/v104 compatibility/source-contract failures (including an old missing v118 migration path). They were not changed or suppressed. Overall workflow conclusion remains failure due to those existing tests.
- The initial v124 browser run exposed a stale test selector, which has been corrected: JavaScript toggles .rim-library-chrome-hidden and the CSS selector now targets .rim-library-reader.rim-library-chrome-hidden .rim-library-reader-head.
- Test-only adjustments followed the redesigned local PDF action label (قراءة) and the updated shell version.

### Release state
- Latest application implementation commit: 20c56b444eaf8aa23b97ad31544adf3c07392692. Latest test-only selector correction: 2a807a6d22308f977665ab2d06de29ab5d1e3db6. Final pre-doc workflow run: 49880245744 (all three focused library gates succeeded; full suite retained 17 historical failures).
- Render remains on the previously verified v123 commit 7ea43c10ed04392b5336bc5f7fc0fdd99506dffe (dep-dchd4eijnfac739f0op0). The v124 work is committed to the tracked GitHub branch but is NOT deployed to the public Render site.
- Do not claim v124 is live or tested on a physical Android/PWA device. The Chromium test mocks Internet Archive search and iframe content; it verifies the application shell, theme styles, viewport dimensions, toolbar timing/reveal, and local-PDF Blob URL wiring, not every rendered page or the Android PDF engine.
- Before a v124 release, verify branch HEAD matches the exact commit under test, require library-regression, library-browser, and internet-archive-smoke to pass on that exact head, then obtain/confirm release authorization and manually deploy because Render auto-deploy remains disabled. Confirm the deployment is Live at that exact SHA before announcing publication.

## 21. Library completion roadmap and reader UX fixes (recorded 2026-12-16)

### User-approved completion scope

The user confirmed that the following are required Library roadmap items and must remain in this handoff across conversations:

1. Expand the catalogue with additional lawful, technically supportable sources and clear per-record access states. Do not promise full text or downloads for metadata-only, preview-only, or controlled-borrowing records.
2. Persist reading position/progress so a reader can resume where they stopped, using only provider-supported state signals and proper cross-origin message validation.
3. Add in-book bookmarks/reading markers, distinct from the existing saved-books star.
4. Add a reading history/recently opened shelf.
5. Sync saved books, progress, bookmarks, and history with the authenticated user's account in Supabase; design dedicated tables and strict RLS before implementation. Existing localStorage saved books are device-local today.
6. Add offline reading/download only for material whose source terms and item-level licence permit it. Do not cache restricted/borrow-only content.
7. Improve personal PDF storage: current personal PDFs remain in legacy localStorage key `rim_pdfs`, and the legacy uploader enforces about 900 KB despite an outdated 10 MB notice. Plan a secure migration to the existing private Supabase document bucket/storage model, with owner-only access, suitable limits, graceful migration/failure handling, and no public bucket or service-role key.
8. Verify actual Android installed-PWA reader behaviour and PDF rendering on a physical device; Chromium mock tests are not equivalent to this.

### User-reported reader UX bugs to fix immediately

- Opening an Internet Archive book can show a black/empty reader area before the book content appears. Add an obvious accessible loading layer inside the in-app reader (spinner/progress indication and localized text) so users know the book is loading rather than assuming the app is broken. Handle load completion, delayed loads, errors/timeouts, retry/return paths carefully. Do not treat the iframe's generic `load` event alone as proof that book pages are ready; it may only mean the iframe document navigated. Prefer a documented and origin-validated BookReader readiness signal if one is actually available; otherwise use honest staged status and a safe timeout fallback.
- The Internet Archive BookReader has its own controls/menu inside a cross-origin iframe. The user reports that its side three-dot menu is in a different language from Otlaaly. Investigate official/verified locale support and whether the hosted embed accepts a supported locale parameter. Since the iframe is cross-origin, do not attempt DOM/CSS injection into it. If the hosted reader cannot be localized through a documented option, state that limitation and evaluate an Otlaaly-native control/menu using only the official documented iframe messaging API, or a separately hosted/localized reader architecture after testing and licensing review. Do not append an unverified language query parameter and claim it works.

### Current baseline and immediate implementation task

- v124 is confirmed live on Render at commit `09785c2529580f9dfdc47bb73e567acb7064ed5e`, deploy `dep-dchehgjl550s73f2uk20`, service `srv-dc85davlot8c73a81hcg`, URL https://otla3li-community.onrender.com.
- Working branch: `codex/otlaaly-stability-hardening`; Render auto-deploy remains disabled.
- Existing library reader iframe: `#rimLibraryReaderFrame`; wrapper: `#rimLibraryReader`; open/close lifecycle is in `otlaaly-library-v122.js`; styles in `otlaaly-library-v122.css`; the app HTML provides the iframe and reader shell.
- Immediate task: first add localized, accessible loading/error feedback around the Archive iframe and test loading/timeout/close/retry behaviour. In parallel, establish whether a supported BookReader locale override exists for the actual hosted embed; if not, don't pretend the iframe's own menu can be translated by the parent app.
- Current Library saved shelf is stored locally under `rim_library_saved_v122` and capped at 200 items. No reading progress, in-reader bookmarks, or reading history are implemented. The PDF shelf still reads local `rim_pdfs`.
- Existing v124 focused release gates: `library-regression`, `library-browser`, and `internet-archive-smoke`. The broader static-contract job has 17 known pre-existing unrelated group/messenger/social failures and must not be weakened or hidden.
- Keep this roadmap section current after each milestone, noting exact commit SHA, tested Actions run and job results, Render deployment ID/status, and device-test limitations.

## 22. Library v125 — localized reader loading feedback and locale limitation (2026-12-16)

### Implemented on the working branch

- Bumped the app shell to v125:
  - HTML app version 125.
  - Library CSS/JS query strings v125.
  - Service-worker cache `otlaaly-shell-v125`.
  - Legacy service-worker registration query v125.
- Added a visible, accessible in-app reader loading overlay above the Internet Archive iframe and local PDF iframe. It includes an animated spinner, explanatory text, a polite live status announcement, and a retry button when the iframe navigation does not complete within 25 seconds.
- Loading/timeout copy switches between Arabic and French based on the app's active `window.rimLanguage` / `rim_language` setting. The browser test changes the application language to French and verifies the reader loading message is French.
- On iframe navigation completion the overlay moves to a short settling phase and then hides. Important limitation: a cross-origin iframe's generic `load` event confirms document navigation, not that every scanned page image is ready. This implementation prevents the immediate unexplained black-screen appearance during navigation, but it does not claim to detect the first fully rendered book page. The official hosted embed currently exposes no verified ready event for the parent app.
- A 25-second navigation timeout presents a localized explanation and retry action rather than leaving the user with an unexplained blank surface.
- Existing reader controls remain above the overlay so the user can close the reader while a book is loading.

### Internet Archive embedded-menu localization investigation

- The reported side/three-dot menu is rendered inside the cross-origin Internet Archive BookReader iframe, not by Otlaaly.
- The active app language is already available in `window.rimLanguage` and `document.documentElement.lang`, and the new Otlaaly-owned loading UI respects it.
- Inspection of the official BookReader options and iframe plugin found no documented reader-UI locale/language option in the hosted embed configuration. The documented iframe messaging plugin exposes the `bookReaderFragmentChange` message for page/mode fragment synchronization; it does not expose a parent API to translate or restyle the reader's internal menu.
- Clarification from the upstream source: `bookLanguage` is book/source-language metadata, and the experimental Translate plugin translates OCR text on the scanned pages; neither is a language setting for the BookReader menus. The upstream options currently do not expose a general `uiLanguage`/locale option. A self-hosted localization would therefore need actual UI string/component changes, not merely setting `bookLanguage` or enabling page translation.
- Because the iframe is cross-origin, Otlaaly cannot safely change its internal menu DOM or CSS. Do not inject scripts/styles into it and do not append an undocumented `lang`/locale query parameter.
- Therefore, the internal Archive menu language is **not yet fixed** by v125. A real solution requires a controlled reader UI: evaluate a self-hosted/customized BookReader with a complete Arabic/French UI, check its licence/deployment obligations and exact provider integration, and test it separately before replacing the hosted embed. An Otlaaly-native menu can only replace those controls for which an officially supported reader messaging/API exists; do not claim it is equivalent without testing.

### Verification on exact commit

- Working branch: `codex/otlaaly-stability-hardening`.
- Exact branch HEAD after v125 feature commits: `64def5657ea2cc5b904dfc1ceb06e4d1ea2bf360`.
- GitHub Actions run: `49894439714` — https://github.com/laracheinarave4675-max/Application-ltla3li/actions/runs/49894439714
  - `library-regression`: success.
  - `library-browser`: success; it holds the mocked reader navigation to assert the loading layer and French copy, then releases the iframe and checks that the overlay hides.
  - `internet-archive-smoke`: success.
  - `static-contract-tests`: failure with 196 passed / 17 failed (213 total); the same known unrelated group/messenger v100/v102 and social/Page v103/v104 contract family remains. No legacy assertions were deleted or weakened.
- These checks use a mocked iframe document for browser behavior. The live smoke test validates Internet Archive search/CORS/metadata/embed endpoint reachability; neither proves every book's page imagery or a physical Android WebView/PWA render.

### Release state

- v125 changes are committed to the Render-tracked GitHub branch and the three focused Library gates pass.
- **Deployed to Render and verified Live.** Deployment `dep-dchf47c0916s73ctclj0` serves commit `55bba167df6c17bee61a93e96ff120510e8ef2f1` on service `srv-dc85davlot8c73a81hcg`; finished at `2026-12-16T20:18:45.522233Z`. Public app: https://otla3li-community.onrender.com. Focused Library gates passed on Actions run `49894742410` before deployment. The static-contract suite still has the 17 known unrelated legacy failures; no failures were hidden.
- The previously recorded Library completion roadmap in section 21 remains open: progress persistence, in-reader bookmarks, reading history, Supabase sync, more lawful catalogue sources, permitted offline reading, private PDF storage improvements, physical Android/PWA QA, and a localized controlled reader.



## 22. Library v126 — six-feature implementation checkpoint (2026-12-16)

### Scope retained
- The existing Internet Archive BookReader embed remains the reader. No reader replacement or cross-origin DOM injection was introduced.
- Open Library is a supplemental metadata discovery source only. New results are admitted only when an "ia" identifier passes the same identifier validation and can be opened through the current Internet Archive reader. Its availability hints are not treated as proof of access.
- Reading progress is accepted only from postMessage events whose origin is exactly https://archive.org, whose source is the current BookReader iframe window, and whose fragment matches the documented BookReader page-fragment shape. Resume sends the documented bookReaderFragmentChange message back to that same origin.
- Account state is split into saved books, progress, bookmarks, and history. Guest data remains namespaced locally; authenticated data syncs through the normal Supabase publishable client and owner-only RLS tables. No service-role key is used.
- Offline copies are deliberately conservative: only explicit item-level CC0 metadata plus a public, non-private PDF within the client size ceiling is eligible. Restricted, borrow-only, private, missing-license, or non-PDF records are not offered for offline download. This check is a conservative filter, not a legal guarantee about copyright in every jurisdiction. Offline files are stored in the user's browser IndexedDB, not mirrored to the app server.
- The six approved features do not include migrating personal PDFs; existing local rim_pdfs behaviour remains unchanged.

### Supabase schema
- Applied migration name: library_personalization_v126.
- Four new tables: library_saved_books, library_reading_progress, library_bookmarks, library_reading_history.
- RLS is enabled on all four, table access is granted only to authenticated, and each table has SELECT/INSERT/UPDATE/DELETE policies bound to (select auth.uid()) = user_id. UPDATE includes USING and WITH CHECK.
- Existing library_documents and private rim-documents policies were not changed.
- Verify these tables, their policies, and Supabase advisors after implementation.

### Frontend / PWA v126
- otlaaly-library-state-v126.js adds account state, progress resume, in-book bookmarks, recent history, and IndexedDB offline shelf.
- otlaaly-library-v122.js retains the existing reader and exposes the minimal state hooks required for the extension.
- index.html adds three shelves and two reader actions; shell and library asset version is 126.
- sw.js uses otlaaly-shell-v126 and precaches the state module; service worker registration requests /sw.js?v=126.
- Updated tests cover state-message checks, RLS table wiring, licensed-download restrictions, Open Library ID validation, and UI controls.

### Limitations / checks not to overstate
- The BookReader fragment event is a page-navigation signal, not a precise scroll percentage. Some items/readers may not emit it until the reader changes page.
- BookReader message behaviour must pass Chromium integration against a mock frame and then be checked with a real Internet Archive book on Android. A mock cannot prove all live archive records behave identically.
- Offline eligibility depends on item metadata, actual file list, browser CORS, network, storage quota and source terms. If a normal public PDF cannot be fetched, the app leaves the book online-only.
- No physical Android installed-PWA test has been completed by this change.
- Render auto-deploy remains disabled. Do not call v126 live until exact-head CI gates pass and manual Render deployment reaches Live on the resulting SHA.

- v126 follow-up hardening: the service worker now falls back from an exact query-string cache lookup to the pre-cached pathname, so versioned script requests can reuse the shell assets already cached for offline use.
- v126 sync hardening: legacy saved-book imports receive an epoch timestamp so existing cloud tombstones win over older local favorites; overlapping writes set a queued resync flag instead of being silently dropped.


## 23. Library v126 deployment record (2026-12-16)

- Production Render service: srv-dc85davlot8c73a81hcg.
- Exact deployed commit: 2dd2d06c5092cd1911e96fc2994e3ed5c1cff35a.
- Render deploy ID: dep-dchfh6mtlv9c73dvjfv0; Render reported status live at 2026-12-16T20:46:28.238818Z.
- GitHub Actions run 49900518131 on the exact deployed commit:
  - library-regression: success.
  - library-browser: success.
  - internet-archive-smoke: success.
  - static-contract-tests: failure with 17 pre-existing unrelated group/messenger/Pages/social contract failures. The new v126 shell-version expectation was corrected before this run; the remaining failures match the known baseline and were not suppressed.
- The follow-up commits after initial v126 work include a legacy-save tombstone precedence fix, queued retry for sync events that arrive during an active sync, and service-worker pathname fallback for versioned requests to pre-cached assets.
- The Supabase migration library_personalization_v126 is applied. Verification confirms four RLS policies per new table (SELECT/INSERT/UPDATE/DELETE).
- Keep the existing Internet Archive reader. Next required validation is a user-side check on a real Android installed PWA with a real permitted book: progress/resume, add/jump/delete a bookmark, cross-account isolation, and one item that qualifies for CC0 offline download. Do not promise all archive records will be available offline.


## 9. v142 — first-party PDF reader

- Replace the Internet Archive BookReader iframe and browser-native PDF iframe with an Otlaaly canvas reader powered by pinned \`pdfjs-dist@6.5.438\`.
- The public build installs the exact PDF.js package into ignored temporary build storage and copies only \`pdf.mjs\` and \`pdf.worker.mjs\` to \`dist/vendor/pdfjs/\`. Runtime reader assets are served from Otlaaly itself, not a CDN.
- The reader provides page navigation, page-number entry, zoom, fit-to-width, and preserves the three-dot control for showing/hiding the reader header and controls.
- Public catalogue records are checked against Internet Archive metadata. Current first iteration opens only public-domain/CC0 PDF files and rejects restricted, borrow-only, print-disabled, dark, no-preview, private, non-PDF, and excessively large files. It does not bypass access controls.
- User-saved personal PDFs and IndexedDB offline PDFs use the same canvas reader.
- Reading history, page progress, resume, and bookmarks are now driven by page-number events from PDF.js, not BookReader iframe postMessages.
- PDF.js modules are cached lazily by the service worker when first requested, instead of forcing their larger download on every app install.
- Browser smoke test builds a valid two-page PDF fixture and tests catalogue rendering, page navigation, bookmark creation, zoom, toolbar auto-hide/reveal, URL locality, and opening a personal PDF.
- Before release, CI and a live-device test must pass. A failed or missing public PDF remains in the Otlaaly screen with an explanation; it is never redirected to an external reader.
