import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithStore } from "@/test/renderWithStore";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { Materials } from "./Materials";

afterEach(cleanup);

it("lists the files of one upload by title", async () => {
  // Files added together get the same time, so without a sort by title their order would be random.
  const added = (id: string, title: string) => ({ id, title, type: "notes", subject_id: "s1", created_at: "2026-12-27T10:00:00Z" });
  renderWithStore(<Materials subjectId="s1" />, {
    study_materials: [added("a", "Notes, 2_Lab.docx"), added("b", "Notes, 10_Summary.docx"), added("c", "Notes, 1_Start.docx")],
  });
  const names = (await screen.findAllByRole("button", { name: /^Edit Notes/ })).map((button) => button.getAttribute("aria-label"));
  expect(names).toEqual(["Edit Notes, 1_Start.docx", "Edit Notes, 2_Lab.docx", "Edit Notes, 10_Summary.docx"]);
});
