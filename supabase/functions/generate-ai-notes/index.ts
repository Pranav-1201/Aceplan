import { aiEndpoint, Refusal } from "../_shared/ai.ts";
import { isText } from "../_shared/http.ts";
import { MAX_INSTRUCTION_CHARS, MAX_MATERIAL_CHARS } from "../_shared/limits.ts";
import { notesPrompt } from "../_shared/notesPrompt.ts";

// Notes from the student's own material, as a stream. Called by src/components/ai-notes/GenerateNotes.tsx.
Deno.serve(aiEndpoint("generate-ai-notes", async ({ materialContent, userPrompt, preferences }, ai) => {
  if (!isText(materialContent, MAX_MATERIAL_CHARS)) throw new Refusal(400, "The material is missing or too long.");
  if (userPrompt && !isText(userPrompt, MAX_INSTRUCTION_CHARS)) throw new Refusal(400, "The instructions are too long.");
  const wishes = userPrompt ? `Wishes of the student for the notes:\n${userPrompt}\n\n` : "";
  return ai.stream({
    system: notesPrompt(typeof preferences === "object" && preferences ? preferences as Record<string, unknown> : {}),
    user: `${wishes}The material:\n\n${materialContent}`,
  });
}));
