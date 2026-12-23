# Phase 1: truth and safety

One trace file for the whole phase; each item is a section. Plan source: the private audit
roadmap (revision 3), section 9, Phase 1.

- Type: feature (bundle of fixes)
- Status: in progress
- Owner and model: project owner / claude-sonnet-5-5
- Started: 2026-11-17
- Branch: `phase-1/truth-and-safety`, branched from `phase-b/security` (pull request 1 is still
  open, so this branch carries those commits too)

## H1: invented numbers and features on the landing page (done)
Found: the roadmap finding H1. `src/pages/Index.tsx` claimed 10,000+ students, a 95% success
rate, reminders and search; none exist.
Done: removed the fake avatar row and the two floating stat cards; reworded the hero, exam,
materials and call-to-action copy; footer year is computed. Commit `ab0ffce`.
Verified: grep of `src` for "10,000", "10k+", "95%", "thousands of", "searchable", "intelligent",
"and reminders" finds only a code comment and CSS `hsl(... 95% ...)` values. Typecheck clean,
54 tests pass in 8 files, eslint clean on the file.
Left for Phase 3: gradient text, sparkle logo and the other generated-look patterns (U8).

## B14: dompurify and production advisories (done, see D14)
Found: `npm audit --omit=dev` reported 21 advisories, 1 critical (dompurify).
Tried: unqualified `npm audit fix` bumped rollup to 4.68.5, which Windows Application Control
blocks on this machine (`ERR_DLOPEN_FAILED`, "An Application Control policy has blocked this
file"); typecheck still passed but vitest and build died. Reverted the lockfile, ran `npm ci`,
and updated only the named production packages. `--omit=dev` on `audit fix` is dangerous: the
dry run planned to remove 271 dev packages.
Verified: typecheck clean; 54 tests pass in 8 files; build succeeds (11.80 s);
`npm audit --omit=dev` shows 3 advisories (zod high, react-router and react-router-dom moderate),
each deferred with a written reason in D14. New CI job `audit` exits 1 on the old lockfile and 0
on the new one.
Not verified: the Tiptap editor in a browser (core and pm are at 3.34, the extensions at 3.19).

## B16: dates on the student's local calendar (done in the browser code; storage part deferred)
Found: finding C11. Eight places built "today" with `toISOString().split('T')[0]` (the UTC day;
in India that is yesterday until 05:30) and about fifteen read a bare `YYYY-MM-DD` column with
`new Date(...)`, which is UTC midnight and shows the previous day west of Greenwich.
Done: `src/lib/localDate.ts` (`todayLocal`, `toLocalDateString`, `parseLocalDate`, `addDays`,
`daysUntil`, `computeStreak`) used by StudyTimer, badgeUtils, Statistics, Exams, Profile,
EditExamDialog, SubjectCard, UpcomingExams, MySubjects and SubjectDetail. The streak walk in
badgeUtils is now the pure `computeStreak`, so it can be tested.
Verified: 52 new tests, run in three zones (Asia/Kolkata, America/Los_Angeles, Pacific/Auckland)
against an `Intl.DateTimeFormat` oracle that does not use the code under test. Nine planted bugs
(UTC day, `toISOString`, UTC-midnight parse, rollover accepted, 24-hour-block addition, truncated
day count, yesterday ignored, wrong step after yesterday, gaps counted) were each killed, one per
run; the file was restored and the 52 pass again. Full suite 106 passed in 9 files; typecheck
clean; the grep for `toISOString().split` and `new Date(exam_date|date)` finds nothing left.
Not done: the roadmap also says to store session timestamps with a time zone. That needs a
migration and belongs with B15 (timer rows). `CertificateCard` and `BadgeCard` still format a
date with the runtime default; the certificate date column was not checked. The week still starts
on Sunday (C13). Not tried in a browser: no live project.

## B15: the study timer writes one row per session (done in code; not tried live)
Found: finding C10. Pause deleted the saved row id from localStorage, so the next backup inserted
a second row holding the whole elapsed time. Backup rows were marked only by a note starting
"[IN PROGRESS]", while Statistics filtered a different prefix that nothing writes, so unfinished
rows were counted. A paused timer could not be saved, and closing the tab while paused lost it.
Done: migration `20261118000000_study_session_status.sql` (status, resumed_at, one-open-row
index, status check, backfill, trigger ignores abandoned rows); `src/lib/studyTimer.ts` (pure
start, pause, resume, stop and elapsed); `StudyTimer.tsx` rewritten around the single row;
Statistics and the streak check count only completed rows; `types.ts` hand-edited for the two new
columns. CI gained `supabase/ci/before/` (seed old-shaped rows just before a migration) and
`97_session_status_test.sql`. Decision record: D15.
Verified (same session): `npm run typecheck` exit 0; `npx vitest run` 132 passed in 11 files
(20 in studyTimer.test.ts, 6 in StudyTimer.test.tsx, the rest as before); `npm run build` exit 0,
3577 modules; lint 103 problems after, and per file StudyTimer.tsx went from 2 errors and 1
warning to none, Statistics.tsx and badgeUtils.ts unchanged. Migration replay on PGlite: 17
migrations, 14 tables, `session status checks passed`, `quota checks passed`, RLS check passed.
Planted bugs, one per run, each applied from a script that throws if the pattern is absent:
SQL 9 of 9 caught; studyTimer.ts 16 of 16 caught after one test was added (two survived the
first run: a missing test for a paused row that carries a stale resumed_at, and a redundant
guard that was removed); StudyTimer.tsx 11 of 12 caught after the clock was moved to 01:30
local. The survivor passes `seconds` instead of `final.duration` to the badge check, which are
equal at the moment of the click, so no test can tell them apart.
Not verified: behaviour in a browser, the real Postgres 15 `replay.sh` in CI (PGlite stood in),
the Radix Select (the component test replaces it with a native select), and the whole thing
against a live Supabase project. A student whose tab stays open overnight while running will
record the night; there is no idle timeout.

## B13: password reset can be completed (done in code; not reproduced live)
Found: finding C9. The reset email redirected to `/auth`, which sends any visitor with a session to
`/dashboard`; a recovery link creates a session, so the student was signed in once and never
offered a place to set a new password. Nothing in the code called `updateUser`.
Done: `sendPasswordReset` now redirects to `/reset-password`; new `updatePassword` in
`src/lib/auth.ts` (validate, `updateUser`, then `signOut` with scope `others`); new public page
`src/pages/ResetPassword.tsx` and its route in `App.tsx`; runbook step in
`docs/SUPABASE_SETUP.md` (the redirect URL must be allow-listed). Decision record: D16.
Verified (same session): `npm run typecheck` exit 0; `npx vitest run` 145 passed in 12 files (5 new
in auth.test.ts, 8 in ResetPassword.test.tsx); `npm run build` exit 0, 3578 modules; lint stays at
103 problems with none from the new files. The 6 new auth tests failed before the code existed.
Planted bugs, one per run from a script that throws if a pattern is absent: 16 of 16 caught (7 in
`auth.ts`, 9 in the page) after one survivor, a missing check that both typed passwords reach
`updatePassword`, was closed. Both files restored byte-identical (`cmp`).
Not verified: the real email, the real link and a real session (no live project); that the Supabase
client really finishes processing the link before `getSession` answers, which is documented
behaviour that was relied on and not run; signing out a second real browser. Old emails sent
before this change still point at `/auth`.

## B17: sign-up and reset answers no longer say who has an account (done; one difference remains)
Found: finding S9. Sign-up answered "This email is already registered", and
`friendlyAuthError` passed any other Supabase text straight to the screen.
Done in `src/lib/auth.ts` and `src/pages/Auth.tsx`: an allow-list in `friendlyAuthError` with one
generic fallback (the original is logged); an already-registered reply now returns the same result
as a new account awaiting confirmation; shared notices `SIGN_UP_NOTICE` and `RESET_SENT_NOTICE`.
Decision record: D17.
Verified (same session): the 9 new or changed tests failed before the code; then `npx vitest run`
154 passed in 12 files; typecheck exit 0; build exit 0; lint 103 problems, and `auth.ts` and
`Auth.tsx` are each 0 errors 0 warnings before and after. Planted bugs, one per run: 13 of 13
caught; `auth.ts` restored byte-identical (`cmp`).
Not done: with email confirmation off, a new sign-up is signed in at once and an existing address
is not, so the two can still be told apart by watching; only confirmation ON closes that (Phase 5).
Not verified: the wording on screen in a browser (`Auth.tsx` has no test), and what Supabase
really returns for a duplicate sign-up on a live project; the "already registered" text is assumed
from Supabase's documented message.

## B22: generated notes stop inventing image links (done in code; model behaviour not seen)
Found: finding C14. `generate-ai-notes/index.ts` asked for 3 to 5 Wikimedia image URLs and told
the model to "test" them; a model cannot. Expect broken images in generated notes.
Done: new `supabase/functions/_shared/notesPrompt.ts` (`IMAGE_RULES`); the function uses it; the
old image guidance, the "Image Verification" block and the matching clause in the user message are
gone. Decision record: D18.
Verified (same session): 7 new tests failed against a stub, then passed; `npx vitest run` 161
passed in 13 files; typecheck exit 0; lint 103 problems, unchanged. Planted bugs, one per run: 11
of 11 caught after one survivor (the "include no images" instruction could be dropped because a
neighbouring phrase also matched the test) was closed; both files restored byte-identical.
Not verified: the edge function itself (no Deno), and the real model's behaviour. The notes page
still renders any image URL the model writes (see D18).

## B23: pinned function imports and the real timetable image type (done in code; functions not run)
Found: findings S14 (the supabase-js import floated at "@2" and the functions used the old
`std@0.168.0` `serve`) and C15 (`parse-timetable` labelled every upload `image/jpeg`).
Done: supabase-js pinned to 2.78.0; all five functions use `Deno.serve`; `parseImageType` in
`_shared/http.ts`; `parse-timetable` validates the type and builds the data URL from it; the upload
dialog sends `file.type` and offers only JPEG, PNG and WebP. Decision record: D19.
Verified (same session): of the first 27 new tests, 25 failed against the old code and 2 were scan
sanity checks that pass by design; 3 more were added during the planted-bug pass (30 in all, 191
total); `npx vitest run` 191 passed in 14 files; typecheck exit 0; build exit 0; lint 103 problems,
unchanged. The pinned URL answers 200. Planted bugs, one per run: 17 of 17 caught after one
survivor (a one-item array `["image/png"]` was not in the refuse list) was closed; all five files
restored byte-identical.
Not verified: `Deno.serve` and the pinned import under the real Supabase runtime (no Deno, no
project); that Groq's model accepts PNG and WebP; the friendly 400 message (the client shows a
generic error, see D19).

## B7: personal files are private (done in code; not tried live)
Found: finding S6, approved as D12. Resumes and certificates shared one public bucket with avatars.
Done: migration `20261223000000_private_file_storage.sql` (private `study-materials`, new public
`avatars` bucket with own-folder policies, old URLs converted to paths); `src/lib/privateFiles.ts`
(`openPrivateFile`); `Profile.tsx`, `AddCertificateDialog.tsx`, `CertificateCard.tsx` and
`MaterialCard.tsx` use it. CI: `96_private_storage_test.sql` with its seed, grants in the stubs, and
a standing check in `99_assert.sql` that `avatars` is the only public bucket. Decision record: D20.
Verified (same session): 4 of the first 12 new tests failed on the old code (the other 8 cover the
new helper, the file scan's own sanity check and an unchanged case); then `npx vitest run` 207 passed
in 17 files (16 new); typecheck exit 0; build exit 0, 3579 modules; lint 103 problems, unchanged. The
real `replay.sh` ran on Postgres 15 in Docker, the image CI uses: 18 migrations, `private storage
checks passed`, exit 0. The storage checks run as the real roles and pair every refusal with the same
action succeeding for the owner.
Planted bugs, one per run: SQL 19 of 19 caught. Client 20 of 20 caught after five survivors were
closed; the important one was a resume sent to the public bucket, which no test noticed until the
profile page got its own test file.
Not verified: a real upload, a real signed link and a real browser tab (no live project); that
Supabase refuses the old public URL (added to the live checks in `docs/TEST_CHECKLIST.md`).

## B18: a longer rule for new passwords (done in code; one project setting remains)
Found: finding S10. The minimum was 6, and signing in shared the sign-up rule.
Done: 10 characters for sign-up and reset, any existing password for sign-in, the rule shown on both
forms, a clear message for Supabase's weak-password replies (`src/lib/auth.ts`, `Auth.tsx`,
`ResetPassword.tsx`; new `Auth.test.tsx`). Decision record: D21.
Verified: 9 tests failed before the change; after it the 43 tests in the three affected files passed
on the owner's machine. The full checks ran in CI on `f0e74fb`: 215 passed in 18 files, typecheck,
build and database jobs pass, lint 103 problems, unchanged.
Planted bugs: 4 of 10 run and caught. The other 6 stopped each time because the machine was short of
memory (reset and sign-up not checked, weak message, two on the sign-up hint, one on the reset hint).
Not verified: the forms in a browser, and Supabase's real wording for a weak password.

## Open items
All Phase 1 items are done in code. B7, B18, B13, B15, B17, B22 and B23 are done in code and wait for a live project.
CI runs on this branch through pull request 2.
