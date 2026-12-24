import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithStore } from "@/test/renderWithStore";

// Roadmap B7, on the profile page: a resume goes to the private bucket and only its path is saved;
// a profile picture goes to the public avatar bucket and its address is saved.

const h = vi.hoisted(() => ({ upload: vi.fn(), remove: vi.fn(), open: vi.fn(), toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string) => (h.upload(bucket, path), { error: null }),
        remove: async (paths: string[]) => (h.remove(bucket, paths), { error: null }),
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://public.test/${bucket}/${path}` } }),
      }),
    },
  },
}));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/lib/privateFiles", async (original) => ({
  ...(await original<typeof import("@/lib/privateFiles")>()),
  openPrivateFile: h.open,
}));
// The real editor draws on a canvas, which jsdom does not have. This one only hands back a picture.
vi.mock("@/components/AvatarEditorDialog", () => ({
  AvatarEditorDialog: ({ onSave }: { onSave: (b: Blob) => void }) => (
    <button onClick={() => onSave(new Blob(["x"], { type: "image/jpeg" }))}>save avatar</button>
  ),
}));

import Profile from "./Profile";

const openPage = async (resume_url: string | null = null) => {
  const store = renderWithStore(<Profile />, { profiles: [{ id: "u1", full_name: "Asha", email: "a@example.test", username: null, resume_url }] });
  await screen.findByText("Resume");
  return store;
};

// jsdom has no ResizeObserver; some controls only need it to exist.
beforeEach(() => vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("profile files", () => {
  it("uploads a resume to the private bucket and saves its path, not a URL", async () => {
    const store = await openPage();
    fireEvent.change(screen.getByLabelText("Upload resume"), {
      target: { files: [new File(["%PDF-1.7"], "cv.pdf", { type: "application/pdf" })] },
    });
    // The page can open the new file at once, without a reload.
    fireEvent.click(await screen.findByRole("button", { name: "Open resume" }));
    const [bucket, path] = h.upload.mock.calls[0];
    expect(bucket).toBe("study-materials");
    expect(path).toMatch(/^u1\/[0-9a-f-]{36}\.pdf$/);
    expect(store.rows("profiles")[0].resume_url).toBe(path);
    expect(h.open).toHaveBeenCalledWith(path);
    expect(h.remove).not.toHaveBeenCalled();
  });

  it("deletes the resume that a new one replaces", async () => {
    await openPage("u1/resume.docx");
    fireEvent.change(screen.getByLabelText("Replace"), { target: { files: [new File(["%PDF-1.7"], "cv.pdf")] } });
    await waitFor(() => expect(h.remove).toHaveBeenCalledWith("study-materials", ["u1/resume.docx"]));
  });

  it("opens a resume saved earlier through the expiring-link helper", async () => {
    await openPage("u1/resume.docx");
    fireEvent.click(screen.getByRole("button", { name: "Open resume" }));
    expect(h.open).toHaveBeenCalledWith("u1/resume.docx");
  });

  it("uploads a picture to the public avatar bucket and saves its address", async () => {
    const store = await openPage();
    fireEvent.click(screen.getByText("save avatar"));
    await waitFor(() => expect(store.rows("profiles")[0].avatar_url).toMatch(/^https:\/\/public\.test\/avatars\/u1\/avatar\.jpg\?v=\d+$/));
    expect(h.upload.mock.calls).toEqual([["avatars", "u1/avatar.jpg"]]);
  });
});

describe("profile settings", () => {
  it("saves study hours, the weekly goal and the birthday", async () => {
    const store = await openPage();
    fireEvent.change(screen.getByLabelText("Sunday"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Monday"), { target: { value: "1,5" } });
    fireEvent.change(screen.getByLabelText(/Weekly goal/), { target: { value: "10" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[1]);
    await waitFor(() => expect(store.rows("profiles")[0].weekly_goal_minutes).toBe(600));
    expect(store.rows("profiles")[0].study_minutes).toEqual([0, 90, 120, 120, 120, 120, 120]);

    fireEvent.change(screen.getByLabelText("Birthday"), { target: { value: "2005-05-05" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]);
    await waitFor(() => expect(store.rows("profiles")[0].birthday).toBe("2005-05-05"));
    // An empty nickname is nothing, not a nickname that two students share.
    expect(store.rows("profiles")[0].username).toBeNull();
  });

  it("points at the field with a wrong number and saves nothing", async () => {
    const store = await openPage();
    fireEvent.change(screen.getByLabelText("Friday"), { target: { value: "25" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[1]);
    expect(await screen.findByText("Enter a number from 0 to 24")).toBeTruthy();
    expect(store.rows("profiles")[0].study_minutes).toEqual(Array(7).fill(120));
  });
});
