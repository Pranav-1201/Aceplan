// Limits that the screens and the functions share. No imports, because this file runs in Deno, in the
// browser and in the tests.
//
// Text for one AI call. The free plans of AI providers count tokens a minute, for the question and the answer
// together (Groq: 8,000 on 2026-12-24). 12,000 characters are about 3,000 tokens of English.
export const MAX_MATERIAL_CHARS = 12_000;
export const MAX_INSTRUCTION_CHARS = 1_000;

export const DETAIL_LEVELS = { Brief: 2_500, Standard: 5_000, Comprehensive: 8_000 }; // Characters, at most.
export const NOTE_STYLES = ["Exam-ready", "Simplified", "Conceptual"];

export const QUIZ_LEVELS = {
  quick: { mcqs: 10, subjective: 0 },
  detailed: { mcqs: 10, subjective: 5 },
  comprehensive: { mcqs: 20, subjective: 5 },
};
