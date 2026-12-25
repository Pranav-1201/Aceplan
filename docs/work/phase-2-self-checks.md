# Phase 2: checks that run themselves

- Type: feature
- Status: in progress (built; see Open items)
- Owner and model: Pranav Upadhyay / claude-opus-5-6
- Started: 2026-12-23

## Found or scoped
Roadmap items Q6, Q7, Q8, Q9, F27 and lint in touched files. Decisions: D22, D23. Pull request 3.

## What was built
1. Table access written down for a new Supabase project, and the new publishable key in the edge
   functions (D22).
2. Isolation test for every table, with 14 planted bugs that run in CI every time (Q8).
3. Six student journeys on a phone and a desktop (Q6); 13 pages at five widths, with axe (Q7).
4. Contrast of every colour pair in both themes (F27); bundle budget and update schedule (Q9).
5. Lint errors 90 to 28: every file changed in Phases 1 and 2 is free of errors.

## Tried
- The first isolation run caught 13 of 14 planted bugs; the test reported a missing insert policy as
  a duplicate key. Fixed, then 14 of 14.
- The first browser run failed on all 13 pages, as it should with an empty list. Signing out on a
  phone also failed: the header is wider than the screen, so the button is off to the side and the
  test browser's tap landed on its neighbour. The test presses it with the keyboard until Phase 3.

## Verification
CI run on `7eacc22`: `e2e` 26 passed in 36.6 s; `checks` 228 passed in 19 files, first load 489.80 kB
of 500; `db` passes on Postgres 15 and 17, 14 of 14 planted bugs caught on each; `audit` passes;
`lint` 28 errors, 13 warnings.

## Open items
- Phase 3 must empty both lists of known faults and turn the phone sign-out back into a click.
- The update schedule starts only when `.github/dependabot.yml` reaches `main`.
- 28 lint errors remain in files not touched yet.
- The new key in the edge functions is unit tested only; no function has run live.
