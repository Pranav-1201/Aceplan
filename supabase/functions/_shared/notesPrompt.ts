// Prompt text for generate-ai-notes that is worth testing on its own. No imports on purpose: the
// same file runs in Deno (the edge function) and in Vitest (notesPrompt.test.ts).
//
// Why this exists (roadmap B22, finding C14): the prompt used to ask the model for 3 to 5
// Wikimedia image links and then to "test" them. A model cannot reach the web or test a link, so
// the notes came back with invented, broken images. The only images that can be trusted are the
// ones the student's own material already contains.
export const IMAGE_RULES = `Image rules:
- Do NOT add images of your own. NEVER write an image URL from memory: a link you cannot check is usually broken.
- The only images allowed are ones the source material already contains as markdown images. For those, copy the exact URL and alt text unchanged.
- If the source material contains no images, include no images at all. Markdown tables are fine where they help.`;
