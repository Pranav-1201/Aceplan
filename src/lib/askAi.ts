import { authHeaders } from "@/lib/functionsAuth";

// Calls one of the AI functions (supabase/functions/_shared/ai.ts answers).

/** Something the student can be told. */
export class AiProblem extends Error {}

export async function askAi(name: string, body: unknown): Promise<Response> {
  const headers = await authHeaders();
  let response: Response;
  try {
    response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`, { method: "POST", headers, body: JSON.stringify(body) });
  } catch {
    throw new AiProblem("The AI could not be reached. Check your connection.");
  }
  if (response.ok) return response;
  const { error } = await response.json().catch(() => ({ error: null }));
  throw new AiProblem(typeof error === "string" ? error : "The AI could not answer. Please try again.");
}

/** For a message to the student, whatever went wrong. */
export const aiMessage = (error: unknown) => {
  if (!(error instanceof AiProblem)) console.error(error);
  return error instanceof AiProblem ? error.message : "Something went wrong. Please try again.";
};

/**
 * Reads an answer while it is written. `onText` gets everything so far. `cut` is true when the AI had to stop at
 * its limit. An answer that breaks off without its end is an error, so that half a note is never saved as a whole one.
 */
export async function readStream(response: Response, onText: (text: string) => void): Promise<{ text: string; cut: boolean }> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let waiting = "", text = "", cut = false;
  const broken = new AiProblem("The connection broke before the answer was complete. Please try again.");
  for (;;) {
    const { done, value } = await reader.read().catch(() => { throw broken; });
    if (done) throw broken;
    waiting += decoder.decode(value, { stream: true });
    const lines = waiting.split("\n");
    waiting = lines.pop()!; // The last line may continue in the next piece.
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") {
        if (text.trim() === "") throw new AiProblem("The AI returned an empty answer. Please try again.");
        return { text, cut };
      }
      const { choices, error } = JSON.parse(data);
      if (error) throw broken;
      if (choices?.[0]?.finish_reason === "length") cut = true;
      const more = choices?.[0]?.delta?.content;
      if (more) onText((text += more));
    }
  }
}
