# Handover

Where things stand right now. Rewrite this at the end of every session.
Last updated: 2026-12-28, model claude-opus-5-6. The newest section comes first.

## Latest on 2026-12-27: online, and in real use
The site is at https://aceplan-app.pages.dev (Cloudflare Pages, project `aceplan-app`). Every merge into `main` deploys it.
- Done: Google sign-in is published; `ALLOWED_ORIGINS` has the site and `http://localhost:8080`; the hourly check runs;
  GitHub Pages is off. The AI and email sign-up stay off.
- The owner's study plan is entered (20 subjects, 21 exams, 37 assignments, 194 topics, 174 Word files) and shows up on
  their phone.
- Pull request 14, merged: materials by title, Word files saved under their title. Trace:
  `docs/work/material-order-and-names.md`; decision D50.
- The contact address is set at the host, and deleting a test account on the live site removed everything it had.
- The owner's daily timetable is entered. Its blocks belong to archived subjects (Study, Gym, Lunch and so on), so that
  they stay out of the lists for exams and the timer. Do not delete those subjects.
- The private project folder was tidied: finished plans, old roadmap versions and mock-up pictures are gone.
- zod is updated to version 4 (D51, trace `docs/work/zod-4.md`). The 40 small updates (D52) and
  react-router 7 (D53) are in too, and the seven functions were deployed again after them.
- All six AI tools were tried with the real models on 2026-12-28. What that showed is fixed (D55, trace
  `docs/work/ai-before-launch.md`). Next, in this order: deploy the functions, set the limits of D55 in the database, set
  `VITE_AI_TOOLS=on` at the host, merge, and look at the live site.
- More ways to sign in (D54, trace `docs/work/more-sign-in.md`): built, shown only when `VITE_SIGN_IN_WITH` names them.
- `main` is protected on GitHub: changes need a pull request and six passing checks.
- Next: the open lines of `docs/LAUNCH_CHECKLIST.md`, first a backup, because real data is in the project now.
- Watch out for: Groq's free plan allows about 25 full AI calls a day for everybody together, and about one a minute.
- Watch out for: materials have no field for the original name of a file.

## Earlier on 2026-12-26: Phase 0 (live project), the backend is set up
The Supabase project `AcePlan` in Mumbai is the one in `supabase/config.toml`.
- Done: 27 migrations applied; seven functions deployed with the AI off; `ALLOWED_ORIGINS` was `http://localhost:8080` until the site went online.
- Checked live: every table has row level security and none can be read without signing in; the functions answer 401 to
  the public key; another site's address is not allowed; both buckets have their limits; `types.ts` fits the database.
- Not tried yet: anything as a signed-in student. The owner first turns on Google sign-in and turns off "Confirm email".
- Supabase's security advisor warns about functions that visitors can run. `report_error` and `recent_error_count` are
  meant to be open (D34); the others are trigger functions, which the database refuses to run on their own.
- Next: sign in on `http://localhost:8080` and work through `docs/TEST_CHECKLIST.md`; then `docs/LAUNCH_CHECKLIST.md`.

## Earlier on 2026-12-25: Phase 8 (AI extras), code complete
Pull request 9, merged. Trace: `docs/work/phase-8-ai-extras.md`;
decisions D46 to D49. **The AI stays off in production.**
- Done in code: PDF and Word files for the AI tools; the provider as a setting; one daily budget for everybody; replies
  checked against a schema; notes that keep to the material; flashcards drafted by the AI.
- Both models named in the old code were shut down by Groq in summer 2026. No model is named in the code any more.
- Not tried with a real model, only with a played provider. "Turning the AI on" in `docs/DEPLOYMENT.md` says what to set.
- Watch out for: an AI function is `Deno.serve(aiEndpoint(...))` and nothing else calls the provider. A new one goes into
  the lists in `functions.wiring.test.ts` and `site.test.tsx`, and into `supabase/config.toml`.
- Watch out for: the newest migration is dated 2026-12-28, ahead of the calendar. The next one needs a later number,
  because they are applied in the order of their names.
- Next: every phase of the roadmap is done in code, and what is left waits for the owner. Pull requests 1 to 9 were
  merged into `main` on 2026-12-25. In this order: make the Supabase project (`docs/SUPABASE_SETUP.md`); go live (`docs/LAUNCH_CHECKLIST.md`); try each AI
  tool with a real model and turn the AI on. To decide: a library for importing timetables from Excel (ST22),
  the private calendar feed (D36), reminders that AcePlan sends (D39), a visitor counter.

## Earlier on 2026-12-24: Phase 7 (study tools), complete
Branch `phase-7/study-tools`, draft pull request 8 into `phase-6/reach`. Trace: `docs/work/phase-7-study-tools.md`;
decisions D40 to D45.
- Done in code: focus mode; a portfolio to print; weekly review; attendance; past papers; flashcards; files that open
  inside the app, with tags and a link to an exam.
- Watch out for: a topic is lowered by a past paper in the app, not in the database (D43). A new kind of file for the
  viewer needs its type in `src/lib/materials.ts`, never the type the server reports (D45).
- CI keeps pictures of all pages for a week: `gh run download RUN -n pictures -D FOLDER`.

## Earlier on 2026-12-24: Phase 6 (reach), code complete
Branch `phase-6/reach`, draft pull request into `phase-5/launch`. Trace: `docs/work/phase-6-reach.md`; decisions D35 to D39.
- Done in code: using the app without an account, and moving that work into an account later; calendar
  files, saved and opened from the Timetable menu; search (Ctrl+K); reading and the timer
  without a connection.
- Left in this phase: the private calendar feed and reminders that AcePlan sends, both for the owner to decide
  (D36, D39). Importing a
  timetable from Excel (ST22) needs a new dependency, so ask the owner first.
- Watch out for: a new table has to be placed in `MOVES` in `src/data/deviceStore.ts`, after the tables it
  points to. A new empty column needs its default in `src/data/memoryStore.ts`. Both are type errors when
  forgotten. A screen that needs the server asks `useStore().account !== GUEST` first. The
  service worker exists only in a build; to get rid of an old one while testing, unregister it in the browser.

## Earlier on 2026-12-24: Phase 5 (ready for the first deploy)
Branch `phase-5/launch`, draft pull request 6 into `phase-4/product-loop`. Trace:
`docs/work/phase-5-launch.md`; decisions D30 to D34.
- Done in code: deleting and exporting an account, limits on uploads, privacy, terms, about and contact
  pages, a landing page with the real planner, pages written into the HTML, security headers, real 404
  answers, icons and share picture, switches for email sign-up and AI, crash reports with an hourly check.
- Left, all for the owner: every open line of `docs/LAUNCH_CHECKLIST.md`.
- Next without a live project: Phase 6 (guest mode, calendar file, import, offline).
- Watch out for: a new address goes into `APP_ROUTES` in `scripts/prerender.mjs`; a new column needs its
  words in `src/lib/storedData.ts`; both fail a check when forgotten. `vite preview` does not apply the
  headers and redirects, `npx wrangler pages dev dist` does. Email sign-up and AI are off in a local build
  unless `.env` turns them on (`docs/SUPABASE_SETUP.md`, section 4).
- Merge pull requests in order: 1 into `main`, then 2, 3, 4, 5, 6.

## Later on 2026-12-24: Phase 4 (study planner, data layer, grades)
Branch `phase-4/product-loop`, pull request 5 into `phase-3/identity`. Trace:
`docs/work/phase-4-product-loop.md`; decisions D26 to D29.
- Done: every item of the phase in code. Lint is green for the first time and strict typing is on.
- Left: the owner tries it with a real semester (needs Phase 0) and says whether the plan is sensible.
- Next without the live project: Phase 5 items that need no deployment, then Phase 6.
- Watch out for: read and write tables only through `src/data`. A new table needs a grant, a row in
  `supabase/ci/94_isolation_test.sql`, and the regenerated `types.ts` from the CI artifact
  `database-types`. Settings load separately: wait for `useSettings().loading` before showing a scale.

## 2026-12-24: Phase 3 (new look, one frame, accessible pages)
Branch `phase-3/identity`, pull request into `phase-2/self-checks`. Trace: `docs/work/phase-3-identity.md`;
decisions D24 and D25.
- The owner approved the mock-ups: typeface B, both themes, the exam calendar.
- Done: F11, F12, F13, F14, F15, F17, F18, F19, F21, F26. Both lists of known faults are gone.
- Next: Phase 0 (live project) needs the owner. Without it: Phase 4, starting with one data layer (F6).
- Watch out for: a colour value outside `src/index.css` or `subjectColors.ts` fails a test, and so does
  a button or field without a name. Wide content needs `grid-cols-1`, because a plain grid column
  grows with its content.
- Merge pull requests in order: 1 into `main`, 2 into 1, 3 into 2, then this one.

## Later on 2026-12-23: Phase 2 (checks that run themselves)
Branch `phase-2/self-checks`, pull request 3 into the Phase 1 branch. Trace:
`docs/work/phase-2-self-checks.md`; decisions D22 and D23.
- Built: table access for new Supabase projects, isolation test, browser journeys, page layout and
  accessibility, contrast, bundle budget, update schedule. CI: all jobs pass except `lint`, down from
  90 errors to 28.
- Phase 3 mock-ups, round 2 (F26), are drawn and wait for the owner: typefaces, light theme and the
  exam calendar chart. The pictures are in the Word file in
  `Mockups-Round-2-2026-12-23`, in the project folder outside this repository. Do not start F11 or
  F15 before the answers.
- Next: Phase 0 (live project) as soon as the owner sends the project ref, or Phase 3 once the
  mock-ups are approved.
- Watch out for: a new table needs a grant and a row in `supabase/ci/94_isolation_test.sql`, or CI
  fails. Fixing a known fault also fails CI until it is taken off its list; that is intended.
- Pull requests stack: 1 into `main`, 2 into 1, 3 into 2. Merge in that order.

## Session of 2026-12-23: B7 (private file storage) and B18 (password rule)
- Pushed the five commits that were waiting (B15, B13, B17, B22, B23). CI on pull request 2: `checks`,
  `audit` and `db` pass, so the B15 migration has now run on real Postgres 15; `lint` red as known.
- B7 is done in code: resumes, certificates and materials are private and open through links that
  expire; profile pictures have their own public bucket (D20). Suite 207 passed in 17 files;
  `replay.sh` passes on Postgres 15 in Docker. Not tried live.
- B18 is done in code: 10 characters for new passwords, any existing one can sign in (D21). CI on
  pull request 2: 215 passed in 18 files; `checks`, `audit` and `db` pass, `lint` red as known. Its
  planted-bug run is done: 10 of 10 caught. Owner step in Phase 0: set the same minimum in the
  Supabase project (`docs/SUPABASE_SETUP.md`, section 3).
- That completes Phase 1 in code. Next: Phase 2 (end-to-end, layout, accessibility and isolation checks). Phase 0 (the live project) is
  still the biggest blocker and needs the owner.
- Watch out for: Docker works on this machine, so run `supabase/ci/replay.sh` in a `postgres:15`
  container instead of PGlite. Memory is tight and the owner saw screen
  glitches under load: check free memory first, run one job at a time with
  `npx vitest run --maxWorkers=1`, and let CI run the full checks.

## Session of 2026-11-17 to 18: Phase 1 (truth and safety) started
Branch `phase-1/truth-and-safety`, branched from `phase-b/security`, three commits, trace in
`docs/work/phase-1-truth-and-safety.md`. The owner approved starting the roadmap on 2026-11-17.
- H1 `ab0ffce`: invented numbers and features removed from the landing page.
- B14 `324fd6c`: dompurify critical advisory fixed, production advisories 21 to 3, CI job `audit`
  added (fails on critical). The two left (zod, react-router) are deferred with reasons in D14.
- B16 `ce1b3c5`: one local-date helper (`src/lib/localDate.ts`) used everywhere; 52 new tests run
  in three time zones. Suite: 106 passed in 9 files; typecheck clean.

- B13 (2026-11-18): the reset email now leads to a real `/reset-password` page that sets the new
  password and signs out other devices (`updatePassword`, D16). Owner step: add that URL to the
  Supabase redirect list (`docs/SUPABASE_SETUP.md`). Suite 145 passed in 12 files. Not tried live.
- B23 (2026-11-18): function imports pinned and `Deno.serve` instead of std `serve`; the timetable
  upload sends and validates its real image type (D19). Suite 191 passed in 14 files. The five
  functions have never been run: first deploy is the test for `Deno.serve` and for PNG and WebP.
- B22 (2026-11-18): the notes prompt no longer asks the model for image links; only images already
  in the student's material may be reused (D18). Suite 161 passed in 13 files. Edge function not run.
- B17 (2026-11-18): sign-up and reset answers no longer reveal who has an account; unknown provider
  errors show one generic message (D17). One difference remains while email confirmation is off.
  Suite 154 passed in 12 files.
- B15 (2026-11-18, commit `9e18d7c`): the timer keeps one database row
  per session with a status; new migration, `src/lib/studyTimer.ts`, rewritten `StudyTimer.tsx`.
  Suite: 132 passed in 11 files; typecheck clean; migrations replay on PGlite. Details and the
  planted-bug results are in the trace file; the decision is D15.

Next (B7 since done, see the top): reproduce C9 and C10 on the live project when one exists. Phase 2 (CI layout, accessibility and contrast checks, a cross-user
isolation test) can run beside these.

Watch out for:
- B15 changed the database (it passed CI's Postgres 15 on 2026-12-23), and `types.ts` was hand-edited for two columns: regenerate it in Phase 0. Old
  "[IN PROGRESS]" backup rows become `abandoned` (kept, not counted), not `paused` as first
  discussed; see D15 for why.
- Never run a bare `npm audit fix`. It bumped dev-only rollup to 4.68.5, and Windows Application
  Control blocked that native binary on the owner's machine, so tests and build died. Update by
  name with `npm update <packages>`. Rollup stays at 4.24.0 (not retested after waiting, since a
  first-load block can clear).
- `@tiptap/core` and `@tiptap/pm` are at 3.34 while the other Tiptap packages are at 3.19; the
  notes editor was never opened in a browser. Open it once.
- Not verified anywhere in Phase 1 so far: behaviour in a browser, and everything live. There is
  still no Supabase project.
- A hook leaves empty junk files in the repo root when written text contains arrows or braces;
  check `git status --short` after edits.

## Session of 2026-11-13: second audit, plan only
No project code changed. What was done: a full re-audit, a browser run of every page at five
screen widths against a mocked backend (there is still no live project), and a new phased plan.
The plan and the findings are in the private project folder as
`AcePlan-Audit-Roadmap-2026-11-13-rev3.docx`. Revision 3
(2026-11-14) includes the owner's answers of 2026-11-13 and the chosen palette (recorded here
as D13 in `DECISIONS.md`) and supersedes revisions 1 and 2 and the September roadmap for
planning. The roadmap itself is never committed to this public repo.

Palette chosen by the owner on 2026-11-13 from mock-ups: Forest Ink `#04100C`, Deep Teal `#163E44`, Citrus Yellow
`#E4F455`, dark theme first. The light theme uses Oat `#EEE6D6` as the page colour with Deep
Teal as the action colour, because citrus has no contrast on a light page. The mock-ups also
propose the typefaces (Bricolage Grotesque for headings, Instrument Sans for the interface) and
the "runway" chart; those are proposals, not yet approved. See D13 in `DECISIONS.md`.

Also settled on 2026-11-13: the audience reading, the contact address, and the first-deploy
conditions (Google sign-in only, AI off). A session may create the new Supabase project; it has
not been created yet. Still open: the smaller questions in section 10 of the roadmap.

The plan now has nine phases (0 to 8): backend with seed data, truth and safety, self-checking
pipeline, new visual identity and shell, the product loop, a first deploy, reach, study tools,
and AI extras. No code is to be written until the owner approves the revised plan.

Measured on this branch at 36181a1 on 2026-11-13: `npm run typecheck` exit 0 (117 files),
`npx vitest run` 54 passed in 8 files, `npm run build` ok (entry chunk 487.74 kB, 146.88 kB gzip),
`npx eslint src supabase` 103 problems (89 errors, all `no-explicit-any`). Pull request #1 is still
open and unmerged. The owner's Supabase account holds three projects and all are paused, so
"Blocked on the owner" item 1 is unchanged.

What is left: the owner's answers, then the new plan's phases 1 and 2 (they need no live project).
The "Next" list further down is the September order; where the two differ, the new plan wins once
the owner accepts it.

Watch out for: the Playwright browser tool writes a `.playwright-mcp` folder into the repository
root and it is not git-ignored; delete it before finishing a session.

## Where the private files are
The owner's hard rule: everything made for this project that is not code lives in
`D:\Projects and Research papers\PBL Project - Aceplan`. There you will find the private audit
roadmap (revision 3, which starts with the state on 2026-12-27), the private follow-ups, the backup
guide `AcePlan-Backup-Guide-2026-12-27.docx`, the approved mock-ups, and the coursework in `Old`.
Never save such files on the Desktop.

## Direction (settled, see DECISIONS.md)
Semester planner for students; AI notes and quizzes are opt-in. Authentication moves to
Supabase built-in Auth with Google sign-in plus email and password (D1, D2).

## Current branch
`phase-b/security`, branched from `phase-a/foundation`. PUSHED on 2026-09-30 and open as pull
request #1 into `main` (NOT merged; the repo is public). `main` is untouched at 0bb5a65. The
owner's rule: do not merge until the edge functions have been tried against a live Supabase project.

First real CI run (2026-09-30, run 36630859816): `checks` PASS (typecheck, tests, build on Linux,
Node 24), `db` PASS (the real `supabase/ci/replay.sh` on Postgres 15: all migrations applied, the
quota test printed `quota checks passed`, 14 tables), `lint` FAIL as expected: 103 problems, 89
errors (all `@typescript-eslint/no-explicit-any`), 14 warnings. Measured the same locally.

## Phase A (foundation): status
| Task | State |
|---|---|
| 1 Repo hygiene and docs | Done, committed |
| 2 Lint gate | Partly done: 3 of 104 errors fixed early; the rest are `no-explicit-any` (101 then, 89 now after code was removed and rewritten). The rule relaxation was refused by the config-protection hook (D3). Owner decided 2026-09-30 (D12): FIX them in source, last, after a live project exists |
| 3 Typecheck script and unit tests | Done, committed. 7 tests in 2 files pass; 4 planted bugs were all caught |
| 4 Migration replay harness | Done. Verified locally in a throwaway PGlite and then for real in CI on 2026-09-30: `replay.sh` on Postgres 15 passed |
| 5 CI workflow | Done and run: pull request #1 gave `checks` pass, `db` pass, `lint` fail (known, see above) |
| 6 Supabase setup runbook | Written (`docs/SUPABASE_SETUP.md`). Creating the new project and the Google OAuth client is blocked on the owner's accounts |

All of the above is committed on the branch except whatever `git status --short` shows.

## Phase B (security and auth): status
| Task | State |
|---|---|
| 1 Restrict the OTP table | Done, committed. Replay assertion "no allow-everything policy" failed before the migration and passes after |
| 2 Auth rewrite | Done, committed. Sign-in uses only Supabase built-in email/password and Google (`src/lib/auth.ts`, 13 tests, 9 planted bugs caught). The custom OTP screens are gone from `Auth.tsx`; signup now saves the full name |
| 3 Shared function helpers | Done, committed (`supabase/functions/_shared/`, 12 tests, 10 planted bugs caught) |
| 4 Harden the five AI functions | Done, committed. Each function requires a real signed-in user, size-checks input, applies a daily quota, returns generic errors, uses a CORS allowlist. The functions themselves have NOT been run (no Deno, no project on this machine): they are verified by reading, by typecheck of the client, and by the helper tests only |
| 4b Client sends the user token | Done, committed (`src/lib/functionsAuth.ts` + 2 tests, four call sites) |
| 5 Daily AI quota | Done, committed. Migration plus behaviour test verified in PGlite; 3 broken variants caught |
| 6 Sanitized Markdown | Done, committed (`src/lib/safeHtml.ts` + 4 tests, three call sites, new dependency `dompurify`, D8) |
| 7 Retire the OTP functions | Done: `send-otp` and `verify-otp` deleted, config entries removed, migration `20260929000200_drop_email_otps.sql` added. Replay: 16 migrations, 14 tables, no `email_otps` |

Follow-ups Phase B leaves open:
- `src/integrations/supabase/types.ts` still lists `email_otps` and lacks `ai_usage`. It must be
  REGENERATED from the new project (never hand-edited); see `docs/SUPABASE_SETUP.md`.
- `src/components/ui/input-otp.tsx` and the `input-otp` package are now unused; removing them is a
  separate cleanup.
- Public storage (avatars, resumes and certificates share one public bucket): the owner decided on
  2026-09-30 to split it NOW (avatars public; resumes and certificates private, opened by
  short-lived links). Done in code on 2026-12-23 (B7, D20).
- Live checks once a project exists: anon-key request to an AI function gets 401, signed-in works,
  the 51st call in a day gets 429, Google sign-in returns to `/dashboard`.

## Phase C (correctness): status
Most planned Phase C items were already fixed inside Phase B: the broken model ids, the signup
that could not finish (the flow was removed), the quiz-grader crashes and the `NaN` percentage, and
the "AI gateway" error wording.

| Item | State |
|---|---|
| Notes uploader read PDF/Word as text | Fixed and committed: plain-text files only, binary refused with a message (`src/lib/fileText.ts`, 9 tests, 8 planted bugs caught after one gap was closed). The owner decided on 2026-09-30 to add real PDF and Word support (D12); done in Phase 8 (D49) |
| Grader trusts the quiz key sent by the browser | Deliberately NOT done. The only person it can help is the student cheating their own practice score, so a server-side quiz store is not worth its cost now. Revisit if scores are ever shared or ranked |
| JSON mode for quiz and grading replies | Done in Phase 8 (D48): every reply is checked against a schema |

## Phase D (frontend and UX): status
Trace: `docs/work/phase-d-frontend.md`.

| Item | State |
|---|---|
| Bundle split by route | Done, committed. Main entry chunk 1,821.88 kB to 487.74 kB (524.30 to 146.88 kB gzip); heavy pieces load only on their pages |
| One protected-route wrapper | Done, committed (`ProtectedRoute`, 5 tests, 6 planted bugs caught). `AINotes` and `Quiz` are now covered too |
| Dead share-image tags | Removed (D11). The `@aceplan` Twitter handle was removed on the owner's instruction (2026-09-30) |
| Split `Exams.tsx`, remove the 89 remaining `any` types, TanStack Query, accessibility pass | NOT done: need the running app to verify safely; see the trace file. The `any` fixes are the owner's chosen lint route (D12) and come last |
| Hosting fallback file | Not added (D11): only needed if the host is Netlify |

Function settings to set on the new project: see `docs/DEPLOYMENT.md`.

## Blocked on the owner
1. New Supabase project (needs their account), then Google OAuth client (needs Google Cloud), a
   Groq API key, and setting the function secrets. Step-by-step:
   `docs/SUPABASE_SETUP.md`.
2. Trying the app for real, and the three live security checks (`docs/TEST_CHECKLIST.md`).
3. Reviewing and merging pull request #1 after that.
4. Cloudflare Pages account and deploy; weekly backups; one restore drill and one rollback drill.
5. `.env.example`: permission settings deny `.env*`, so none was created (D6). Optional.

Decided by the owner on 2026-09-30 (D12) and NOT blocking: lint route, push, storage split, PDF and
Word support, host, Twitter handle, where docs live.

## Phase E (deploy and operations): status
Only the documentation could be done without the owner's accounts: `docs/DEPLOYMENT.md` (host
setup, post-deploy settings, monitoring, backups, rollback, cost) with each vendor fact marked
checked or not checked. Vendor facts checked on 2026-09-29: Cloudflare Pages serves unknown paths
as a single-page app when there is no `404.html`; the Supabase Free plan has no automatic backups
and no point-in-time recovery; its limits are 2 projects, 500 MB database, 1 GB storage, 50,000
monthly active users and 500,000 function invocations a month. NOT checked: Cloudflare Pages and
Groq free limits, the Supabase inactivity-pause threshold, host build settings. Nothing is
deployed, no rollback or restore drill has been done, and no alerting exists.

## Next
Code work the owner has approved, in this order (D12): 1) the private-storage split (done 2026-12-23), 2) PDF and Word
reading for AI notes (two new dependencies; record their names in DECISIONS.md), 3) the `any` fixes,
last and only once a live project exists so they can be tried. Everything else waits on the owner's
accounts (see "Blocked on the owner"). The detailed audit roadmap is kept privately
in the project folder, outside this repo.

## Watch out for
- A first-touch gate hook denies the first write of every new file until facts are stated; state
  them after the denial, then retry. Batches: the denied call fails while siblings apply.
- A config-protection hook blocks edits to lint configs.
- The first Vitest run on this machine can take about 2 minutes (cold cache); later runs take a
  few seconds.
- `npm i vitest` picks a version needing Vite 6; `vitest@^3` is what works with Vite 5.
- `tsc -b` leaves `*.tsbuildinfo` files; they are now git-ignored.
- Shell tools sometimes fail with a transient classifier error; retry once, then work on
  editor-only tasks.
- Local Node 24.19.0, npm 11.17.0. CI uses `.nvmrc` (24).
