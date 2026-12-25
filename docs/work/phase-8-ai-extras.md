# Phase 8: AI extras

- Type: feature
- Status: code complete; not tried with a real AI model
- Owner and model: Pranav, claude-opus-5-6
- Started: 2026-12-25

## Found or scoped
Roadmap Phase 8: B26, B19, B9, F7, B12, B8 and flashcards drafted by the AI. Decisions D46 to D49.

## Plan
1. One daily budget for everybody: migration `20261228000000_ai_budget.sql`, test `supabase/ci/98_quota_test.sql`.
2. One way to the provider: `supabase/functions/_shared/ai.ts`, with the provider as a setting and one log line a call.
3. Replies checked against a schema: `_shared/replies.ts`.
4. Notes keep to the material: `_shared/notesPrompt.ts`.
5. PDF and Word files: `src/lib/readFile.ts`, chosen in `src/components/AiSource.tsx`, which the notes, the quiz and the
   cards share.
6. Flashcards drafted by the AI: `functions/draft-flashcards`, `src/components/DraftCards.tsx`.

## Tried
- Groq's own pages say that both models in the old code were shut down in July and August 2026. The AI would have failed
  on the first day.
- 60,000 characters for one call, the old limit, can never fit into 8,000 tokens a minute.
- The browser test found a crash that could hit any note on a slow phone: the editor library destroys an editor that is
  not yet on the page, and our code used it once more. Fixed, with a test that fails without the fix (`NoteEditor.test.tsx`).
- Found on the way and fixed: a material without text sent only its title, and the AI made up the rest; a missing grade
  counted as 0 marks; notes that broke off half way were saved as complete; messages of the timetable function never
  reached the student; the quiz sent saved notes as HTML.

## Verification
VERIFY

## Open items
- Owner: a key, the limits in the Groq console, and one try of each tool with a real model before turning the AI on.
