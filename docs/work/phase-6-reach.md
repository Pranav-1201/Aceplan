# Phase 6: reach

- Type: feature
- Status: in progress
- Owner and model: Pranav Upadhyay / claude-opus-5-6
- Started: 2026-12-24

## Found or scoped
Roadmap Phase 6: a visitor can use the app before signing up, take a calendar along, find things, and keep
working without a connection. Decision: D35.

## Plan
1. ST5: use the app without an account, and move the work into one later. Done in code.
2. ST7: calendar file out and in. Done in code (D36). The private feed waits for the owner's decision.
3. F22: search over subjects, topics, exams and materials. Done in code: Ctrl+K, or Search in the side panel
   and under "More". It runs in the browser over the student's own lists.
4. ST9: the app opens and the timer works without a connection. Done in code (D37).
5. F24: one place that formats dates and numbers. Done: `src/lib/format.ts`, guarded by a test. The words are not
   extracted for a second language yet. ST8: reminders are in the calendar file (D39); sending them ourselves waits
   for the live project.
6. ST22: import of a timetable from Excel or PDF. Needs a new dependency: the owner decides.

## Tried
- ST5: the in-memory store of the tests already had the behaviour of the database, so the guest store only
  adds saving, the rule of one open study session, and the order of rows.
- Reading the change again showed that a second tab could bring back an empty guest after the data was deleted
  or moved. Writing is now refused then, with a test.
- A review of the first version (`ba90417`) found faults that its passing tests had hidden, because they moved
  data into a store without the database's rules: "Not now" was forgotten on the next page, a move could be
  begun twice, a student whose session ended landed in an old guest planner, a running timer lost its time in a
  move, and double names could never be moved. All fixed; a browser test now moves a row of every kind.
- Bug found on the way, also with an account: a timer left running for more than 24 hours could not be paused or
  stopped, because the database refuses its length. It is now cut to what its day has left.
- The automated review of the calendar commit found a pattern that a prepared file could keep busy for ever.
  Lines are now split in one pass, with a test.
- The guest page check found a fault that accounts have too: while a timer ran, the button in today's plan was
  announced with other words than it shows. Fixed. No page check had looked at a running timer before.
- ST9: a test in which only the answer of the server gets lost showed the session twice, because the second try
  made a new id. The id is now given before the first try.
- supabase-js answers "nobody" when an old session cannot be renewed, after trying for up to 30 seconds. The app
  now looks at the stored session, which the library deletes only when the session is really over.
- The automated review of the offline commit found three gaps on shared computers, all fixed: signing out failed
  without a connection, an answer that arrived after signing out wrote a copy back, and deleting an account left
  waiting study time on the device.

## Verification
- On `3fa952c` (guest mode, calendar files, search): all six CI jobs passed, 78 browser tests.
- With ST9, `npx vitest run`: 44 files, 415 tests passed.
- Calendar file: 9 tests, among them writing and reading back. A file for New York was also read with Python's
  `dateutil`: the clock change and all nine lessons were right. Not tried yet: opening one in Google Calendar.
- `npx vitest run` on `ba90417`: 40 files, 381 tests passed. The fixes after it: 52 tests in the four files they
  touch. The whole suite runs in CI.
- The move is tested with a failure at each of its seven inserts, followed by a second attempt.
- Browser tests in CI against a real database: "start without an account, come back, and move the work into an
  account" and "move a guest's work into an account that is already in use".

## Files touched
`src/data/guest.ts`, `src/data/deviceStore.ts`, `src/data/memoryStore.ts`, `src/data/hooks.ts`,
`src/components/MoveGuestData.tsx`, `src/components/ProtectedRoute.tsx`, `src/components/AppShell.tsx`,
`src/components/AccountCard.tsx`, `src/components/PersonalCard.tsx`, `src/hooks/useAiTools.ts`,
`src/lib/privateFiles.ts`, `src/pages/{Auth,Index,Profile,Timetable}.tsx`, `src/pages/public/Privacy.tsx`,
`e2e/journeys.spec.ts`

ST9: `src/data/offlineStore.ts`, `src/data/savedCopies.ts`, `src/components/OfflineNotice.tsx`,
`src/lib/accountCache.ts`, `scripts/prerender.mjs`, `e2e/site.spec.ts`

F22: `src/lib/search.ts`, `src/components/SearchDialog.tsx`, `src/components/AppShell.tsx`

ST7: `src/lib/calendarFile.ts`, `src/lib/addClasses.ts`, `src/components/CalendarDialogs.tsx`,
`src/components/UploadTimetableDialog.tsx`, `src/pages/Timetable.tsx`, `e2e/pages.spec.ts`

## Open items
- Owner: open a saved file in Google Calendar, and decide about the private feed.
- The Google sign-in between working as a guest and moving is not tested; it needs the live project.
