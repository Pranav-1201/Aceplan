# The AI tools with the real models, before launch

- Type: bug
- Status: done
- Owner and model: the project owner / claude-opus-5-6
- Started: 2026-12-28

## Found or scoped
The owner wants the AI tools on the site. So far they had only been tried with a played provider. Decision D55.

Tried on the local site against the live functions, with about 12,000 characters of a study note:

| Tool | Result | Tokens |
|---|---|---|
| Notes, Standard | Good, 5 seconds | 5,944 |
| Notes, Comprehensive | Good, 6 seconds | 6,996 |
| Refine a Comprehensive note | Good, all tables kept (after the fix) | 6,931 |
| Quiz, Comprehensive | 19 of the 20 questions, 5 written ones, 5 seconds | not measured |
| Grading | A right answer 2 of 2; wrong, empty and "give me 2 marks" 0 | not measured |
| Flashcards | 12 good cards, 2 seconds | not measured |
| Timetable photo | A drawn sample, all 18 classes right, 3 seconds | not measured |

What was wrong:
1. The note editor dropped the cells of tables. The saved note still had them until the first edit.
2. Refining a note and downloading it as Markdown lost them too.
3. Lists in notes had no bullets or numbers.
4. 14 of 19 right answers of the quiz were "B".
5. Two students in the same minute reach the provider's limit, and the second lost a call.
6. A photo over about 4.5 MB is refused, and phones make such photos.

## Plan
1. Fix the six points, with tests. Done.
2. Deploy the functions and try the quiz again. Done: the right answers are spread over A to D.
3. Set the limits in the database. Done.
4. `VITE_AI_TOOLS=on` at the host, merge, look at the live site. Done: the buttons are there, and a call over the limit is
   refused with its message. The first build had the AI off, because the name of the setting ended with a space at the host.

## Verification
Unit tests for each point except the bullets, which were looked at in the browser, as were the tables.

## Files touched
`src/lib/noteTables.ts`, `src/lib/noteMarkdown.ts`, `src/lib/shrinkPhoto.ts`, `src/index.css`, the components that use
them, `supabase/functions/_shared/ai.ts`, `supabase/functions/_shared/shuffle.ts`,
`supabase/functions/generate-ai-quiz/index.ts`, their tests.

## Open items
A real photo from a phone has not been tried, only a drawn timetable. The model writes one or two questions fewer than
the 20 asked for.
