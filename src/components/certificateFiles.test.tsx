import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithStore } from "@/test/renderWithStore";

// Roadmap B7: a certificate row stores the file's private path, and certificates and materials open
// files through the expiring-link helper (tested on its own in src/lib/privateFiles.test.ts).
// Resume and avatar uploads are covered in src/pages/Profile.files.test.tsx.

const h = vi.hoisted(() => ({ download: vi.fn(), upload: vi.fn(), remove: vi.fn(), open: vi.fn(), toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: (bucket: string) => ({ upload: (path: string) => h.upload(bucket, path), remove: (paths: string[]) => h.remove(bucket, paths) }) } },
}));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/lib/privateFiles", async (original) => ({
  ...(await original<typeof import("@/lib/privateFiles")>()),
  openPrivateFile: h.open,
  downloadPrivateFile: h.download,
}));

import { CertificateDialog, CertificatesCard } from "./CertificatesCard";
import MaterialCard from "./MaterialCard";
import { memoryStore } from "@/data/memoryStore";

const certificate = { id: "c1", title: "Cloud", issuing_organization: "Org", issue_date: "2026-01-02", expires_on: null, file_url: "u1/certificates/1.pdf" };

const fillAndSubmit = (file?: File) => {
  fireEvent.change(screen.getByLabelText("Certificate"), { target: { value: "Cloud" } });
  fireEvent.change(screen.getByLabelText("Given by"), { target: { value: "Org" } });
  fireEvent.change(screen.getByLabelText("Issued on"), { target: { value: "2026-01-02" } });
  if (file) fireEvent.change(screen.getByLabelText("File (optional)"), { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "Add certificate" }));
};

beforeEach(() => {
  h.upload.mockResolvedValue({ error: null });
  h.remove.mockResolvedValue({ error: null });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("certificate files", () => {
  it("stores the uploaded file's path in the student's own folder, not a URL", async () => {
    const store = renderWithStore(<CertificateDialog onClose={() => {}} />);
    fillAndSubmit(new File(["%PDF-1.7"], "aws.pdf", { type: "application/pdf" }));
    await waitFor(() => expect(store.rows("certificates")).toHaveLength(1));
    const [bucket, path] = h.upload.mock.calls[0];
    expect(bucket).toBe("study-materials");
    expect(path).toMatch(/^u1\/certificates\/[0-9a-f-]{36}\.pdf$/);
    expect(store.rows("certificates")[0].file_url).toBe(path);
  });

  it("uploads nothing when no file is chosen", async () => {
    const store = renderWithStore(<CertificateDialog onClose={() => {}} />);
    fillAndSubmit();
    await waitFor(() => expect(store.rows("certificates")).toHaveLength(1));
    expect(h.upload).not.toHaveBeenCalled();
    expect(store.rows("certificates")[0].file_url ?? null).toBeNull();
  });

  it("saves nothing when the upload fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.upload.mockResolvedValue({ error: new Error("too large") });
    const store = renderWithStore(<CertificateDialog onClose={() => {}} />);
    fillAndSubmit(new File(["%PDF-1.7"], "aws.pdf"));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledTimes(1));
    expect(store.rows("certificates")).toHaveLength(0);
  });

  it("deletes the old file after a new one replaced it", async () => {
    const store = renderWithStore(<CertificatesCard />, { certificates: [certificate] });
    fireEvent.click(await screen.findByRole("button", { name: "Edit Cloud" }));
    fireEvent.change(screen.getByLabelText("Replace the file (optional)"), { target: { files: [new File(["%PDF-1.7"], "new.pdf")] } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(h.remove).toHaveBeenCalledWith("study-materials", ["u1/certificates/1.pdf"]));
    expect(store.rows("certificates")[0].file_url).toBe(h.upload.mock.calls[0][1]);
  });

  it("refuses an expiry date before the issue date", async () => {
    const store = renderWithStore(<CertificateDialog onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Expires on (optional)"), { target: { value: "2025-12-31" } });
    fillAndSubmit();
    expect(await screen.findByText("Choose a day after the issue date")).toBeTruthy();
    expect(store.rows("certificates")).toHaveLength(0);
  });

  it("opens the stored path through the expiring-link helper", async () => {
    renderWithStore(<CertificatesCard />, { certificates: [certificate] });
    fireEvent.click(await screen.findByRole("button", { name: "Open Cloud" }));
    expect(h.open).toHaveBeenCalledWith("u1/certificates/1.pdf");
  });
});

describe("study material files", () => {
  it("shows a PDF inside the app, as a PDF whatever the server calls it", async () => {
    const made: Blob[] = [];
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (blob: Blob) => `blob:${made.push(blob)}`, revokeObjectURL: vi.fn() }));
    h.download.mockResolvedValue(new Blob(["<script>"], { type: "text/html" }));
    const material = memoryStore({ study_materials: [{ id: "m1", title: "Slides", type: "pdf", url: "u1/1.pdf", subject_id: "s1", tags: ["lab"] }] }).rows("study_materials")[0];
    renderWithStore(<MaterialCard material={material} onEdit={() => {}} />);
    expect(screen.getByRole("list", { name: "Tags" })).toHaveTextContent("lab");
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    expect(await screen.findByTitle("Slides")).toHaveAttribute("src", "blob:1");
    expect(made[0].type).toBe("application/pdf");
  });

  it("opens through the same helper, with the longer link that video needs", () => {
    const material = {
      id: "m1", title: "Lecture", type: "video", url: "u1/1_0.mp4", content: null, folder: null, subject_id: "s1", topic_id: null, exam_id: null, tags: [],
      user_id: "u1", created_at: "2026-01-01", updated_at: "2026-01-01",
    };
    renderWithStore(<MaterialCard material={material} onEdit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Open file" }));
    expect(h.open).toHaveBeenCalledWith("u1/1_0.mp4", 3600);
  });

  it("saves a Word file under the title of the material", () => {
    const material = memoryStore({ study_materials: [{ id: "m1", title: "Week 3", type: "notes", url: "u1/1.docx", subject_id: "s1" }] }).rows("study_materials")[0];
    renderWithStore(<MaterialCard material={material} onEdit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Open file" }));
    expect(h.open).toHaveBeenCalledWith("u1/1.docx", 3600, "Week 3.docx");
  });
});
