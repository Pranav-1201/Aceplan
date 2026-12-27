# Launch checklist

Everything that must be true before the address is given to other people (roadmap Q12). Fill in evidence
and date as each line is done; "should work" is not evidence. Steps are in `docs/SUPABASE_SETUP.md` and
`docs/DEPLOYMENT.md`.

## Ready in the code
| Item | Evidence |
|---|---|
| Types, unit tests, lint, build, size budget | CI jobs `checks` and `lint` |
| Migrations on an empty database, no student reaches another's rows | CI job `db` |
| Student journeys, layout at five widths, accessibility | CI job `e2e` |
| Deleting an account removes its rows and files | `94_isolation_test.sql`, `e2e/journeys.spec.ts` |
| Privacy page lists every stored field | The type in `src/lib/storedData.ts`, `src/pages/public/public.test.tsx` |
| Security headers, text in the HTML, real 404 answers | `e2e/site.spec.ts`, on Cloudflare's local server |
| Email sign-up and AI are off by default | `src/lib/site.test.tsx` |
| A crash reaches the database | `e2e/site.spec.ts`, `93_error_reports_test.sql` |

## Open: needs the owner
| Item | Evidence to write down | Date |
|---|---|---|
| Pull requests merged in order, CI green on `main` | Run 51947748438 | 2026-12-26 |
| Supabase project made, migrations applied | The ref in `supabase/config.toml`, 27 migrations | 2026-12-26 |
| Google sign-in works on the real address, on a phone | The owner | 2026-12-27 |
| Email provider off in Supabase | The project's public auth settings: `email` false, `google` true | 2026-12-27 |
| `AI_TOOLS` not set; a signed-in call to an AI function answers 503 | Answer | |
| An AI function called with only the public key answers 401 | 401 | 2026-12-26 |
| `delete-account` deployed; a test account deleted, its rows and files gone | Before: 4 rows, 1 file. After: no user, no row in 21 tables, no file. The other account unchanged | 2026-12-27 |
| Site on Cloudflare Pages over https | https://aceplan-app.pages.dev | 2026-12-27 |
| `curl -sI` of `/` and `/timetable` gives 200 with the security headers, `/no-such-page` gives 404 | 200, 200, 404, each with the headers | 2026-12-27 |
| `VITE_CONTACT_EMAIL` set at the host (the address was decided on 2026-11-13; it is not written in this repository) | Shown on `/contact` | 2026-12-27 |
| Privacy page and terms read by the owner; they are not legal advice | Read | 2026-12-27 |
| Visitor counter without cookies, or none | Decision | |
| Watch variables set; a forced crash made the run fail and an email arrived | Run number | |
| Backup made and restored into a scratch project | Times, in `docs/ROLLBACK.md` | |
| Earlier version of the site put back once | Times, in `docs/ROLLBACK.md` | |
| A stranger signs in, builds a term and gets a plan on a phone | Who, how long it took | |
