import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Roadmap B7: a certificate row stores the file's private path, and certificate and material cards
// open files through the expiring-link helper (tested on its own in src/lib/privateFiles.test.ts).
// Resume and avatar uploads are covered in src/pages/Profile.files.test.tsx.

const h = vi.hoisted(() => ({
  bucket: vi.fn(),
  upload: vi.fn(),
  insert: vi.fn(),
  open: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: { from: (b: string) => (h.bucket(b), { upload: h.upload }) },
    from: () => ({ insert: h.insert }),
  },
}));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/lib/privateFiles", async (original) => ({
  ...(await original<typeof import("@/lib/privateFiles")>()),
  openPrivateFile: h.open,
}));

import { AddCertificateDialog } from "./AddCertificateDialog";
import { CertificateCard } from "./CertificateCard";
import MaterialCard from "./MaterialCard";

const fillAndSubmit = (file?: File) => {
  render(<AddCertificateDialog open onOpenChange={() => {}} onCertificateAdded={() => {}} userId="u1" />);
  fireEvent.change(screen.getByLabelText(/Certificate Title/), { target: { value: "Cloud" } });
  fireEvent.change(screen.getByLabelText(/Issuing Organization/), { target: { value: "Org" } });
  fireEvent.change(screen.getByLabelText(/Issue Date/), { target: { value: "2026-01-02" } });
  if (file) fireEvent.change(screen.getByLabelText(/Certificate File/), { target: { files: [file] } });
  fireEvent.submit(screen.getByLabelText(/Certificate Title/).closest("form")!);
};

beforeEach(() => {
  h.upload.mockResolvedValue({ error: null });
  h.insert.mockResolvedValue({ error: null });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("certificate files", () => {
  it("stores the uploaded file's path in the student's own folder, not a URL", async () => {
    fillAndSubmit(new File(["x"], "aws.pdf", { type: "application/pdf" }));
    await waitFor(() => expect(h.insert).toHaveBeenCalledTimes(1));
    expect(h.bucket).toHaveBeenCalledWith("study-materials");
    const uploadedTo = h.upload.mock.calls[0][0];
    expect(uploadedTo).toMatch(/^u1\/certificates\/\d+\.pdf$/);
    expect(h.insert.mock.calls[0][0].file_url).toBe(uploadedTo);
  });

  it("stores no path when no file is attached", async () => {
    fillAndSubmit();
    await waitFor(() => expect(h.insert).toHaveBeenCalledTimes(1));
    expect(h.upload).not.toHaveBeenCalled();
    expect(h.insert.mock.calls[0][0].file_url).toBeNull();
  });

  it("opens the stored path through the expiring-link helper", () => {
    render(
      <CertificateCard
        certificate={{ id: "c1", title: "Cloud", issuing_organization: "Org", issue_date: "2026-01-02", file_url: "u1/certificates/1.pdf" }}
        onDelete={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open certificate" }));
    expect(h.open).toHaveBeenCalledWith("u1/certificates/1.pdf");
  });
});

describe("study material files", () => {
  it("opens through the same helper, with the longer link that video needs", () => {
    render(
      <MaterialCard
        material={{ id: "m1", title: "Lecture", type: "video", url: "u1/1_0.mp4", content: null, folder: null, topic_id: null, subject_id: "s1", user_id: "u1", created_at: "", updated_at: "" }}
        onUpdate={() => {}}
        getTypeIcon={() => null}
      />,
    );
    fireEvent.click(screen.getByText("View File"));
    expect(h.open).toHaveBeenCalledWith("u1/1_0.mp4", 3600);
  });
});
