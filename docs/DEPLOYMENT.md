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
   sign-in configured).
2. Set the function secret `ALLOWED_ORIGINS` (your production origin, plus `http://localhost:8080` for
   local work, comma-separated) and deploy the functions; `delete-account` needs them too. The AI
   functions refuse every call until the secret `AI_TOOLS` is `on` (D33). Leave it unset for the first
   release, and see "Turning the AI on" below.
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
   | `VITE_SIGN_IN_WITH` | `github,discord,facebook`, or some of them, for more ways to sign in besides Google (D54). First turn the service on in Supabase |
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
documentation tells Free projects to export regularly and keep copies off-site. Until the project moves to a paid plan:
1. Weekly: export the database (needs the database password), as described under "Backups" in
   `docs/ROLLBACK.md`. Keep the file somewhere other than the project.
2. Files uploaded to storage (materials, avatars, certificates) are not in a database export. Copy
   them separately.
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
| Groq | 0 expected on the free plan | Limits of the free plan are **not published**; the console shows them. See "Turning the AI on" |
| Domain name | roughly 10 to 15 USD a year, optional | **not checked**; only needed for a custom address or a custom email sender |

Alternatives if Cloudflare Pages does not suit: Netlify (reads the same `_redirects` and `_headers` files; not checked) or Vercel. Their free-plan terms were not checked.

## Turning the AI on
The provider is a setting (D46): any service with OpenAI's "chat completions" format works, without a change in the
code. There are no defaults, so a missing setting is an error in the function's log, not a call to a model that is gone.

| Function secret | Value |
|---|---|
| `AI_TOOLS` | `on`. Anything else refuses every call |
| `AI_BASE_URL` | The address before `/chat/completions`. Groq: `https://api.groq.com/openai/v1` |
| `AI_API_KEY` | The key of the provider |
| `AI_TEXT_MODEL` | Groq: `openai/gpt-oss-120b` |
| `AI_VISION_MODEL` | Reads timetable photos. Groq: `qwen/qwen3.8-27b`, which Groq calls a preview, so it can disappear at short notice |
| `AI_JSON_MODE` | `schema` when the text model supports a strict JSON schema, as the one above does. Leave it out otherwise. Photos never use it |
| `AI_TEXT_EXTRA`, `AI_VISION_EXTRA` | Optional: more fields for the request as JSON. For `openai/gpt-oss-120b`: `{"reasoning_effort":"low"}` |
| `AI_MAX_OUTPUT_TOKENS` | Optional, default 4000 |

The models are those in Groq's documentation on 2026-12-24 (console.groq.com/docs/models, /deprecations). All six
tools were tried with them on 2026-12-28, and the numbers are in `docs/work/ai-before-launch.md`. After a change of the
provider or a model, try each tool at its largest again: 12,000 characters of material, detailed notes, and a quiz of 20
and 5 questions. Only that shows whether the longest answer (`AI_MAX_OUTPUT_TOKENS`, which a model's reasoning uses too)
and the provider's limit for a minute are enough.

Set the two `EXTRA` values in the Supabase dashboard, or with `supabase secrets set --env-file FILE` and a file outside this
repository. Windows PowerShell removes the quotation marks of JSON on the command line.

The daily limits are in the database, where only the owner can reach them. A new project starts with 5 calls for each student and 20
for all together; D55 sets 3 and 25. Change them in the SQL editor, `update private.ai_limits set per_student = 3, everyone = 25;`. A 0 for
`everyone` stops the AI at once. The numbers follow from Groq's published base limits of the paid Developer plan (100 calls and
200,000 tokens a day, 8,000 tokens a minute, for the whole organisation): a full call takes up to 8,000 tokens, so 25
of them use up the day. Compare with the limits page of your own Groq console first, and stay below it.
At 80 percent of the day the hourly check (`watch.yml`) fails once with a report called `ai-budget`.

The site needs `VITE_AI_TOOLS=on` when it is built. If the provider is no longer Groq, change its name on the privacy page
(`src/pages/public/Privacy.tsx`) first.
