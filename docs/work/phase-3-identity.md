# Phase 3: new look, one frame, accessible pages

- Type: feature
- Status: in progress (built; see Open items)
- Owner and model: Pranav Upadhyay / claude-opus-5-6
- Started: 2026-12-24

## Found or scoped
Roadmap items F11, F12, F13, F14, F15, F19, F21, F26, and F17 and F18 early. Decisions: D24, D25.

## What was built
1. Tokens, fonts and subject colours (F15), and the exam calendar on the landing, sign-in and Exams pages.
2. One frame for every signed-in page, page titles, loading and error states (F11, F13, F14).
3. A week timetable drawn to scale, with a working print view (F18), and a new statistics page (F17).
4. Names for all controls, real links and buttons, a skip link, focus on page change (F12).
5. Asking before deleting, with undo (F19).
6. Unused files and packages removed; the editor and the charts load when opened (F21).

## Tried
- `controlNames.test.ts` found 45 unnamed controls on its first run; the browser check had shown far
  fewer, because it sees only what is on the page at that moment.
- All pages were rendered in a headless browser against invented data, in both themes. That found
  sideways scrolling on the statistics, quiz and profile pages. Opening tabs and dialogs then found
  more, so the browser tests in CI now open four of them too.
- Found on the way and fixed: a note refined by AI was shown but never saved, because the query was
  built and not awaited; and a note's title was put into exported files as HTML.

## Verification
See the pull request for the CI run. On the owner's laptop: type check clean, 252 unit tests in 25
files pass, first load 474.56 kB of 500.

## Open items
- Reading a timetable from a photo, uploads and the AI pages have not run against a live project.
- The commits of this branch belong together: some in the middle do not build on their own.
- 25 lint errors remain (`no-explicit-any`, D12).
