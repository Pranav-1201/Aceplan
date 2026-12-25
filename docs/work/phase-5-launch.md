# Phase 5: ready for the first deploy

- Type: feature
- Status: in progress
- Owner and model: Pranav Upadhyay / claude-opus-5-6
- Started: 2026-12-24

## Found or scoped
Everything the first public version needs that can be built and tested without the owner's accounts.

## Plan
1. Account deletion and export (B21, D30). Verify: the isolation test deletes an account and counts every
   table; a browser test deletes one with files and finds no rows and no objects.
2. Upload checks and a storage limit for each student (B20, B28). Verify: database and browser tests.
3. Privacy policy, terms, about and contact pages. Verify: a test compares the privacy page with the table
   types, so a new column fails until it is described.
4. The landing page (F16), written into the HTML at build time (F25), with titles, canonical address,
   sitemap, share image, icons and manifest. Verify: the built file contains the text.
5. Security headers (S12). Verify: the browser tests run with them.
6. Switches: email sign-up and AI are off unless turned on. Verify: unit tests, and off on the server too.
7. The launch checklist (Q12), with what only the owner can do marked open.

8. Crash reports and an hourly check (Q10). Verify: a database test, and a browser test that forces an error.

## Tried
- Vite's own preview server for the browser tests: it knows nothing of `_headers`, `_redirects` and
  `404.html`, so Cloudflare's local server replaced it.
- Checking the space only before an upload: uploads side by side could pass it together. A trigger counts
  again when the upload is written (D31).

## Verification
See the CI runs of the pull request, and `docs/TEST_CHECKLIST.md`.

## Open items
- Owner: hosting, Supabase project, Google sign-in, setting `VITE_CONTACT_EMAIL`, visitor counter yes or no, alerts,
  backup and rollback drills.
