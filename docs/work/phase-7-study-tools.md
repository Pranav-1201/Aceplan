# Phase 7: study tools

Branch `phase-7/study-tools`, on top of `phase-6/reach`. Decisions D40 to D44.

## Plan
1. ST17: focus mode. Done: `src/lib/focus.ts`, `src/components/FocusMode.tsx`.
2. One migration for all tables of this phase: `20261227000000_study_tools.sql`, checked by
   `supabase/ci/92_study_tools_test.sql` and the isolation test.
3. ST19: a one-page portfolio, printed by the browser.
4. ST18: weekly review.
5. ST14: attendance.
6. ST15: past papers.
7. ST16: flashcards.
8. ST20: material viewer, tags, link to an exam.

## What went wrong on the way
- Focus mode opened again by itself with the next session, and its sound was missing in the first block. Found in
  a review, fixed with a test.
- The test setup broke the tests that run without a browser. Only a part of the suite had been run before the push.

## Verification
