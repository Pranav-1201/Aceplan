# AcePlan

A study planner for students, online at **https://aceplan-app.pages.dev**.

Add your subjects, topics and exam dates, and say how many hours you have free. AcePlan works out what to study
today. It works the plan out again each time from what you really did, so a missed day moves its work to the days that
are left. You can start without an account.

## What it does
- **Today**: the study plan for the day, the timer, today's classes, what is due, and the flashcards to review.
- **Subjects**: topics with how well you know them, study materials in folders and with tags, flashcards with spaced
  repetition (SM-2), and past papers.
- **Exams**: a calendar with time studied, time planned and exam days; assignments; and a grade calculator that says
  what you still need, in percent, 10 points, 4.0 or letters.
- **Timetable**: a week drawn to scale and ready to print, and attendance with how many classes you can still miss.
- **Focus mode**: blocks of 25, 50 or 90 minutes with breaks.
- **Statistics**: study time by day, week and subject, a weekly goal, and a review of planned against done.
- **Calendar files**: take exams, deadlines and classes to your calendar app, or bring them in (.ics).
- **Profile**: earlier qualifications, certificates, a resume, a printable portfolio, and 11 badges.
- **Without a connection**: the app opens, your lists can be read, and the timer works.
- **Your data**: download it or delete the account yourself. No advertisements and no tracking.

### AI tools
Optional, only with an account, and limited to a few uses a day because AcePlan runs on free plans:
- notes from pasted text, PDF, Word (.docx) or text files, which you can edit, refine and download
- a quiz with multiple choice and written answers, graded with feedback
- drafts for flashcards, of which you choose the ones to keep
- a timetable read from a photo

## Built with
- **App**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI), React Router 7, TanStack Query, Zod,
  Recharts, TipTap
- **Backend**: Supabase, with Postgres, sign-in, file storage and edge functions
- **AI**: any provider with OpenAI's chat format, chosen by settings; Groq today. Only the edge functions call it
- **Hosting**: Cloudflare Pages. Every merge into `main` goes online

```
Browser (React) ──► Supabase: sign-in, Postgres, file storage
        └─────────► Edge functions ──► AI provider
```

| Edge function | Purpose |
|---|---|
| `generate-ai-notes`, `refine-ai-notes` | Write notes and change them |
| `generate-ai-quiz`, `grade-ai-quiz` | Make a quiz and grade the written answers |
| `draft-flashcards` | Suggest flashcards |
| `parse-timetable` | Read a timetable from a photo |
| `delete-account` | Delete an account with its files |

Row level security on every table keeps each student's data to themselves, and the files are private,
except the profile picture. The AI functions serve signed-in students only, with a daily limit for each student and one
for everybody.

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) is the map, [docs/DECISIONS.md](docs/DECISIONS.md) says why things
are as they are.

## Run it yourself

```bash
git clone https://github.com/Pranav-1201/Aceplan.git
cd Aceplan
npm install
npm run dev
```

Use Node 24 (`.nvmrc`). Create a `.env` file in the project root with your Supabase
project values (Supabase dashboard, Project Settings, API):

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable key>
VITE_SUPABASE_PROJECT_ID=<project-ref>
# Off unless they say on: accounts with a password, and the AI tools
VITE_EMAIL_SIGN_UP=on
VITE_AI_TOOLS=on
```

The publishable key is public by design. Edge function secrets such as `AI_API_KEY` are set
on the Supabase project, not in `.env`. Full backend setup: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).
Going live (hosting, backups, rollback, monitoring): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Checks

```bash
npm run lint       # eslint
npm run typecheck  # tsc on the functions and the app
npm test           # vitest
npm run build      # production build
```

They run on GitHub for every pull request, together with browser tests on a desktop and a phone size, a replay of the
database migrations on two versions of Postgres, and a check of the libraries for known weaknesses.

## Maybe later
Sign-in with email, phone or Facebook; its own web address; timetables from Excel or PDF; reminders that AcePlan sends
itself; other languages.

## Author
**Pranav Upadhyay**

## License
This project is proprietary unless otherwise specified.
