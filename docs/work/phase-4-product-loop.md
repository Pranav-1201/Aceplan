# Phase 4: the study planner and everything under it

- Type: feature
- Status: in progress (built; see Open items)
- Owner and model: Pranav Upadhyay / claude-opus-5-6
- Started: 2026-12-24

## Found or scoped
Roadmap items F28, F6, ST6, ST11, ST12, ST4, ST3, ST13, B25, F4, F5, F20, F23, ST10. Decisions: D26 to D29.

## What was built
1. Schema: terms, topics, exam topics, assignments, qualifications, settings on the profile, badges awarded
   by the database. Table types generated from the migrations and compared in CI.
2. `src/lib/planner.ts` and `src/lib/grades.ts`: plain functions, with hand-worked tests.
3. `src/data`: one way to the tables, with a twin in memory for tests.
4. Every signed-in page moved onto it. One dialog for each thing instead of an add and an edit version.
   The 1,237-line Exams page is now a page of about 100 lines and its parts.
5. Today with the plan, first-visit setup, topics, assignments, the grade calculator, settings,
   qualifications, certificate expiry, planned bars on the exam calendar.
6. No `any` left, strict typing on, lint exits 0.

## Tried
- Two of my own hand-worked planner examples were wrong; the tests were corrected, not the planner.
- Matching a photo's subject names by "contains" put "Chemistry" into a subject called "C". Names under
  three letters now have to be equal.
- The database tests failed three times on ids shared between test files. Each file now has its own.

## Verification
Acceptance from the roadmap:
- First visit to a plan: three steps, covered by `src/pages/plan.test.tsx` and a browser journey. The
  time a person needs has not been measured.
- The plan changes when a day is missed: `src/pages/plan.test.tsx` and `src/lib/planner.test.ts`.
- Statistics agree with finished sessions to the minute: `src/pages/plan.test.tsx`.
- Grades match hand-worked examples in the scales: `src/lib/grades.test.ts`.
- Strict on, lint green: see `docs/TEST_CHECKLIST.md`.
- The owner judges a plan of their own semester: needs the live project.

## Open items
- Nothing here has run against a live project: uploads, Google sign-in and the AI functions least of all.
- `subjects.semester`, `subjects.exam_date`, `semester_gpas` and the old school columns on `profiles` are
  unused. Drop them only after the live data has been checked.
