# Deployment

The plan: a static frontend on Cloudflare Pages, and a Supabase project for everything else.
Nothing here has been done yet: it needs the owner's accounts. Facts are marked **checked**
(read from the vendor's own documentation on 2026-09-29) or **not checked** (from general
knowledge; confirm before relying on them).

## Why this shape
The app is a static single-page frontend that talks to Supabase (database, sign-in, files, edge
functions). No part of it needs a server of its own, a persistent disk, or long-running jobs on
the host, so a static host is enough. A VPS or container host would add patching and backups for
nothing. Long AI responses are streamed by the Supabase edge functions, not by the host.

## Before you deploy
1. Create the Supabase project and finish `docs/SUPABASE_SETUP.md` (migrations applied, Google
   sign-in configured, `GROQ_API_KEY` set).
2. Set the function secret `ALLOWED_ORIGINS` (your production origin, plus `http://localhost:8080` for
   local work, comma-separated) and deploy the functions; `delete-account` needs them too. The AI
   functions refuse every call until the secret `AI_TOOLS` is `on` (D33). Leave it unset for the first
   release. When AI is turned on: `GROQ_API_KEY`, and optionally `AI_DAILY_LIMIT` (default 50),
   `GROQ_TEXT_MODEL` and `GROQ_VISION_MODEL`.
3. Regenerate `src/integrations/supabase/types.ts` from the project.
4. Push the repository (the owner decides when; it is public) and let CI run. Every
   job has to pass.

## Frontend: Cloudflare Pages
1. Connect the GitHub repository in the Cloudflare dashboard (Workers and Pages, create, Pages).
2. Build command `npm run build`; build output directory `dist` (**not checked**: confirm on the
   setup screen; Vite is a standard preset).
3. Environment variables (production). They are read when the site is built, so a change needs a new
   build. All of them end up in public files: never put a secret here.

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Required. The security headers are made from the first |
   | `SITE_URL` | The address of the site. Without it there is no site map, canonical address or share picture |
   | `VITE_CONTACT_EMAIL` | Shown on the contact page. Without it the page names only the GitHub issues |
   | `VITE_EMAIL_SIGN_UP`, `VITE_AI_TOOLS` | `on` to turn them on (D33). Leave unset for the first release |
   | `NODE_VERSION` | `24`, as in `.nvmrc` (Cloudflare's default is 22, **checked** 2026-12-24) |
4. Addresses: `npm run build` writes `_redirects`, `_headers` and `404.html` for Cloudflare Pages (D32). CI
   tests them on Cloudflare's local server. A new route goes into `APP_ROUTES` in `scripts/prerender.mjs`.
5. HTTPS is provided by the host on its default address (**not checked**); confirm the padlock in
   the browser and note the address.

## After the first deploy
1. In Supabase, Authentication, URL configuration: set the Site URL to the production address and
   add it to the redirect URLs.
2. Update the `ALLOWED_ORIGINS` secret to include the production address.
3. Work through `docs/LAUNCH_CHECKLIST.md`.
4. Only after that, share the address.

## Monitoring and alerts
`.github/workflows/watch.yml` checks every hour that the site and the database answer and that no crash
was reported (D34). To start it, set the repository variables `SITE_URL`, `SUPABASE_URL` and
`SUPABASE_PUBLISHABLE_KEY` (GitHub, Settings, Secrets and variables, Actions, Variables). It runs only from
`main`. A failed run is the alert, sent by GitHub as an email; GitHub's own pages disagree on whether it
goes to the person who made the workflow or to the one who last changed its schedule, so test it once
(**checked** 2026-12-24). GitHub stops the schedule after 60 days without activity in the repository
(**checked** 2026-12-24).
- Crash reports: Supabase, table editor, schema `private`, table `error_reports`. The number a student
  tells you is in the column `report`.
- Weekly: Supabase function logs, database size and storage.

## Backups
**Checked:** the Supabase Free plan has no automatic backups and no point-in-time recovery; the
documentation tells Free projects to export regularly with the CLI's `db dump` command and keep
copies off-site. Until the project moves to a paid plan:
1. Weekly: `npx supabase db dump -f backup-YYYY-MM-DD.sql` against the linked project (needs the
   database password). Keep the file somewhere other than the project.
2. Files uploaded to storage (materials, avatars, certificates) are separate from a database dump
   (**not checked**); export them separately if they matter.
3. Once, before launch: restore a dump into a scratch project to prove it works.

## Rollback
- Frontend: Cloudflare Pages keeps earlier deployments; roll back by promoting a previous one in
  the dashboard (**not checked**: confirm the exact control). The rollback has NOT been drilled.
  Do one drill before launch and record the date, who and the result in `docs/ROLLBACK.md`.
- Database: migrations only move forward; undo with a new migration or a restore (see Backups).
- Functions: redeploy the previous commit's function code.

## Cost
| Item | Cost | Status |
|---|---|---|
| Supabase Free | 0 | **checked**: 2 projects, 500 MB database, 1 GB storage, 50,000 monthly active users, 500,000 function invocations a month. Projects with little use over 7 days are paused, after a warning email; they can be resumed for a year (**checked** 2026-12-24). The hourly check above counts as use |
| Cloudflare Pages | 0 | **checked** 2026-12-24: 500 builds a month, 20,000 files, 25 MiB a file |
| Groq | 0 expected on the free tier | **not checked**: confirm rate limits and terms |
| Domain name | roughly 10 to 15 USD a year, optional | **not checked**; only needed for a custom address or a custom email sender |

Alternatives if Cloudflare Pages does not suit: Netlify (reads the same `_redirects` and `_headers` files; not checked) or Vercel. Their free-plan terms were not checked.
