# Order and file names of materials

- Type: bug
- Status: done in code; not yet tried on the live site
- Owner and model: Pranav, claude-opus-5-6
- Started: 2026-12-27

## Found or scoped
The owner's first real use: 174 numbered Word files in 20 subjects. They were listed out of order, and a file would be
saved under the random name that storage gives it. Decision D50.

## Plan
1. One order for materials, `byTitle` in `src/lib/materials.ts`, on the subject page and in the AI tools' list.
2. A name for files that no browser shows, `saveName` in the same file, passed to `openPrivateFile`.

## Tried
- The `download` option of `createSignedUrl` leaves `&` and `#` as they are, so "C# & C++" would lose the rest of its name.
  The name is added to the finished link instead.
- The first version of the page test passed with the old order too, because of how its sample was arranged. A planted bug
  showed it.

## Verification
- `npx vitest run --maxWorkers=1`: 59 files, 493 tests passed. Types and lint: no errors.
- Five planted bugs (old order, numbers as text, name not escaped, a video given a name, ending added twice): all caught.
- "a Word file is saved under its title" in `e2e/journeys.spec.ts` uses real storage in CI.

## Files touched
`src/lib/materials.ts`, `src/lib/privateFiles.ts`, `src/components/Materials.tsx`, `src/components/MaterialCard.tsx`,
`src/hooks/useSubjectMaterials.ts`, their tests, `e2e/journeys.spec.ts`.

## Open items
After the deploy, open one Word file on the live site, on a computer and on a phone.
