import { useLayoutEffect } from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderWithStore } from "@/test/renderWithStore";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
// The library destroys an editor that is not on the page one millisecond after it was made, and makes another
// one when the page is shown. On a slow phone that happens; here it is made to happen, between the first render
// and its effects.
const first = vi.hoisted(() => ({ destroyed: false }));
vi.mock("@tiptap/react", async (original) => {
  const library = await original<typeof import("@tiptap/react")>();
  return {
    ...library,
    useEditor: (options: Parameters<typeof library.useEditor>[0]) => {
      const editor = library.useEditor(options);
      useLayoutEffect(() => {
        if (!editor || first.destroyed) return;
        first.destroyed = true;
        editor.destroy();
      });
      return editor;
    },
  };
});
import NoteEditor from "@/components/ai-notes/NoteEditor";
import { useRows } from "@/data/hooks";

// As in the app: the list of notes is loaded before one of them is opened.
const AfterList = () => (useRows("ai_notes").loading ? null : <NoteEditor noteId="n1" onBack={() => {}} />);

it("shows the note when the first editor was destroyed before the page was shown", async () => {
  renderWithStore(<AfterList />, { ai_notes: [{ id: "n1", title: "Vectors", content: "<p>They have a direction</p>" }] });
  await waitFor(() => expect(screen.getByLabelText("Note text")).toHaveTextContent("They have a direction"));
  expect(first.destroyed).toBe(true);
});

it("keeps the tables of a note when the student changes something else", async () => {
  const table = "<table><thead><tr><th>Type</th><th>Size</th></tr></thead><tbody><tr><td>int</td><td>32 <strong>bit</strong></td></tr></tbody></table>";
  const store = renderWithStore(<AfterList />, { ai_notes: [{ id: "n1", title: "Types", content: `<p>Intro</p>${table}` }] });
  await waitFor(() => expect(screen.getAllByRole("cell")).toHaveLength(2));
  expect(screen.getAllByRole("columnheader").map((one) => one.textContent)).toEqual(["Type", "Size"]);
  await new Promise((done) => setTimeout(done, 300)); // The editor saves nothing in the moment after it loaded.
  fireEvent.click(screen.getByRole("button", { name: "Heading 1" }));
  await waitFor(() => expect(store.rows("ai_notes")[0].content).toContain("<h1>"), { timeout: 4000 });
  const saved = new DOMParser().parseFromString(store.rows("ai_notes")[0].content as string, "text/html");
  expect([...saved.querySelectorAll("tr")].map((row) => [...row.children].map((one) => one.textContent))).toEqual([["Type", "Size"], ["int", "32 bit"]]);
  expect(saved.querySelector("td strong")).not.toBeNull();
});
