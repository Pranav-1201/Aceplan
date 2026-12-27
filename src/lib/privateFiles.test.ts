import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Roadmap B7: personal files open only through links that expire.

const h = vi.hoisted(() => ({
  from: vi.fn(),
  createSignedUrl: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: h.from } } }));
vi.mock("sonner", () => ({ toast: { error: h.toastError } }));

import { openPrivateFile, uploadPrivateFile } from "./privateFiles";
import { UploadRefused } from "./uploads";

const makeTab = () => ({ opener: "app" as unknown, location: { replace: vi.fn() }, close: vi.fn() });

beforeEach(() => {
  h.from.mockReturnValue({ createSignedUrl: h.createSignedUrl });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("openPrivateFile", () => {
  it("sends the new tab to a five-minute link from the private bucket", async () => {
    const tab = makeTab();
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    h.createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://signed.test/x" }, error: null });

    await openPrivateFile("u1/resume.pdf");

    expect(h.from).toHaveBeenCalledWith("study-materials");
    expect(h.createSignedUrl).toHaveBeenCalledWith("u1/resume.pdf", 300);
    expect(tab.location.replace).toHaveBeenCalledWith("https://signed.test/x");
    expect(tab.close).not.toHaveBeenCalled();
    expect(h.toastError).not.toHaveBeenCalled();
  });

  it("uses the caller's expiry when one is given", async () => {
    vi.spyOn(window, "open").mockReturnValue(makeTab() as unknown as Window);
    h.createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://signed.test/x" }, error: null });
    await openPrivateFile("u1/lecture.mp4", 3600);
    expect(h.createSignedUrl).toHaveBeenCalledWith("u1/lecture.mp4", 3600);
  });

  it("saves under the given name, whatever signs are in it", async () => {
    const tab = makeTab();
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    h.createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://signed.test/x?token=t" }, error: null });
    await openPrivateFile("u1/1.docx", 3600, "C# & C++ 100%.docx");
    const query = new URL(tab.location.replace.mock.calls[0][0]).searchParams;
    expect([query.get("token"), query.get("download")]).toEqual(["t", "C# & C++ 100%.docx"]);
  });

  it("opens the tab before asking for the link, and cuts its handle on the app", async () => {
    const tab = makeTab();
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    // Never resolves: everything asserted here must have happened inside the click itself.
    h.createSignedUrl.mockReturnValue(new Promise(() => {}));
    void openPrivateFile("u1/resume.pdf");
    expect(open).toHaveBeenCalledWith("", "_blank");
    expect(open.mock.invocationCallOrder[0]).toBeLessThan(h.createSignedUrl.mock.invocationCallOrder[0]);
    expect(tab.opener).toBeNull();
  });

  it.each([
    ["the link is refused", () => h.createSignedUrl.mockResolvedValue({ data: null, error: new Error("secret detail") })],
    ["the network fails", () => h.createSignedUrl.mockRejectedValue(new Error("secret detail"))],
  ])("closes the empty tab and says so when %s", async (_name, arrange) => {
    const tab = makeTab();
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    arrange();
    await openPrivateFile("u1/resume.pdf");
    expect(tab.close).toHaveBeenCalledTimes(1);
    expect(tab.location.replace).not.toHaveBeenCalled();
    expect(h.toastError).toHaveBeenCalledTimes(1);
    expect(h.toastError.mock.calls[0][0]).not.toContain("secret detail");
    // The real cause is logged for debugging, not a follow-on error from the missing link.
    expect(String(vi.mocked(console.error).mock.calls[0][1])).toContain("secret detail");
  });

  it("explains a blocked pop-up and asks for no link", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    await openPrivateFile("u1/resume.pdf");
    expect(h.toastError.mock.calls[0][0]).toContain("pop-ups");
    expect(h.createSignedUrl).not.toHaveBeenCalled();
  });
});

describe("uploadPrivateFile", () => {
  const upload = vi.fn();
  beforeEach(() => h.from.mockReturnValue({ upload }));

  it("stores the type of the ending, whatever the browser says, under a new name", async () => {
    upload.mockResolvedValue({ error: null });
    const path = await uploadPrivateFile("u1", new File(["%PDF-1.7"], "My notes.PDF", { type: "text/html" }), "certificates/");
    expect(path).toMatch(/^u1\/certificates\/[0-9a-f-]{36}\.pdf$/);
    const [sentPath, body] = upload.mock.calls[0];
    expect(sentPath).toBe(path);
    expect(body.type).toBe("application/pdf");
    expect(body.size).toBe(8);
  });

  it("sends nothing when the file is not allowed", async () => {
    await expect(uploadPrivateFile("u1", new File(["<html>"], "a.html"))).rejects.toBeInstanceOf(UploadRefused);
    expect(upload).not.toHaveBeenCalled();
  });

  it("says when the space is full, and passes any other failure on", async () => {
    const pdf = new File(["%PDF-1.7"], "a.pdf");
    for (const message of ["new row violates row-level security policy", "The space for files is full"]) {
      upload.mockResolvedValue({ error: new Error(message) });
      await expect(uploadPrivateFile("u1", pdf)).rejects.toThrow("Your 100 MB for files are full");
    }
    upload.mockResolvedValue({ error: new Error("network down") });
    await expect(uploadPrivateFile("u1", pdf)).rejects.toThrow("network down");
  });
});

describe("source scan: only avatars may have a public URL", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    .map((f) => ({ name: f.replace(/\\/g, "/"), text: readFileSync(join("src", f), "utf8") }));

  it("finds the source files at all", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it("calls getPublicUrl once, on the avatar bucket", () => {
    const calls = files.flatMap(({ name, text }) =>
      [...text.matchAll(/\.from\(([^)]*)\)\s*\.getPublicUrl\(/g)].map((m) => `${name}: ${m[1]}`));
    expect(calls).toEqual(["lib/privateFiles.ts: AVATAR_BUCKET"]);
    // The pattern above must not miss a call written in another shape.
    const mentions = files.reduce((n, { text }) => n + text.split("getPublicUrl").length - 1, 0);
    expect(mentions).toBe(calls.length);
  });

  it("never opens a stored file column directly", () => {
    const direct = files.filter(({ text }) => /window\.open\([^)]*(resume_url|file_url)/.test(text));
    expect(direct.map((f) => f.name)).toEqual([]);
  });
});
