# Phase 7: study tools

Branch `phase-7/study-tools`, on top of `phase-6/reach`. Decisions D40 to D45.

## Plan
1. ST17: focus mode. Done: `src/lib/focus.ts`, `src/components/FocusMode.tsx`.
2. One migration for all tables of this phase: `20261227000000_study_tools.sql`, checked by
   `supabase/ci/92_study_tools_test.sql` and the isolation test.
3. ST19: a one-page portfolio, printed by the browser. Done: `src/pages/Portfolio.tsx`. A long list of certificates
   can need a second page.
4. ST18: weekly review on the Statistics page. Done: `src/lib/weekReview.ts`, `src/components/WeekReview.tsx`.
5. ST14: attendance on the Today and Timetable pages, switched on in the profile. Done: `src/lib/attendance.ts`,
   `src/components/AttendanceCard.tsx`, `AttendancePicker.tsx`.
6. ST15: past papers on the subject page. Done: `src/lib/pastPapers.ts`, `src/components/PastPapers.tsx`.
7. ST16: flashcards on the subject page, the due ones also on Today. Done: `src/lib/flashcards.ts`,
   `src/components/Flashcards.tsx`, `CardReview.tsx`. Cards drafted by AI belong to Phase 8.
8. ST20: material viewer, tags, link to an exam. Done: `src/lib/materials.ts`, `src/components/MaterialViewer.tsx`.

## What went wrong on the way
- Focus mode opened again by itself with the next session, and its sound was missing in the first block. Found in
  a review, fixed with a test.
- The test setup broke the tests that run without a browser. Only a part of the suite had been run before the push.

- Moving a guest's work could have been blocked for good by a weekly plan without a subject that the account has too.
  Found while writing the browser tests, fixed with a test in `src/data/deviceStore.test.ts`.

## Known limits
- A class that is deleted and brought back with "Undo" no longer knows its attendance, so a day can be marked twice.

## Verification
CI run 51641303173 on `9aceba6`, 2026-12-24, all six jobs passed:
- `Test Files 53 passed (53)`, `Tests 454 passed (454)`.
- Browser tests: `100 passed (1.8m)`, `1 skipped`; one journey for each tool, on a desktop and a phone.
- `First load: 478.56 kB of 500 kB`.
- Pictures of the pages, from the run before it (`9533fb0`), were looked at by the model. Two flaws of layout were
  found and fixed: the pencil of a topic on its own line on a phone, and a gap above a portfolio without a name.
