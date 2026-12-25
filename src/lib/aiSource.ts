import { MAX_MATERIAL_CHARS } from "../../supabase/functions/_shared/limits";

// What the student chose for an AI call: typed text, files, materials and notes, each with a range of pages.

export interface Source {
  id: string;
  title: string;
  pages: string[];
  /** As typed in the two fields. */
  from: string;
  to: string;
}

export const makeSource = (id: string, title: string, pages: string[]): Source => ({ id, title, pages, from: "1", to: String(pages.length) });

/** The text of the chosen pages, or null when the two numbers make no sense. */
export function chosenText({ pages, from, to }: Source): string | null {
  const [first, last] = [Number(from), Number(to)];
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last > pages.length || first > last) return null;
  return pages.slice(first - 1, last).join("\n\n").trim();
}

/** Everything that would be sent, and why it cannot be sent yet, if so. */
export function collect(typed: string, sources: Source[]): { text: string; problem: string | null } {
  const parts = [typed.trim()];
  let problem: string | null = null;
  for (const source of sources) {
    const text = chosenText(source);
    if (text === null) problem = `${source.title}: choose pages from 1 to ${source.pages.length}.`;
    // A title alone would make the AI invent the rest.
    else if (text === "") problem = `${source.title}: these pages hold no text.`;
    else parts.push(`## ${source.title}\n\n${text}`);
  }
  const text = parts.filter(Boolean).join("\n\n");
  if (!problem && text.length > MAX_MATERIAL_CHARS) problem = "This is too much for one AI call. Choose fewer pages or a shorter text.";
  return { text, problem };
}
