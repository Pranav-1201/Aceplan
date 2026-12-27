# Supabase setup (new project)

The project in use since 2026-12-26 is the one named in `supabase/config.toml`, in the Mumbai region: sections 2, 4 and 5
are done there. The steps below are for making another one. The free plan is enough to start. `--remote` matters: without it
version 3 of the command line tool aims at a database on this computer. Dashboard
wording changes over time; if a step does not match what you see, follow Supabase's current docs.

## 1. Create the project and connect the app
1. Create a project at supabase.com (free plan). Note the project ref (the part before
   `.supabase.co` in the project URL).
2. In Settings, API Keys: copy the publishable key (`sb_publishable_...`), not the older `anon` key,
   which Supabase supports only until the end of 2026. The Data API must be on. Do not add the
   schema `private` to it: crash reports are kept there (D34). Automatic access for
   new tables can stay off: the migrations grant access themselves (D22).
3. Create `.env` in the repo root (see README) with `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SUPABASE_PROJECT_ID`. Never commit `.env`.
4. Set `project_id` in `supabase/config.toml` to the new ref.
5. Check the host resolves: `nslookup <ref>.supabase.co` should return an address.

## 2. Apply the database migrations
Migrations are in `supabase/migrations/`, applied in filename order. First prove they replay on
an empty database (CI does this; locally: `bash supabase/ci/replay.sh` against any empty
Postgres with the `PG*` environment variables set).

Either use the Supabase CLI:
```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push --remote --dry-run   # lists them, changes nothing
npx supabase db push --remote
```
or paste each file into the dashboard SQL editor, oldest first.

Then regenerate the TypeScript types (never hand-edit that file):
```bash
npx supabase gen types typescript --remote=<ref> > src/integrations/supabase/types.ts
```
Run `npm test` afterwards: the badge test checks the code and the database enum still agree.

## 3. Authentication: Google plus email and password
Decision: `docs/DECISIONS.md` D2. The sign-in screen is rewritten in a later phase; this step
prepares the project side.
1. Authentication, Providers: turn Email OFF for the first public release, because only Google sign-in is
   offered (D33). Keep it on in a project used only for trying things out.
2. Email confirmation: Supabase's default sender only reaches project team members and is
   capped at 2 messages an hour, so turn confirmation OFF until a custom email sender exists.
3. Google provider: in Google Cloud Console create an OAuth client of type "Web application".
   Add the redirect URI `https://<ref>.supabase.co/auth/v1/callback`. Paste the client ID and
   secret into Authentication, Providers, Google.
   GitHub and Discord (optional, D54) work the same way with the same redirect URI: an OAuth app at
   `github.com/settings/developers`, an application at `discord.com/developers/applications`. Paste each client ID and
   secret into Supabase, then set `VITE_SIGN_IN_WITH` where the site is built (`docs/DEPLOYMENT.md`).
4. Authentication, URL configuration: set the Site URL to the production origin once you have
   one (`http://localhost:8080` until then). Add `http://localhost:8080/` and
   `http://localhost:8080/dashboard` (where Google sign-in returns) to the redirect URLs. Also add the
   reset page of each origin (`http://localhost:8080/reset-password` and the production
   `https://<site>/reset-password`). Supabase refuses to send a recovery link to a URL that is
   not on this list, and then the password reset email goes nowhere useful. Try it once for real:
   request a reset, open the link, set a new password, and check that a second signed-in browser
   is signed out.
5. Authentication, Providers, Email: set the minimum password length to 10, the same number as in
   `src/lib/auth.ts` (D21). Leave required characters off. Leaked password protection needs the Pro
   plan; turn it on if the project is ever upgraded.

## 4. Edge functions and secrets
```bash
npx supabase secrets set ALLOWED_ORIGINS=http://localhost:8080
npx supabase functions deploy --use-api
```
The AI functions refuse every call until `npx supabase secrets set AI_TOOLS=on` (D33); only then are
the other `AI_` settings needed; "Turning the AI on" in `docs/DEPLOYMENT.md` lists them. For local work with them, also put `VITE_AI_TOOLS=on` and `VITE_EMAIL_SIGN_UP=on` in
`.env`.
`ALLOWED_ORIGINS` is a comma-separated list of the site addresses allowed to call the AI functions
(add the production address once you have one).
`SUPABASE_URL` and the public keys are provided to functions by Supabase. Do not
put secrets in the repo. Before sharing the app publicly, complete the security phase of the
project roadmap.

## 5. Storage
The migrations create both buckets: `study-materials` (private) and `avatars` (public). Check in the
dashboard that `avatars` is the only one marked Public.
