import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Roadmap B7, on the profile page: a resume goes to the private bucket and only its path is saved;
// a profile picture goes to the public avatar bucket and its URL is saved.

const h = vi.hoisted(() => ({
  upload: vi.fn(),
  updateProfile: vi.fn(),
  open: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
  resumeUrl: null as string | null,
}));

vi.mock("@/integrations/supabase/client", () => {
  const session = { user: { id: "u1" } };
  // Every read ends in .eq(), .single() or .order(); the fake answers all three.
  const table = (name: string) => {
    const result = name === "profiles"
      ? { data: { id: "u1", full_name: "Asha", email: "a@example.test", resume_url: h.resumeUrl }, error: null }
      : { data: [], error: null };
    const read = { eq: () => read, single: async () => result, order: async () => result,
      then: (done: (r: typeof result) => unknown) => Promise.resolve(result).then(done) };
    return {
      select: () => read,
      update: (values: unknown) => ({ eq: async () => (h.updateProfile(values), { error: null }) }),
    };
  };
  return {
    supabase: {
      auth: {
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
        getSession: async () => ({ data: { session } }),
      },
      from: table,
      storage: {
        from: (bucket: string) => ({
          upload: async (path: string) => (h.upload(bucket, path), { error: null }),
          getPublicUrl: (path: string) => ({ data: { publicUrl: `https://public.test/${bucket}/${path}` } }),
        }),
      },
    },
  };
});
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/lib/badgeUtils", async (original) => ({
  ...(await original<typeof import("@/lib/badgeUtils")>()),
  getUserBadges: async () => [],
}));
vi.mock("@/lib/privateFiles", async (original) => ({
  ...(await original<typeof import("@/lib/privateFiles")>()),
  openPrivateFile: h.open,
}));
vi.mock("@/components/AppHeader", () => ({ default: () => null }));
// The real editor draws on a canvas, which jsdom does not have. This one only hands back a picture.
vi.mock("@/components/AvatarEditorDialog", () => ({
  AvatarEditorDialog: ({ onSave }: { onSave: (b: Blob) => void }) => (
    <button onClick={() => onSave(new Blob(["x"], { type: "image/jpeg" }))}>save avatar</button>
  ),
}));

import Profile from "./Profile";

const openPage = async () => {
  render(<MemoryRouter><Profile /></MemoryRouter>);
  await screen.findByText("Resume / CV");
};

beforeEach(() => {
  h.resumeUrl = null;
  // jsdom has no ResizeObserver; the page's radio buttons only need it to exist.
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("profile files", () => {
  it("uploads a resume to the private bucket and saves its path, not a URL", async () => {
    await openPage();
    fireEvent.change(document.getElementById("resume-upload")!, {
      target: { files: [new File(["x"], "cv.pdf", { type: "application/pdf" })] },
    });
    await waitFor(() => expect(h.updateProfile).toHaveBeenCalledTimes(1));
    expect(h.upload.mock.calls).toEqual([["study-materials", "u1/resume.pdf"]]);
    expect(h.updateProfile).toHaveBeenCalledWith({ resume_url: "u1/resume.pdf" });

    // The page can open the new file at once, without a reload.
    fireEvent.click(await screen.findByText("View"));
    expect(h.open).toHaveBeenCalledWith("u1/resume.pdf");
  });

  it("opens a resume saved earlier through the expiring-link helper", async () => {
    h.resumeUrl = "u1/resume.docx";
    await openPage();
    fireEvent.click(screen.getByText("View"));
    expect(h.open).toHaveBeenCalledWith("u1/resume.docx");
  });

  it("uploads a picture to the public avatar bucket and saves its URL", async () => {
    await openPage();
    fireEvent.click(screen.getByText("save avatar"));
    await waitFor(() => expect(h.updateProfile).toHaveBeenCalledTimes(1));
    expect(h.upload.mock.calls).toEqual([["avatars", "u1/avatar.jpg"]]);
    expect(h.updateProfile).toHaveBeenCalledWith({ avatar_url: "https://public.test/avatars/u1/avatar.jpg" });
  });
});
