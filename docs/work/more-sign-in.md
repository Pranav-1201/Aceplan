# Sign in with GitHub, Discord and Facebook

- Type: feature
- Status: in progress
- Owner and model: the project owner / claude-opus-5-6
- Started: 2026-12-27

## Found or scoped
The owner asked for more ways to sign in. Decision D54.

## Plan
1. One function and one list of services in place of the Google button. Done.
2. A build setting, off by default. Done.
3. A message when a service refuses. Done.
4. The owner makes the OAuth apps and enters them in Supabase; then the setting is turned on. GitHub is entered; open for
   the others.

## Verification
Unit tests for the list, the calls to Supabase and the message. Not tried with a real GitHub or Discord account yet.

## Files touched
`src/lib/site.ts`, `src/lib/auth.ts`, `src/pages/Auth.tsx`, `src/components/ProtectedRoute.tsx`,
`src/pages/public/Privacy.tsx`, their tests, `docs/DEPLOYMENT.md`, `docs/SUPABASE_SETUP.md`.

## Open items
Email and phone, later (D54 says what each needs). Step 4. Then sign in once with each, also with an email address that already has an AcePlan account through Google, and
look whether it opens the same account.
