import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/lib/functionsAuth", () => ({ authHeaders: async () => ({ Authorization: "Bearer t" }) }));
import { aiMessage, askAi, readStream } from "@/lib/askAi";

afterEach(() => vi.unstubAllGlobals());

const stream = (...pieces: string[]) => new Response(new ReadableStream({
  start(controller) {
    for (const piece of pieces) controller.enqueue(new TextEncoder().encode(piece));
    controller.close();
  },
}));
const part = (content: string, finish_reason: string | null = null) => `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason }] })}\n\n`;

it("puts an answer together, also when a line arrives in two pieces", async () => {
  const seen: string[] = [];
  const line = part("lo");
  const result = await readStream(stream(": hello\n\n", part("Hel"), line.slice(0, 20), line.slice(20), "data: [DONE]\n\n"), (text) => seen.push(text));
  expect(result).toEqual({ text: "Hello", cut: false });
  expect(seen).toEqual(["Hel", "Hello"]);
});

it("notices an answer that is cut, broken off or empty", async () => {
  expect(await readStream(stream(part("Half", "length"), "data: [DONE]\n\n"), () => {})).toEqual({ text: "Half", cut: true });
  await expect(readStream(stream(part("Half")), () => {})).rejects.toThrow("broke before the answer was complete");
  await expect(readStream(stream('data: {"error":{"message":"x"}}\n\n'), () => {})).rejects.toThrow("broke before");
  await expect(readStream(stream("data: [DONE]\n\n"), () => {})).rejects.toThrow("empty answer");
});

it("passes on what the function says, and hides everything else", async () => {
  vi.stubGlobal("fetch", async () => new Response('{"error":"Your AI calls for today are used up."}', { status: 429 }));
  const refused = await askAi("x", {}).catch((error) => error);
  expect(aiMessage(refused)).toBe("Your AI calls for today are used up.");
  vi.stubGlobal("fetch", async () => { throw new TypeError("Failed to fetch"); });
  expect(aiMessage(await askAi("x", {}).catch((error) => error))).toBe("The AI could not be reached. Check your connection.");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(aiMessage(new Error("internal"))).toBe("Something went wrong. Please try again.");
  log.mockRestore();
});
