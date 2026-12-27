# Rollback

How to undo work if it breaks something. Read before any large or risky change.

## Code
- Work happens on a branch, one commit per task. Nothing is pushed without the owner's OK.
- Undo one task: `git revert <commit>` (creates a new commit, safe if already shared).
- Abandon a whole branch that was never pushed: `git switch main`; the branch can be deleted
  later with `git branch -D <branch>` once you are sure.
- See what a commit touched before reverting: `git show --stat <commit>`.
- After any rollback re-run the checks in `docs/TEST_CHECKLIST.md`.

## Database
- Migrations only move forward. To undo a schema change, add a NEW migration that reverses it;
  never edit or delete an applied one.
- Before applying a migration to a real project, replay all migrations on an empty database
  first (`bash supabase/ci/replay.sh` with the database environment variables set).

## Edge functions and secrets
- A bad function deploy is undone by deploying the previous commit's function code again.
- Rotate a key at the provider (Groq, Supabase) if it may have leaked, then update the Supabase
  secret. Never paste keys into commits.

## Hosting (after first deploy)
- Static hosts keep previous builds; roll back by redeploying the previous build in the host's
  dashboard (details and what is unchecked: `docs/DEPLOYMENT.md`). The drill has NOT been done yet.
  Record it here (date, who, result) once it has.

## Backups (Supabase Free plan)
- There are no automatic backups on the Free plan (checked in Supabase's documentation). Export
  on a schedule and keep copies off-site. `npx supabase db dump` needs Docker. The owner's private backup guide
  uses `pg_dump` from the PostgreSQL 17 command line tools instead, and has the commands (**not run yet**).
- A database backup does not contain the uploaded files. Copy the storage buckets as well.
- Restore drill: load a dump into a scratch project before launch and note the result here.

## Drills
Both have to be done once before launch. Neither has been done.

| Drill | Started | Finished | Who | Result |
|---|---|---|---|---|
| Restore a database backup into a scratch project | | | | |
| Put back an earlier version of the site | | | | |
