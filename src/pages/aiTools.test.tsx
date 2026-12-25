import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { renderWithStore } from "@/test/renderWithStore";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
const ai = vi.hoisted(() => ({ ask: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/askAi", async (original) => ({ ...(await original<object>()), askAi: ai.ask }));
vi.mock("@/lib/privateFiles", async (original) => ({ ...(await original<object>()), downloadPrivateFile: ai.download }));
import GenerateNotes from "@/components/ai-notes/GenerateNotes";
import { Flashcards } from "@/components/Flashcards";
import { collect, makeSource } from "@/lib/aiSource";

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
beforeEach(() => { ai.ask.mockReset(); ai.download.mockReset(); });

const material = (id: string, more: object) => ({ id, subject_id: "s1", title: id, type: "notes", content: null, url: null, ...more });
const contents = {
  subjects: [{ id: "s1", name: "Physics" }],
  study_materials: [
    material("Typed", { content: "Light is a wave" }),
    material("Stored", { url: "u1/a.txt" }),
    material("Film", { url: "u1/a.mp4" }),
  ],
};
const done = (text: string) => new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`);

it("collects the chosen pages, and never sends a title without its text", () => {
  const book = makeSource("b", "Book", ["One", "Two", ""]);
  expect(collect(" Typed ", [{ ...book, from: "2", to: "2" }])).toEqual({ text: "Typed\n\n## Book\n\nTwo", problem: null });
  expect(collect("", [{ ...book, from: "3", to: "3" }])).toEqual({ text: "", problem: "Book: these pages hold no text." });
  for (const [from, to] of [["0", "1"], ["2", "1"], ["1", "4"], ["", "2"], ["1.5", "2"]]) {
    expect(collect("", [{ ...book, from, to }]).problem).toBe("Book: choose pages from 1 to 3.");
  }
  expect(collect("a".repeat(12_000), []).problem).toBeNull();
  expect(collect("a".repeat(12_001), []).problem).toContain("too much for one AI call");
});

it("makes notes from materials, reading the stored file, and saves where they came from", async () => {
  ai.download.mockResolvedValue(new Blob(["Lenses bend light"]));
  ai.ask.mockResolvedValue(done("# Optics"));
  const created = vi.fn();
  const store = renderWithStore(<GenerateNotes onNoteCreated={created} />, contents);
  fireEvent.click(await screen.findByText("Your materials"));
  expect(screen.getByLabelText(/^Film/)).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  fireEvent.click(screen.getByLabelText("Typed"));
  fireEvent.click(screen.getByLabelText("Stored"));
  await screen.findByRole("button", { name: "Remove Stored" });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(screen.getByRole("button", { name: "Generate Notes" }));
  await waitFor(() => expect(created).toHaveBeenCalled());
  const [name, body] = ai.ask.mock.calls[0];
  expect(name).toBe("generate-ai-notes");
  expect(body.materialContent).toContain("Light is a wave");
  expect(body.materialContent).toContain("Lenses bend light");
  expect(store.rows("ai_notes")[0]).toMatchObject({ content: expect.stringContaining("Optics"), source_material_ids: ["Typed", "Stored"] });
});

it("saves no note when the answer breaks off", async () => {
  ai.ask.mockResolvedValue(new Response('data: {"choices":[{"delta":{"content":"Half"}}]}\n\n'));
  const store = renderWithStore(<GenerateNotes onNoteCreated={() => {}} />, contents);
  fireEvent.change(await screen.findByLabelText("Text"), { target: { value: "Some text" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(screen.getByRole("button", { name: "Generate Notes" }));
  // Back at the step before, to try again.
  await screen.findByRole("button", { name: "Generate Notes" });
  expect(store.rows("ai_notes")).toEqual([]);
});

it("adds only the drafted cards that were kept, as they were changed", async () => {
  ai.ask.mockResolvedValue(Response.json({ cards: [{ front: "Q1", back: "A1" }, { front: "Q2", back: "A2" }] }));
  const store = renderWithStore(<Flashcards subjectId="s1" />, contents);
  fireEvent.click(await screen.findByRole("button", { name: "Draft with AI" }));
  fireEvent.change(await screen.findByLabelText("Text"), { target: { value: "Some text" } });
  fireEvent.click(screen.getByRole("button", { name: "Draft cards" }));
  fireEvent.click(await screen.findByLabelText("Keep card 2"));
  fireEvent.change(screen.getByLabelText("Answer 1"), { target: { value: " Better " } });
  expect(store.rows("flashcards")).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Add 1 card" }));
  await waitFor(() => expect(store.rows("flashcards")).toHaveLength(1));
  expect(store.rows("flashcards")[0]).toMatchObject({ front: "Q1", back: "Better", subject_id: "s1" });
});
