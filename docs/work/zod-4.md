# zod 4

- Type: maintenance
- Status: done in code; the functions were deployed again on 2026-12-27
- Owner and model: Pranav, claude-opus-5-6
- Started: 2026-12-27

## Found or scoped
The first step before the AI is turned on. Decision D51, which closes the zod part of D14.

## Plan
1. Install zod 4.6.7 by name, and use the same version in the functions.
2. Change what version 4 removed: `error.errors` is `error.issues`, `z.record` needs the type of the key, and the type
   `ZodTypeDef` is gone.
3. Compare the old and the new checks on the same input.

## Tried
The rules of the forms were written once for each version (zod 4 still contains version 3) and given the same 4104
inputs. Both accepted and refused the same ones. Eight messages differ, all for values of a wrong type, such as a number
where a form always has text.

## Verification
CI on the pull request: types, unit tests, browser journeys, size budget. Nothing was run in full on the owner's laptop,
because it had 1.3 GB of free memory.

## Files touched
`package.json`, `package-lock.json`, `tsconfig.functions.json`, `src/lib/auth.ts`, `src/hooks/useForm.ts`,
`src/components/ExamDialog.tsx`, the functions that import zod.

## Open items
Deploy the functions after the merge. Until then the live ones use the earlier version.
