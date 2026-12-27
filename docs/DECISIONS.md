# Decisions

Newest at the bottom. Format: decision, why, who and which model, date. Do not reopen one
without new evidence; add a new entry that supersedes it instead.

## D1: Product direction is a semester planner, AI is an opt-in extra
Why: the planning workflow (timetable, exams, study timer, materials, badges) is what the
schema and UI are built around, and it is the part general AI tools do not offer in one place.
AI notes and quizzes are easily matched by off-the-shelf tools.
Decided by: project owner, 2026-09-29. Recommended by: claude-sonnet-5-5.

## D2: Authentication uses Supabase built-in Auth: Google sign-in plus email and password
Why: the custom email one-time-code flow (`send-otp`, `verify-otp`) has correctness and
security problems, and the built-in service replaces it with less code. Email one-time codes
can be added later through the built-in service once a custom email sender (a domain) exists.
Cost note: Supabase's default email sender only reaches project team members and is capped at
2 messages an hour, so keep email confirmation off until a custom sender exists. Google
sign-in needs no email.
Consequence: the auth rewrite is Phase B, not Phase A.
Decided by: project owner, 2026-09-29. Recommended by: claude-sonnet-5-5.

## D3: PROPOSED, NOT APPLIED: `no-explicit-any` as a warning with a ceiling
Why proposed: 101 of the 104 original lint errors were this one rule (3 were fixed in code),
so the lint job cannot go green without either fixing 101 `any` usages or relaxing the rule.
The proposal was `warn` plus a `--max-warnings` ceiling so the count cannot grow.
Status: the project's config-protection hook refused the edit to `eslint.config.js` ("fix the
source code instead of weakening the config"). It was not worked around. Until the owner
chooses, the CI `lint` job is a separate job and stays red. Options: (a) owner temporarily
disables that hook so the change can land, or (b) the `any` usages are fixed in source (the
frontend quality phase).
Decided by: open, waiting for the owner. Raised by: claude-sonnet-5-5, 2026-09-29.

## D4: CI has two jobs, and the database replay is checked locally with a throwaway PGlite
Why: the machine has no Docker or Postgres. The `db` job replays every migration against a
stub of Supabase's `auth` and `storage` schemas on a Postgres service container in CI. Locally
the same SQL is run in PGlite installed in a scratch folder, never in the project's
dependencies.
Decided by: claude-sonnet-5-5, 2026-09-29.

## D5: Audit findings and plans stay outside the public repo
Why: the repo is public and the audit describes unfixed weaknesses. Only non-sensitive
architecture, flow, decisions and constraints are committed.
Decided by: claude-sonnet-5-5, confirmed by the owner's public-repo answer, 2026-09-29.

## D6: `.env.example` is not created by an AI session
Why: the owner's permission settings deny access to `.env*` files, and that is respected
rather than worked around. The variables are documented in `README.md` instead. If the owner
wants an `.env.example`, they can add it.
Decided by: claude-sonnet-5-5, 2026-09-29.

## D7: AI functions check the user themselves; gateway `verify_jwt` stays off
Why: the public anon key is itself a valid signed token, so the gateway check alone would still
let anonymous callers through, and it can block browser preflight requests. Each AI function
calls `requireUser` (`supabase/functions/_shared/auth.ts`), which asks the auth server to validate
the token and rejects anything that is not a signed-in user. To confirm with a live request once
a project exists (see TEST_CHECKLIST).
Decided by: claude-sonnet-5-5, 2026-09-29.

## D8: One new runtime dependency, `dompurify`
Why: AI-generated Markdown was rendered as raw HTML. `src/lib/safeHtml.ts` sanitizes it. This was
the audit's item F3, covered by the owner's instruction to continue the roadmap; it is the only
new runtime dependency added in Phase B.
Decided by: claude-sonnet-5-5, 2026-09-29.

## D9: Function limits and models are settings; the defaults are guesses to check
Replaced by D46 and D47.
Why: input caps (60,000 characters of material, 1,000 of instructions, 6,000,000 characters of
image) and the daily limit (50 calls) were chosen for safety, not measured. Models come from
`GROQ_TEXT_MODEL` and `GROQ_VISION_MODEL`; the vision default was not verified against Groq's
current list. Tune all of these from real use.
Decided by: claude-sonnet-5-5, 2026-09-29.

## D10: The notes uploader reads only plain-text files; PDF and Word are refused
Replaced by D49.
Why: the uploader accepted PDF, Word and PowerPoint files but read them with `File.text()`, which
produces garbage that was then sent to the AI as the student's material. It now accepts only
`.txt`, `.md`, `.markdown` and `.csv`, refuses anything that decodes as binary, and tells the user
to paste the text. Real PDF and Word support needs a text-extraction library (a new runtime
dependency, for example pdf.js for PDFs); that is a decision for the owner, because PDFs are the
common student format, and it is not done.
Decided by: claude-sonnet-5-5, 2026-09-29.

## D11: No hosting fallback file is added; the share image is removed until one exists
Why: single-page apps need unknown paths to serve `index.html`. As far as I know Cloudflare Pages
does this by default when there is no `404.html` (checked in Cloudflare's documentation on
2026-09-29), while Netlify needs `public/_redirects` with `/* /index.html 200` (general
knowledge, not checked). The file is not added because it is unnecessary on Cloudflare Pages, and
I believe it can trigger a redirect-loop warning there (not checked). Add it only if the host
turns out to be Netlify. The `og:image` and `twitter:image` tags pointed at a banner that was never added to
`public/`, so they were removed and the card type set to `summary`; the `@aceplan` Twitter handle
was left untouched because its owner could not be verified.
Update 2026-09-30: the owner chose to remove the `@aceplan` handle, and it was removed.
Decided by: claude-sonnet-5-5, 2026-09-29.

## D12: Owner decisions of 2026-09-30
- Lint (D3): fix the 101 `any` types in source rather than relax the rule. Done LAST, after a
  Supabase project exists and the app can be run, so the edits can be tried for real.
- GitHub: push the branch and open a pull request (not merged) so CI runs for the first time.
- Private storage: split it now. Avatars stay public; resumes and certificates become private and
  are opened by short-lived links. Cheapest while the new project has no files.
- PDF and Word: add reading of both for AI notes. This supersedes the "text-only" position in D10
  and approves two new runtime dependencies (a PDF reader and a Word reader), to be recorded here
  by name when chosen.
- The code's own documents stay in the repo; everything else goes to the project folder (rule in
  `CLAUDE.md`).
- Host: Cloudflare Pages (D11 stands; no routing file needed).
- Order of work: push first, then the storage split and PDF/Word, then the `any` fixes.
Decided by: project owner, 2026-09-30.

## D13: Owner decisions of 2026-11-13 (after the second audit)
- Backend: a fresh Supabase project. The owner's own account is seeded with real study material
  from the owner's machine; that material is for the owner's account only and never becomes
  public sample data, a screenshot or a file in this repo.
- Product: the exam-season planner (a generated day-by-day study plan from exams, timetable and
  timer data) is the spine. Every existing feature stays and more are added; D1 still holds (AI
  is an opt-in extra).
- Profile: resume, certificates and school scores stay. They become optional and private.
- Guest mode: wanted. The data layer is to be built so that device-only storage is an addition.
- Audience: built for any country (local dates, any term system, any grading scale), with Indian
  presets. Confirmed by the owner on 2026-11-13.
- Look: a completely new visual identity taken from the owner's colour playbook, defined as
  design tokens with a light and a dark theme. Palette chosen by the owner from mock-ups of
  three candidates: Forest Ink `#04100C`, Deep Teal `#163E44`, Citrus Yellow `#E4F455`, dark
  theme first. Measured contrast: citrus on ink 16.0, citrus on teal 9.6, Oat `#EEE6D6` on ink
  15.6, oat on teal 9.4. Citrus on oat is 1.0, so the light theme uses oat as the page colour
  and teal as the action colour, and citrus is never used on a light surface. Citrus is close
  to warning yellow, so warnings need an icon and words as well as colour.
- Budget: free plans only for now; no domain yet. Consequence: the first deploy uses Google
  sign-in, and email sign-up is switched on in production once a domain and sender exist.
- AI provider: stay on Groq's free plan, AI off by default. A ChatGPT subscription does not
  include API access (checked on OpenAI's help pages, 2026-11-13), so it cannot power the app.
  The provider is to become a setting so it can be changed without code changes.
- Deadline: none. Real use so far: none.
- Contact and operator name on public pages: the owner's own name and email address.
- Process: plans are revised and walked through with the owner before anything is committed or
  pushed.
Decided by: project owner, 2026-11-13. Recorded by claude-fable-5-2.

## D14: Production dependency advisories (roadmap B14, finding S8)
- Done: in-range updates only, by package name. `npm audit --omit=dev` went from 21 advisories
  (1 critical, 13 high, 7 moderate) to 3 (1 high, 2 moderate). The critical one (dompurify
  3.4.16, the sanitiser for AI output) is fixed (3.4.18). `@tiptap/core` and `@tiptap/pm` moved
  3.19 to 3.34 while the other Tiptap packages stay at 3.19; the editor is covered by build and
  typecheck only, so try it in the browser.
- Not used: `npm audit fix` unqualified. It also bumped rollup to 4.68.5, whose native binary
  Windows Application Control on the owner's machine refuses to load (`ERR_DLOPEN_FAILED`);
  4.24.0 loads. Rollup is dev-only and not in the production audit, so it stays at 4.24.0.
  `--omit=dev` on the fix command would have pruned 271 dev packages; never combine them.
- Deferred, each needs a major upgrade and an owner-visible change:
  - zod 3.x (high, memory exhaustion on oversized constrained collections): zod is used in four
    files, all for small form and sign-in fields, with no array, set or record constraints.
    Not reachable. Upgrade to 4 with the Phase 4 strict-mode work. (Done on 2026-12-27, see D51.)
  - react-router-dom 6.30 (moderate): the open-redirect advisory needs an attacker-controlled
    navigation target; `navigate()` targets are the hardcoded list in `AppHeader`, literals, or a
    fixed prefix plus a database id; no `<Link to={...}>` is dynamic and no redirect target is
    read from the URL. The SSR advisory does not apply: no server
    rendering. Upgrade to 7 with the Phase 3 shell work. (Done on 2026-12-27, see D53.)
- Gate: CI job `audit` runs `npm audit --omit=dev --audit-level=critical`. It exits 1 on the old
  lockfile and 0 on the new one (checked locally). Raise it to `high` once zod is upgraded.
- Dev-only advisories (vitest and others) are not triaged here; they never reach students.
Recorded by claude-sonnet-5-5, 2026-11-17.

## D15: The study timer keeps one database row per session (roadmap B15, finding C10)
- Chosen: the open session is a single `study_sessions` row with a `status` (running, paused,
  completed, abandoned) and `resumed_at`. Elapsed time is `duration` plus the time since
  `resumed_at`, computed in `src/lib/studyTimer.ts`. The row is created at Start and updated on
  Pause, Resume and Save. localStorage no longer holds timer state, and the 5-minute backup row is
  gone: nothing needs backing up when the row is the truth.
- Why not keep localStorage and fix the lost row id: two stores for one fact is how the bug
  happened. A reload, a second tab or a crash now all read the same row.
- Enforced in the database, not only in the screen: a partial unique index allows one running or
  paused row per user, and a check ties `resumed_at` to `status = 'running'`. A second tab that
  presses Start gets a unique violation and is shown the open session.
- Statistics and the streak check read only `completed` rows. A paused or running session earns
  no badge and shows in no chart until it is saved.
- Old data: rows whose note starts with "[IN PROGRESS]" become `abandoned`, not `paused`. The old
  bug could leave several per user and the one-open-row index would refuse them. They are kept
  and not counted, because each duplicates time another row already holds. This differs from the
  `paused` the owner approved in chat; the effect on totals is the same (not counted). Every
  other old row becomes `completed`. The 24-hour trigger now ignores abandoned rows and is
  switched off for the one backfill update, since duplicated rows could already exceed 24 hours.
- A session is filed under the local day on which it started; one that runs past midnight stays
  on that day. Timestamps are `timestamptz` (`created_at`, `resumed_at`); the day comes from the
  student's own calendar through `todayLocal()`. This finishes the storage half of B16.
- `src/integrations/supabase/types.ts` was edited by hand for `status` and `resumed_at` only,
  because there is no live project to regenerate from. Regenerate it in Phase 0 and expect no
  diff for these two columns.
- Not done: a way to discard a paused session without saving it; the timer keeps running while
  the tab is closed (the clock runs from `resumed_at`, as the old one did from its start time).
Recorded by claude-sonnet-5-5, 2026-11-18.

## D16: Password reset has its own page, and the page trusts the session, not the event (roadmap B13, finding C9)
- Chosen: the reset email links to a public `/reset-password` page (`src/pages/ResetPassword.tsx`).
  It asks the Supabase client for the session: one means the link was good and the new-password
  form shows; none means the link was invalid, expired or used, and the page offers a new
  request. `updatePassword` in `src/lib/auth.ts` sets the password, then signs out every other
  session (`signOut` with scope `others`), in that order.
- Why `getSession` and not the `PASSWORD_RECOVERY` event: the client processes the link while it
  starts, and the event can fire before the page subscribes, which would leave the student on a
  dead page. `getSession` waits for that processing to finish. Cost: a signed-in student who types
  the address by hand also sees the form; it only changes their own password.
- If the password changed but signing out the others failed, the result is still a success with a
  warning. Telling the student the change failed would be false.
- The minimum length stays at 6 here; the stronger policy is roadmap B18.
- Needs an owner step: `/reset-password` for each origin must be in the Supabase redirect list
  (added to `docs/SUPABASE_SETUP.md`). Not reproduced on a live project: none exists yet.
Recorded by claude-sonnet-5-5, 2026-11-18.

## D17: Sign-up and reset answers no longer say who has an account (roadmap B17, finding S9)
- Chosen: `friendlyAuthError` is an allow-list. Four kinds of message get their own wording (invalid
  login, email not confirmed, rate limit or too many requests, same-as-old password); anything
  else becomes "Something went wrong. Please try again." and the original goes to the console.
  Before, unknown provider text went straight to the screen.
- Sign-up: an "already registered" reply is returned as the same success a new account gets when
  it must confirm its email. The page shows one shared notice (`SIGN_UP_NOTICE`) that sends an
  existing user to sign in or Forgot password. Reset uses `RESET_SENT_NOTICE`, worded "if an
  account exists". Supabase itself already answers a reset for an unknown address with success.
- Known limit, not fixed: with email confirmation OFF (the plan in `SUPABASE_SETUP.md`) a
  genuinely new sign-up is signed in at once, and an existing address is not. A person watching
  that can still tell them apart. Only turning confirmation ON, which needs a custom email sender
  (Phase 5), closes it. This change removes the explicit leak, not that difference.
- A side effect the owner may notice: a real configuration error such as "provider is not enabled"
  now shows the generic message; read the browser console for the original.
- "Email not confirmed" stays explicit: Supabase only returns it after the right password, so it
  reveals nothing about other people.
- `Auth.tsx` now takes its two notices from `auth.ts`. The page itself has no test; the wording is
  tested where it is defined.
Recorded by claude-sonnet-5-5, 2026-11-18.

## D18: Generated notes may only reuse images that are already in the student's material (roadmap B22, finding C14)
- Chosen: the notes prompt no longer asks for images. `IMAGE_RULES` in
  `supabase/functions/_shared/notesPrompt.ts` says: add none of your own, never write an image
  URL from memory, reuse an image only if the source material already contains it as markdown
  (exact URL and alt text), and otherwise include no images. The old text asked for 3 to 5
  Wikimedia links and told the model to "test" them, which it cannot do.
- Why a separate file: the function cannot run here (no Deno, no project), so the rule text lives
  in a plain module that vitest can test. A second test reads `generate-ai-notes/index.ts` and
  fails if it stops using the module or brings the old wording back.
- This applies to every detail level; "Brief" already forbade images, so it now behaves as before.
- Not done: nothing checks the model's output. A model can still disobey, and the notes page will
  render any image URL in the Markdown. Filtering the rendered notes down to the URLs present in
  the student's own material would close that; it is a client change for a later item.
- Not verified: how Groq's model actually responds. Try one generation with a material that has an
  image and one without, once the functions run.
Recorded by claude-sonnet-5-5, 2026-11-18.

## D19: Pinned function imports, built-in serve, and the real image type for timetables (roadmap B23, findings S14 and C15)
- Imports: the only remote import left is `https://esm.sh/@supabase/supabase-js@2.78.0`, the
  version in `package-lock.json` (it resolves; checked with an HTTP request). The five functions no
  longer import `serve` from `deno.land/std@0.168.0`; they call `Deno.serve` with the same handler.
  A web search of Supabase's documentation says `Deno.serve` is supported on Edge Functions. Not
  run: there is no Deno here, so the first live deploy is the real test.
- Why `Deno.serve` and not a newer pinned std: it removes the dependency, so there is nothing
  left to go out of date. Cost: it is the one change here that cannot be tried on this machine.
- Guard: `supabase/functions/functions.wiring.test.ts` reads the function sources and fails on a
  std import, a missing `Deno.serve`, any remote import without an exact version, or a supabase-js
  version that differs from the installed one.
- Timetable image type: the dialog now sends `imageType: file.type`; `parseImageType` in
  `_shared/http.ts` accepts only image/jpeg, image/png and image/webp (SVG is out because it can
  carry script) and the function builds the data URL from it. Anything else gets a 400. The file
  picker offers only those three types.
- Not verified: that Groq's vision model accepts PNG and WebP; the list was chosen as the common
  web formats, not from Groq's documentation. If one is refused, remove it from the list.
- Known rough edge: `supabase.functions.invoke` turns a 400 into a generic "non-2xx" error, so the
  friendly "Please upload a JPEG, PNG or WebP image." text is not shown. The narrowed file picker
  makes this rare; passing the response body through is a small later improvement.
Recorded by claude-sonnet-5-5, 2026-11-18.

## D20: Personal files are private; only profile pictures are public (roadmap B7, carries out D12)
- `study-materials` is now a private bucket and holds study materials, resumes and certificates.
  Profile pictures move to a new bucket, `avatars`, which anyone can read by URL. It accepts
  only a JPEG up to 2 MB, and each student can write one file there, `avatar.jpg` in their own folder. Migration `20261223000000_private_file_storage.sql`.
- Why one private bucket and not three: the own-folder policies already on `study-materials` cover
  resumes and certificates where they are, so no file path changes and there are fewer rules to keep right.
- `profiles.resume_url` and `certificates.file_url` now hold a path inside the private bucket, not a
  URL, as `study_materials.url` always has. The names stay because renaming them would touch
  `types.ts` and every reader for no gain; a column comment in the database says what they hold.
- Links are made at the click by `openPrivateFile` (`src/lib/privateFiles.ts`) and last 5 minutes for
  documents, 1 hour for study materials (a video keeps requesting its link while it plays). Anyone
  holding a link can use it until it expires; that is how signed links work.
- The helper opens the empty tab before it asks for the link, because browsers block a tab opened
  after a wait. A blocked tab and a failed link both show a message; the material card used to fail silently.
- Old public URLs in the two columns are converted to paths. An old picture cannot be moved between
  buckets by SQL, so its URL is cleared and the student uploads it again. Real use so far: none.
- Guard: the database checks fail if any bucket other than `avatars` is public.
- Follow-ups: B20, B21.
Recorded by claude-opus-5-6, 2026-12-23.

## D21: New passwords need 10 characters; signing in accepts any existing one (roadmap B18, finding S10)
- Sign-up and password reset require at least 10 characters, up from 6. No required symbols or
  digits: length does more, and such rules push people to predictable endings.
- Why 10: Supabase's guidance (read 2026-12-23) is that fewer than 8 is not recommended. Its check
  against leaked passwords needs the Pro plan, and the budget is free plans only (D13), so the
  length is set a little higher to make up for it. Turn that check on if the project is ever upgraded.
- Signing in checks only that a password was typed. It used to share the sign-up rule, so raising
  that would have locked out anyone with an older, shorter password.
- The number lives once in `src/lib/auth.ts` and both forms show it before the student types. This
  check runs in the browser; the same number must be set in the Supabase project, which is what
  enforces it (`docs/SUPABASE_SETUP.md`, section 3).
- Supabase's own "weak password" replies now get a clear message instead of the generic one. Their
  wording is assumed, not seen on a live project.
Recorded by claude-opus-5-6, 2026-12-23.

## D22: Table access is written down, not left to Supabase's defaults
- Every table in `public` now has explicit grants. Supabase is moving to granting nothing on new
  tables (its guide "Securing your API", read 2026-12-23), so on a new project the app could have
  been refused everywhere. On older projects the automatic grants also covered visitors.
- Signed-in students get only the actions the policies allow; visitors get none; `ai_usage` stays
  reachable only through `consume_ai_quota()`. A new table needs a grant in its own migration.
- CI proves it on both kinds of project: Postgres 15 with the old automatic grants, and Postgres 17
  without them. `supabase/ci/94_isolation_test.sql` takes its table list from the database, and
  `planted_bugs.sh` proves on every run that the test can fail.
- Edge functions use the new publishable key and fall back to the old `anon` key, which Supabase
  supports only until the end of 2026 (its guide on migrating API keys, read 2026-12-23).
- `cleanup_expired_verification_codes()` was dropped: its table was removed long ago.
Recorded by claude-opus-5-6, 2026-12-23.

## D23: Browser tests run against a real, temporary Supabase in CI
- The `e2e` job starts Supabase with its own command-line tool, so sign-up, the reset email, the
  policies and the storage of rows are the real thing. A faked backend would have hidden the missing
  table access found in D22. It runs on GitHub only: the owner's laptop is short of memory.
- Not covered: Google sign-in, file uploads and the AI functions.
- Faults that existed on the first run were kept on lists that could only shrink. Phase 3 fixed them
  all and removed the lists, so any fault fails now (D25).
- No retries: a test that passes only sometimes must be seen.
- First-load budget 500 kB (it was 490 kB). Weekly grouped updates skip major versions and Rollup.
- New developer-only packages, approved by the owner on 2026-12-23: `@playwright/test`,
  `@axe-core/playwright`.
Recorded by claude-opus-5-6, 2026-12-23.

## D24: One look, one token file
- The owner chose these on 2026-12-24 from the second round of mock-ups: Barlow Semi Condensed for
  headings and numbers with Barlow for everything else; both themes, with dark as the main one; and
  the exam calendar chart as AcePlan's signature picture. The palette was chosen on 2026-11-13.
- Every colour lives in `src/index.css`. Components use token names only. Citrus marks the main action
  and "today", and sits only on ink or teal. A warning or an error always has words, never colour alone.
- Eight fixed subject colours, checked for colour-blind readers and for 3 to 1 contrast in both themes.
  The saved hex value picks the nearest one, so older subjects keep their data unchanged
  (`src/lib/subjectColors.ts`).
- Fonts are served by the app itself, Latin letters only; other scripts use the device's font. Their
  licence is in `src/assets/fonts/OFL.txt`.
- No gradients, sparkles, pulsing, growing on hover, or emoji as icons. One corner radius.
- `src/test/contrast.test.ts` no longer has a list of exceptions.
Recorded by claude-opus-5-6, 2026-12-24.

## D25: The interface around the look
- One frame for all signed-in pages (`src/components/AppShell.tsx`): a sidebar on wide screens, five
  tabs at the bottom on phones. Pages no longer draw their own header, width or loading state.
- The app starts in the dark theme and ignores the device's setting, because dark is the main theme
  (D24). The student's own choice is kept in the browser.
- The exam calendar shows time already studied, today and the exams. It has no planned bars until the
  study planner exists (roadmap Phase 4), because it must only show what is real.
- The timetable and the statistics page were rebuilt now, not in Phase 4 (F17, F18): both needed the
  new look anyway. There is no weekly goal on the statistics page, as the database has no place for one.
- Deleting an exam, a class, a certificate or a note asks first and can be undone for eight seconds.
  Undo puts the same rows back. Deleting a subject only asks: it removes everything that belongs to
  the subject, which cannot be put back reliably from the browser.
- `src/test/controlNames.test.ts` reads the source and fails for a button or field without a name and
  for a clickable box that is not a button or link. The browser tests check the pages themselves.
- 23 kit files and 17 packages that nothing used are gone. The editor and the charts load when opened.
Recorded by claude-opus-5-6, 2026-12-24.

## D26: Phase 4, the study planner and what it stands on
- The owner asked on 2026-12-24 to go on through the roadmap without waiting at phase boundaries. The
  roadmap asks whether any of topics (ST11), assignments (ST12) or the grade calculator (ST13) is
  unwanted; there was no answer yet, so they are built as planned.
- The plan is worked out from exams, topics, assignments, free time and finished study each time it is
  shown (`src/lib/planner.ts`). It is never stored, so a missed day changes it by itself.
- Terms are a table of their own, named by the student, and hold the grade of the term. The old text
  column `subjects.semester` and the table `semester_gpas` were copied and are kept, unused, until the
  live project has been checked.
- Grades are stored in the student's own scale, up to 100. The old column could not hold 10.00.
- Badges are awarded by the database (B25); students can only read them. A long session now earns the
  lower steps too.
- `src/integrations/supabase/types.ts` is generated by CI from the migrations, and CI fails when the
  committed file differs.
- Not possible yet: the owner judging a plan made from their own semester. That needs the live project.
Recorded by claude-opus-5-6, 2026-12-24.

## D27: How the planner decides
- Work is planned in blocks of 30 minutes. A day gets no more than it needs: the largest share, over all
  deadlines, of the work before a deadline divided by the free time before it. Earliest deadline first,
  then the weakest topic.
- Study before today lowers what is left. Study today shows as progress and does not change today's plan.
- A topic keeps a quarter of its time for revision until the student marks it solid. A shaky topic
  counts half. A subject without topics is planned as 10 hours, and the screen says so.
- What does not fit is listed with the minutes that are too much. The planner never fills more hours
  than the student gave.
- The exam calendar now has planned bars, drawn as outlines, because they are real now (see D25).
- These numbers are a first guess. The owner judges them on a real semester.
Recorded by claude-opus-5-6, 2026-12-24.

## D28: One data layer
- Screens read with `useRows` and write with `useChange` or `useDelete` (`src/data/hooks.ts`). Only
  `src/data/store.ts` talks to the tables. A second store in memory runs the screen tests and is the
  base for guest mode.
- Whole tables of one student are loaded and joined in the app. They are small, and plain functions are
  easy to test. If a student ever reaches many thousands of sessions, this is the place to change.
- Saved rows go straight into the lists on screen. After a deletion or a failure everything is read again.
- The per-page session checks are gone: `ProtectedRoute` finds the account and passes it on.
- One form helper (`src/hooks/useForm.ts`) with a schema for each form; mistakes show at the field.
- Editing a class no longer changes the room or teacher of the subject's other classes. Editing a
  subject no longer renames its exams. The "Add score" on a subject card is gone: it made a second exam.
Recorded by claude-opus-5-6, 2026-12-24.

## D29: Grades, qualifications and what is private
- An overall grade is weighted by credits only when every graded term has them; otherwise all terms
  count the same, and the screen says which.
- Letters use the common table of the United States, and 80% counts as 8.0 of 10. Schools differ, so
  the screen says that too. Changing the scale does not convert grades already entered.
- Earlier qualifications are a list with the result as text, because no number fits every school
  system. One button adds Class 10 and Class 12. The old profile columns are copied and kept, unused.
- Every profile field is optional. The picture is the one public file, and the page says so.
- A replaced resume or certificate file is deleted. The file of a deleted certificate is kept, so that
  Undo can bring everything back.
Recorded by claude-opus-5-6, 2026-12-24.

## D30: Deleting and exporting an account
- The function `delete-account` does it, because only the secret key can delete an account. It takes the
  account from the verified token and reads nothing from the request. `verify_jwt` is off, as for the other
  functions and for the same reason: the function checks the student itself.
- Order: files, then the account; the rows follow by their link to it. If a file cannot be deleted, the
  account stays and the student can try again. Files are found by looking into the student's folder,
  because the file of a deleted certificate is kept without a row (D29).
- Files are deleted as the student, not with the secret key, so the storage policies still apply.
- The migration links eight older tables to the account and first removes rows whose account is gone.
- The student types "delete" to confirm. Asking for the password was rejected: people who sign in with
  Google have none.
- The export is one JSON file made in the browser. Uploaded files are only named in it, because packing
  them would need another library.
Recorded by claude-opus-5-6, 2026-12-24.

## D31: Limits on uploaded files
- 20 MB for a file and 100 MB for a student. The free plan had 1 GB for everyone when checked on
  2026-09-29, so about ten students can fill their space. Both numbers are one line each in the migration
  and in `src/lib/uploads.ts`; a test compares them.
- The bucket enforces type and size, the upload policy enforces the space. The app checks too, so that the
  student hears about it before a long upload, and looks at how the file begins: a renamed file is refused.
- The space is counted twice. The upload policy refuses early but does not know the size of the new file.
  A trigger counts again when the finished upload is written, one upload of a student at a time, so
  uploads that run side by side cannot go over the limit together.
- Private files can no longer be written over. The app never did, and it would get around the limit.
Recorded by claude-opus-5-6, 2026-12-24.

## D32: Public pages are written into the HTML at build time (replaces D11)
- `npm run build` renders the landing, about, contact, privacy and terms pages into HTML files
  (`scripts/prerender.mjs`), so search engines and link previews get the text. A framework with a server
  was rejected: five pages of text do not need one.
- New evidence against D11: without a `404.html`, Cloudflare Pages answers 200 with the start page for every
  address that does not exist. Now `404.html` exists, and `_redirects` names every address of the app. A
  test compares that list with the routes in `src/App.tsx`.
- The browser draws the page again instead of taking over the HTML, because dates and theme differ from the
  build. The ready text stays on screen until then (`src/components/FirstPaint.tsx`), so nothing flickers.
- The security headers are made at the same time, because they name the Supabase address. Pictures from
  other sites are blocked, also inside notes.
- The privacy page takes its list from `src/lib/storedData.ts`. Its type covers every table and column, so a
  new column does not compile until it is described.
Recorded by claude-opus-5-6, 2026-12-24.

## D33: What is off until somebody turns it on
- Email sign-up and the AI tools are off unless the build has `VITE_EMAIL_SIGN_UP=on` and
  `VITE_AI_TOOLS=on`. Off is the default, so a forgotten setting cannot open something unready.
- Hiding a button protects nothing, so the server has its own switches: the function secret `AI_TOOLS`,
  and the Email provider in the Supabase dashboard.
- With the AI tools off, existing notes and quizzes stay readable at their addresses.
Recorded by claude-opus-5-6, 2026-12-24.

## D34: Crash reports in our own database, alerts from GitHub
- The browser sends the message and the page of a crash to a table that the API does not serve. No account,
  name or email address goes with it, and ids and addresses are taken out of the message. A monitoring
  service was rejected for now: another company would handle student data, and it adds to the first load.
- Anyone can call the function, so it keeps at most 50 reports an hour and 30 days of them. The hourly check
  counts two hours, so whoever fills the quota with noise sets off the alarm and cannot silence it.
- `.github/workflows/watch.yml` asks every hour whether the site and the database answer and whether there
  were reports. A failed run makes GitHub send an email. A crash can therefore take an hour to be noticed.
Recorded by claude-opus-5-6, 2026-12-24.

## D35: Using the app without an account
- A guest's data is one text in the browser's storage, behind the same `Store` interface as the database, so
  no screen has a second version. Anonymous Supabase accounts were rejected: every curious visitor would
  leave a row on the server, and the data would be lost with the browser anyway.
- Each action reads, changes and writes the text in one go, so two open tabs cannot undo each other.
- Files, badges and the AI tools need an account. The browser's storage is too small for files, and badges are
  awarded by the database.
- After signing in the student is asked whether to move the work. It is not moved by itself, because on a
  shared computer it can be somebody else's.
- Once somebody has signed in, a guest's work left in the browser waits until it is asked for ("without an
  account" on the sign-in page). Otherwise a student whose session ends would take it for their own planner.
- The guest store refuses what the database refuses: double names and pairs, a second open timer, more than 24
  hours in a day. Data that breaks a rule could never be moved.
- When account and guest have time on the same day, the moved sessions are cut to the 24 hours of that day.
- A move deletes the copy on the device only after everything has arrived. Rows keep their ids, so a move that
  failed can be repeated without doubles. Settings of an account that is already in use stay as they are.
Recorded by claude-opus-5-6, 2026-12-24.

## D36: Calendar files
- Written and read by our own code (`src/lib/calendarFile.ts`), without a library: the app needs a small part
  of the format, and a new dependency needs the owner's approval.
- Class times are written with the student's time zone and its rules in the file. Times without a zone would be
  shorter, but reports differ on what calendar apps make of them.
- When reading, a time with a zone is taken as written: nine o'clock at the university is nine o'clock in the
  timetable. Only times in UTC are converted.
- The app does not know when a term ends, so it asks for the last day of classes when saving a file.
- Nothing is added before the student has seen the list. Exams and assignments are recognised by words in the
  title; other appointments are listed but not chosen.
- The private feed, which a calendar app reads by itself, is not built. It needs an address that answers without
  a sign-in, and that is the owner's decision.
Recorded by claude-opus-5-6, 2026-12-24.

## D37: Without a connection
- Everything can be read as it was loaded last, and the study timer works. All other changes need a connection
  and say so. Editing everything offline would need rules for every kind of conflict; a timer needs few.
- Timer changes wait in the browser, one entry for each session, and are sent when the connection is back. A
  session gets its id before the first try, so one whose answer was lost is not counted twice. If another device
  has started a timer meanwhile, that one goes on and this one ends with its time.
- Materials, notes and quizzes are not copied: long texts would fill the browser's storage.
- Signing out deletes the copies. Study time that could not be sent stays, because it exists nowhere else.
- The service worker is written by `scripts/prerender.mjs`, without a library. Pages come from the network first,
  so a release shows at once. It is registered only inside the app, not on the public pages.
Recorded by claude-opus-5-6, 2026-12-24.

## D38: Dates and numbers
- `src/lib/format.ts` is the only file that turns them into text; a test looks for others.
- The order follows the region of the browser ("5 Mar" in India, "Mar 5" in the United States), the words stay
  English like the rest of the app. The clock and the first day of the week are the student's own settings.
- The app's words are not collected in one place for translation yet. That is worth doing when a second language
  is decided.
Recorded by claude-opus-5-6, 2026-12-24.

## D39: Reminders
- They are part of the calendar file: the student's own calendar app does the reminding, also when AcePlan is
  closed. Each app decides whether it takes reminders from a file.
- Reminders sent by AcePlan are not built. Email needs a domain and a sending service, and notifications to a
  closed app need a server that sends them on time. Both need the live project and a decision of the owner.
Recorded by claude-opus-5-6, 2026-12-24.

## D40: Focus mode
- A block that is noticed late (a sleeping computer, a tab in the background) ends at the moment it was full. The
  time after it is not study time.
- Lengths and sound are kept on the device, not in the account.

## D41: The weekly review stores what the student accepted
- `week_plans` holds the minutes for each subject of a week. It cannot be worked out afterwards: finished
  assignments and topics marked solid are no longer in the calculated plan.
- The daily plan stays calculated (D27). A week without an accepted plan shows only what was done.

## D42: Attendance
- It is off until the student chooses a minimum. Cancelled classes do not count.
- The warning comes when no class can be missed any more, so before the minimum is crossed.

## D43: A topic missed in a past paper
- It goes down one step: solid to shaky, shaky to not started. This happens once, when the topic is added to the
  paper, in the app and not in the database: otherwise moving a guest's data would lower it again.
- A shaky topic that already had a lot of study can keep the same time in the plan, because every topic keeps a
  quarter for revision (D27).

## D44: Flashcards use SM-2
- Reason: published, three numbers for each card, no weights to train and no dependency. FSRS predicts better, but
  needs a set of trained weights.
- Rules as published by SuperMemo: 1 day, 6 days, then the interval times the ease, rounded up. A failed card
  starts again without changing its ease. The ease never goes below 1.3.
Recorded by claude-opus-5-6, 2026-12-24.

## D45: Files inside the app
- PDFs are shown by the browser's own viewer in a frame, so there is no library for it. The page policy allows frames
  only from `blob:`, which are files the app itself has loaded. Checked in Edge on 2026-12-24.
- The type of a shown file is set by us from its ending. The type from the server is ignored, so that an uploaded
  file can never run as a page of this site.
- Browsers without such a viewer, most phones, get a button that opens the file in a new tab. Word, PowerPoint, video
  and sound open that way everywhere.
Recorded by claude-opus-5-6, 2026-12-24.

## D46: The AI provider is a setting, and no model is named in the code (roadmap B26)
- Address, key and models are function secrets (`docs/DEPLOYMENT.md`). Before, the code named two models as defaults, and
  Groq shut both down (2026-07-17 and 2026-08-16) without anything here noticing. So there are no defaults now.
- Replaces `GROQ_API_KEY`, `GROQ_TEXT_MODEL`, `GROQ_VISION_MODEL` and `AI_DAILY_LIMIT` (D9). The new Supabase project does not exist yet, so nothing has to be renamed there.
- The functions take zod from the same address as supabase-js, pinned to the installed version; a test compares them.
- `draft-flashcards` has `verify_jwt = false` like the other AI functions, for the same reason: the function checks the
  student itself, and the gateway would accept the public key.

## D47: Limits of the AI (roadmap B19)
- 5 calls a day for a student, 20 for everybody, 12,000 characters for each call. Reason: the provider's limits
  are for the whole project, and tokens run out before calls do. The arithmetic is in `docs/DEPLOYMENT.md`.
- The roadmap had said about 15 calls a student; two students could then have used up the day. The owner can change
  both numbers in the database.
- The limits are rows that only the owner reaches, not an argument of the function, because a student can call the
  database function directly.
- A call that the provider refuses still counts. Giving it back would let a failing provider be called without end.

## D48: What the AI answers is checked, and what it is told keeps to the material (roadmap B9)
- Quiz, grading, timetable and cards have a schema. A reply that does not fit is refused as a whole, never repaired.
- What a student writes is always in the message of the user, never in the instructions.
- Notes have a longest length instead of a shortest one. The demand for a minimum made the model invent.
- The key of a quiz stays in the browser (roadmap B8, looked at again): it can only help students to cheat themselves, and
  scores are not shared. Unchanged until they are.
- The log has one line for each call with function, outcome, status and time, and nothing a student wrote (roadmap B12).

## D49: Reading files for the AI (roadmap F7, carries out D12)
- PDF: `pdfjs-dist`. Word: `mammoth`. Both run in the browser, load at the first such file, and stay out of the copy kept
  for the time without a connection. The file never goes to the AI, only its text.
- A scan holds no text and is refused with that reason. Reading pictures of text would need another library.
- A text over the limit is not shortened silently: the student chooses pages, and can see what will be sent.
- PDFs in Chinese, Japanese or Korean that rely on built-in character tables can lose text; the tables are not included.
Recorded by claude-opus-5-6, 2026-12-25.

## D50: Materials are listed by title, and Word files keep their title when saved
- By title instead of newest first, with numbers by their size. Files added in one go have the same time, so newest first
  showed a numbered set in a random order. The same order is used where the AI tools let a student choose materials.
- Word and PowerPoint files are saved under the title of the material. PDF, pictures, text, video and sound still open in
  a tab, because naming a file makes the browser save it.
- The name the file had on the student's computer is not stored. That would need a new column, and the title of a file
  added with others already ends with it.
Recorded by claude-opus-5-6, 2026-12-27.

## D51: zod 4, in the app and in the functions
- The app and the functions use the same version, 4.6.7. It ends the zod advisory of D14, whose description of where zod
  is used was out of date: since Phase 8 the functions check lists with it.
- The forms keep their messages. Only the wording for values of a wrong type changed, and no form can produce those.
- The CI job `audit` stays at `critical` until react-router is upgraded too.
Recorded by claude-opus-5-6, 2026-12-27.

## D52: The 40 small updates of December 2026
- The grouped update of Dependabot, taken as it is, with supabase-js 2.121.0 in the functions too. It ends the dompurify
  advisory. Rollup stays at 4.24.0 (D14).
- supabase-js keeps its types in another file now, so `tsconfig.functions.json` points there.
- supabase-js grew: the JavaScript every visitor waits for went from 479 to 558 kB, over the budget of 500. Nothing on
  the public pages needs the library, so it now loads beside the page instead of before it: 323 kB. The budget is 400 kB
  now, which keeps the library from coming back unnoticed.
- It still loads on every page, because the link in a confirmation email opens the home page and only the library can
  read the session in its address.
Recorded by claude-opus-5-6, 2026-12-27.

## D53: react-router 7
- Version 7.18.8 ends the last advisory of D14. The app keeps its routes as they are, without the framework features.
- Version 7 changes pages as a React transition: between the public pages and the sign-in, the old page stays until the
  new one is loaded. Pages behind the sign-in show their outline as before, because AppShell gives each its own boundary.
- The CI job `audit` now fails from `high` on, as D51 announced.
Recorded by claude-opus-5-6, 2026-12-27.

## D54: Sign in with GitHub and Discord
- Google stays on. `VITE_SIGN_IN_WITH` adds the others to a build, as in D33: a button must not appear before the service
  is set up in Supabase, because it would lead to an error page.
- When a service refuses, for example because the address there is not confirmed, the sign-in page now says so. Before, the
  student only landed there again without a word.
- The privacy page names all of them, whether or not a build offers them.
- Facebook is a choice too. Meta decides whether an app may ask strangers for their email address, and AcePlan needs one,
  so leave it out of the setting until that is granted.
- Email and phone come later; the owner wants both. Email is built and waits for a sender for its messages and for
  "Confirm email" in Supabase. Phone needs a paid text message service, a limit against strangers who ask for codes, and a
  database change, because `profiles.email` must not be empty today.
Recorded by claude-opus-5-6, 2026-12-27.

## D55: What the AI needed before students use it
- Limits: 3 calls a day for each student, 25 for everybody. The largest calls measured took 7,000 tokens and can reach
  8,000; Groq's free plan gives 200,000 a day. 3, because a quiz with written answers takes two, one to make and one to
  grade. That serves 8 students a day who use all of theirs.
- The plan also gives 8,000 tokens a minute for everybody, about one large call. So a function waits up to 45 seconds when
  the provider says when it has room again, and tries once more without counting another call. Giving a call back
  afterwards would need a database function that students could use to pass their limit.
- The functions shuffle the options of a quiz. The model put 14 of 19 right answers under "B" and none under "D". A
  question whose words name an option by its letter keeps its order.
- The note editor knows tables, with four small nodes of our own on top of prosemirror-tables, which Tiptap already
  brings. `@tiptap/extension-table` would do the same with one more dependency.
- One converter turns notes into Markdown, for the AI and for the download, because Turndown alone loses tables.
- The browser makes a large timetable photo smaller before it is sent. The function refuses more than about 4.5 MB.
Recorded by claude-opus-5-6, 2026-12-28.
