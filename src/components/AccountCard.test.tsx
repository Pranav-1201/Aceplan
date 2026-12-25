import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithStore } from "@/test/renderWithStore";

const h = vi.hoisted(() => ({ invoke: vi.fn(), signOut: vi.fn(), download: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: h.rpc, functions: { invoke: h.invoke }, auth: { signOut: h.signOut } },
}));
vi.mock("@/lib/download", () => ({ downloadText: h.download }));

import { AccountCard } from "./AccountCard";

const confirmWith = (word: string) => {
  fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: word } });
  fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.signOut.mockResolvedValue({ error: null });
  h.rpc.mockResolvedValue({ data: 1_200_000, error: null });
});

describe("AccountCard", () => {
  it("says how much space the files take", async () => {
    renderWithStore(<AccountCard />);
    expect(await screen.findByText("Your files use 2 of 100 MB.")).toBeInTheDocument();
    expect(h.rpc).toHaveBeenCalledWith("storage_used");
  });

  it("puts the rows of every table in the file", async () => {
    renderWithStore(<AccountCard />, { subjects: [{ id: "s1", name: "Physics" }], qualifications: [{ id: "q1", title: "Class 10" }] });
    fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
    await waitFor(() => expect(h.download).toHaveBeenCalled());
    const file = JSON.parse(h.download.mock.calls[0][1]);
    expect(file.subjects[0].name).toBe("Physics");
    expect(file.qualifications[0].title).toBe("Class 10");
    expect(file.exams).toEqual([]);
  });

  it("deletes nothing until the word is typed", async () => {
    renderWithStore(<AccountCard />);
    confirmWith("yes");
    expect(await screen.findByRole("alert")).toHaveTextContent("Type delete to confirm");
    expect(h.invoke).not.toHaveBeenCalled();
  });

  it("deletes the account and then forgets the session", async () => {
    h.invoke.mockResolvedValue({ data: { deleted: true }, error: null });
    renderWithStore(<AccountCard />);
    confirmWith("Delete ");
    await waitFor(() => expect(h.signOut).toHaveBeenCalledWith({ scope: "local" }));
    expect(h.invoke).toHaveBeenCalledWith("delete-account", { method: "POST" });
  });

  it("keeps the student signed in when it fails", async () => {
    h.invoke.mockResolvedValue({ data: null, error: new Error("500") });
    renderWithStore(<AccountCard />);
    confirmWith("delete");
    await waitFor(() => expect(console.error).toHaveBeenCalled());
    expect(h.signOut).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
