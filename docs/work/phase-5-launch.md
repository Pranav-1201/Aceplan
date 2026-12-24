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

## Tried
Nothing abandoned yet.

## Verification
See the CI runs of the pull request, and `docs/TEST_CHECKLIST.md`.

## Open items
- Owner: hosting, Supabase project, Google sign-in, contact address, visitor counter yes or no, alerts,
  backup and rollback drills.
