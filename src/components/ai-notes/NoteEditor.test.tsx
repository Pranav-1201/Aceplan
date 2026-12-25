import { useLayoutEffect } from "react";
import { screen, waitFor } from "@testing-library/react";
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
