# Flow: how execution travels

What calls what. "Not audited" marks a step I did not read line by line, so do not treat it
as verified.

## App start
`index.html` loads `src/main.tsx`, which renders `src/App.tsx`. `App` wraps everything in the
React Query provider, `next-themes` theme provider and tooltip provider, then renders the
router. Every page talks to Supabase through the one client in
`src/integrations/supabase/client.ts`.

The public pages already contain their text: `npm run build` renders them (`src/prerender.tsx`,
`scripts/prerender.mjs`), and `FirstPaint` keeps that text on screen until the page's code has loaded.

## When something breaks
`ErrorBoundary` (a page that crashed) and `reportUncaught` in `main.tsx` (everything else) call `reportError`,
which sends the message without personal details to the database function `report_error`. See D34.

## Reads and writes (every page)
`ProtectedRoute` finds the account, `AppShell` makes the store for it. A screen calls
`useRows("subjects", "exams")` and gets whole tables, loaded once and shared. It saves with
`change((store) => store.update(...), { done: "Saved" })`; the saved row appears at once, and a failure
shows a message. RLS decides what rows come back. See D28.

## Today and the plan (`src/pages/Dashboard.tsx`)
An account with nothing in it sees `SetupPanel`: free time, subjects, first exam. Everyone else sees the
plan: `usePlan` hands the tables and the free minutes to `makePlan` (`src/lib/planner.ts`), and
`TodayPlan` draws the first day. "Start" starts the timer on that topic or assignment. Nothing is stored.

## Deleting
`useDelete` keeps the removed rows and puts the same ones back if the student presses Undo.
`ConfirmDelete` asks first where much goes with it. A subject and a material cannot be brought back.

## Statistics and the exam calendar
Both read `study_sessions`. The sums are in `src/lib/studyStats.ts` and
`src/lib/examCalendar.ts`; the components only draw them.

## Sign in and sign up (`src/pages/Auth.tsx`)
The screen uses Supabase built-in Auth only (decision D2): email and password sign-up and
sign-in, Google sign-in, and password reset by email. The calls live in `src/lib/auth.ts`
(`signUpWithEmail`, `signInWithEmail`, `signInWithGoogle`, `sendPasswordReset`); `Auth.tsx` calls
them and shows toasts. A signed-in session sends the user to `/dashboard`. The full name typed at
sign-up is stored as user metadata (`full_name`) for the profile trigger to copy.

## AI notes (`src/components/ai-notes/GenerateNotes.tsx`)
1. `AiSource.tsx` collects text: typed, from PDF, Word and text files, from materials or notes. The browser
   reads the files (`src/lib/readFile.ts`), and the student chooses the pages and sees what will be sent.
2. `askAi()` (`src/lib/askAi.ts`) sends it with the student's access token to the function `generate-ai-notes`.
3. `aiEndpoint()` (`functions/_shared/ai.ts`) checks the sign-in and the switch, the function checks its input,
   `take_ai_call()` counts the call for the student and for everybody, and then the provider is called.
4. `readStream()` puts the stream together; one that breaks off is an error. The component renders Markdown with `renderMarkdown` (`src/lib/safeHtml.ts`:
   `marked` plus DOMPurify, so the HTML is sanitized), and loads it into the Tiptap
   editor (`NoteEditor.tsx`). Refinement goes the same way through `refine-ai-notes`.
5. The note is saved into `ai_notes`; the editor saves two seconds after the last change.

## Quiz (`src/components/quiz/QuizGenerator.tsx`)
`generate-ai-quiz` returns JSON questions; the answers are sent to `grade-ai-quiz` (multiple
choice checked in the function, written answers graded by the AI). The attempt is saved into
`quiz_attempts`.

## Timetable image (`src/components/UploadTimetableDialog.tsx`)
Image to base64, then `askAi("parse-timetable")`, which returns periods as
JSON. The student checks the list and matches each name to a subject (`src/lib/matchSubject.ts`) before
anything is saved.

## Study timer (`src/hooks/useTimer.ts`)
The open row of `study_sessions` (running or paused) is the whole state; the database allows one per
student (D15). The arithmetic is in `src/lib/studyTimer.ts`. Finishing a session makes the database award
badges (migration `20261224110000`), and `BadgeAnnouncer` tells the student. A database trigger rejects
more than 24 hours of study per user per day.

## Files
Materials, resumes and certificates upload to the private `study-materials` bucket, and the database
stores only the path (`uploadPrivateFile` in `src/lib/privateFiles.ts`). Opening
one goes through `openPrivateFile` in `src/lib/privateFiles.ts`: it opens an empty tab, asks for a
link that expires (5 minutes, or 1 hour for materials) and sends the tab there. Avatars upload to the
public `avatars` bucket and are shown by plain URL. The first folder of every path is the user id,
which is what the storage policies check. See D20.
`uploadPrivateFile` first checks kind and size (`src/lib/uploads.ts`). The bucket checks them again, and the
database keeps each student under 100 MB. See D31.

## Leaving (`src/components/AccountCard.tsx`)
"Download my data" reads every table through the store and saves one JSON file. "Delete my account" calls
the function `delete-account`, which removes the files and then the account; the rows go with it. See D30.
