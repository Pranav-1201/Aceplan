# Test checklist: proof, not claims

A change is not "done" until these have been run in the same session and the output read.
Numbers below were measured on 2026-09-29 (Node 24.19.0, npm 11.17.0); update them when they
legitimately change and say why in `docs/DECISIONS.md`.

| Check | Command | Expected today |
|---|---|---|
| Types | `npm run typecheck` | No diagnostics, exit 0. Compiles all 104+ files under `src/` (`tsc -p tsconfig.app.json --listFilesOnly` lists them; the root tsconfig alone compiles nothing) |
| Unit tests | `npm test` | `Test Files 53 passed (53)`, `Tests 454 passed (454)` (2026-12-24). Zero collected tests is a failure (`passWithNoTests: false`). On the owner's laptop use `npx vitest run --maxWorkers=1` |
| Build | `npm run build` | Exit 0, 3579 modules, 63 JS chunks (measured 2026-12-23). One chunk-size warning, for the notes editor: 485.27 kB and no warning in CI on 2026-09-29, 507.48 kB and a warning in CI on 2026-11-18; the Tiptap update in B14 falls between the two and is the likely cause. Main entry chunk 490.04 kB (147.64 kB gzip); the notes editor chunk (507.57 kB) and the charts chunk (362.44 kB) load only on the pages that use them. It was one 1,821.88 kB (524.30 kB gzip) file before route-level splitting. A warning for any other chunk or a much larger entry chunk is a regression |
| Types of the browser tests | `npx tsc -p e2e/tsconfig.json` | No output, exit 0. Run it after every change in `e2e/`: `npm run typecheck` does not cover that folder |
| Lint | `npm run lint` | Exit 0: 0 errors, 5 warnings (react-refresh, in files that export more than a component). Red until 2026-12-24 (D3). Strict typing is on, so `npm run typecheck` also finds missing null checks |
| Migrations | `bash supabase/ci/replay.sh` with `PGHOST PGUSER PGPASSWORD PGDATABASE` set to an EMPTY Postgres | 25 migrations apply (`ci/before/<migration>.sql`, when present, seeds old-shaped rows just before that migration); the storage test prints `private storage checks passed`; the session status test prints `session status checks passed`; the quota behaviour test prints `quota checks passed`; the checks print `public_tables` = 19; exit 0. (Measured 2026-12-23 with `replay.sh` itself, in a throwaway `postgres:15` Docker container.) |
| Isolation can fail | `bash supabase/ci/planted_bugs.sh` after the replay | `planted bugs caught: 19 of 19`. CI runs both on Postgres 15 (with `AUTO_GRANTS=1`) and 17 |
| First load | `node scripts/bundle-budget.mjs` after a build | About 477 kB of 500 kB (2026-12-24) |
| Browser tests | CI job `e2e` (not on the owner's laptop) | All pass, one skipped (the keyboard journey on a phone): 66 passed on 2026-12-24. Student journeys on a phone and a desktop, 17 pages at five widths, 9 opened tabs and dialogs, uploads and deletion through the API, and what the host sends (text, headers, 404) |
| Working tree | `git status --short` | Empty after a commit (no stray files) |

## How the checks were proven able to fail
- Tests: four planted bugs in `src/lib/badgeUtils.ts`, one per run (missing badge entry, no
  duplicate guard, no announcement, insert errors ignored). All four failed the suite.
- Migrations: a migration with a syntax error aborted the replay and named its file; a table
  created without row level security failed the check with
  `row level security is off for: <table>`; the four allow-everything policies on the old OTP
  table failed the "no allow-everything policy" check until they were dropped.
- Quota: three broken variants of the function (no limit clause, no sign-in check, wrong first
  count) each failed the behaviour test.
- Auth wrappers (9 planted bugs) and function helpers (10 planted bugs): every one failed a test.

- Page checks: with an empty list of known faults, all 13 pages failed on real faults (2026-12-23).
- Bundle budget: a budget of 10 kB failed the script.

## Before merging a change
1. Run the checks above and read the counts, not just the exit codes.
2. Read the whole diff (`git diff`), not a summary of it.
3. Confirm the change matches one logical task and update `docs/HANDOVER.md`.
4. If the schema changed: replay the migrations on an empty database and regenerate
   `src/integrations/supabase/types.ts`.

## Not covered by any automated check yet
Google sign-in, AI notes and quizzes, and the five AI edge functions themselves (only their shared
helpers and the order of their checks are tested). These are exercised only by hand once a Supabase project
exists. When it does, check by hand: a request to an AI function with only the public key gets
401; a signed-in request gets 503
while `AI_TOOLS` is not `on`, and works when it is; the 51st call in a day gets 429. For files (B7): upload a resume, a
certificate and a picture; the picture shows, and the other two open in a new tab. Put the resume's
path into `/storage/v1/object/public/study-materials/PATH` on the project address: it must be
refused. Open a resume link again after 5 minutes: it must have expired.
