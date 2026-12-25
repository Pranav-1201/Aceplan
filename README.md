# AcePlan

A semester planner for students. Enter your subjects, topics and exam dates, say how much time you have,
and AcePlan works out what to study today. AI notes and quizzes are an optional extra.

## What it does
- **Today**: the study plan for the day, the timer, today's classes, and what is due. The plan is worked
  out again from the real data each time, so a missed day moves its work to the days that are left.
- **Subjects**: topics with how well you know them, study materials in folders, teacher and room.
- **Exams**: a calendar with time studied, time planned and exam days on one line; assignments; and a
  grade calculator that says what you still need. Percent, 10 points, 4.0 and letters.
- **Timetable**: a week drawn to scale, printable, and readable from a photo (AI).
- **Statistics**: study time by day, week and subject, with an optional weekly goal.
- **Profile**: study hours, grading scale, first day of the week, 12 or 24 hour times, earlier
  qualifications, certificates with an expiry date, a resume, and 11 badges.
- **AI notes and quizzes**: from pasted text, saved materials, or a text file. PDF and Word files cannot
  be read yet.

---

# 🛠 Tech Stack

## Frontend
- React 18 + TypeScript
- Vite
- Tailwind CSS
- shadcn/ui (Radix UI)
- React Router DOM v6
- TanStack React Query
- Zod
- Recharts
- TipTap
- Sonner
- marked + Turndown

## Backend
- Supabase 
  - PostgreSQL
  - Authentication
  - Storage
  - Row Level Security (RLS)
  - Edge Functions

## AI
- Groq (llama models for notes, quizzes and grading; a vision model for timetable images), called only from Edge Functions

---

# 🗄 Database Schema

**Tables (19):** profiles, terms, subjects, topics, exams, exam_subjects, exam_topics, assignments,
timetable_periods, study_sessions, study_materials, folders, qualifications, certificates, user_badges,
ai_notes, quiz_attempts, ai_usage, and semester_gpas (copied into terms, no longer used).

All tables protected using Row Level Security (RLS).

---

# ⚡ Edge Functions

| Function | Purpose |
|----------|----------|
| generate-ai-notes | AI note generation |
| refine-ai-notes | AI note refinement |
| parse-timetable | Image → timetable extraction |
| generate-ai-quiz | AI quiz generation |
| grade-ai-quiz | Quiz grading (written answers graded by AI) |

The AI functions only serve signed-in users and enforce a per-user daily limit.

---

# 🧱 Architecture

```
React (Frontend)
        ↓
React Query
        ↓
Supabase Client
        ↓
PostgreSQL + Storage + Auth
        ↓
Edge Functions
        ↓
Google Gemini
```

---

# 📂 Project Structure

```
src/
 ├── components/
 ├── pages/
 ├── hooks/
 ├── integrations/supabase/
 ├── lib/
 ├── types/
 └── utils/
```

---

# 🔒 Security

- Supabase Authentication
- Row Level Security (RLS) on all tables
- Secure file storage
- Edge Functions isolated from frontend

---

# ⚙️ Local Setup

```bash
# Clone repository
git clone <your-repo-url>

# Install dependencies
npm install

# Start development server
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

The publishable key is public by design. Edge function secrets such as `GROQ_API_KEY` are set
on the Supabase project, not in `.env`. Full backend setup: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).
Going live (hosting, backups, rollback, monitoring): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Checks

```bash
npm run lint:ci    # eslint, warnings may not grow past the recorded ceiling
npm run typecheck  # tsc on the app project
npm test           # vitest
npm run build      # production build
```

These four run in CI on every pull request and push to `main`, together with a
from-scratch replay of the database migrations (`supabase/ci/replay.sh`).

---

# 📈 Future Roadmap

- AI Quiz Generator
- Smart Study Plan Generator
- Performance-based study recommendations
- Collaboration mode
- SaaS deployment

---

# 👨‍💻 Author

**Pranav Upadhyay**  
AI-Focused Study Productivity Platform

---

# 📄 License

This project is proprietary unless otherwise specified.