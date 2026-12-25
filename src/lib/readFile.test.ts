// @vitest-environment node
import JSZip from "jszip";
import { expect, it, vi } from "vitest";
import { samplePdf } from "@/test/samplePdf";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
// In the browser this is the address of the worker; e2e/journeys.spec.ts covers that.
vi.mock("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url", () => ({ default: "pdfjs-dist/legacy/build/pdf.worker.min.mjs" }));
import { isReadable, readPages } from "@/lib/readFile";

const read = (name: string, ...parts: BlobPart[]) => readPages(new Blob(parts), name);
const word = async (text: string) => {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file("_rels/.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file("word/document.xml", `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`);
  return zip.generateAsync({ type: "arraybuffer" });
};

it("reads a PDF page by page", async () => {
  expect(await read("notes.pdf", samplePdf(["Vectors have a direction", "", "Matrices have rows"]))).toEqual(["Vectors have a direction", "", "Matrices have rows"]);
});

it("reads Word and text files", async () => {
  expect(await read("Essay.DOCX", await word("Inflation is a rise in prices"))).toEqual(["Inflation is a rise in prices"]);
  expect(await read("a.md", "# Title")).toEqual(["# Title"]);
});

it("says why a file cannot be read", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(read("scan.pdf", samplePdf(["", ""]))).rejects.toThrow("scan.pdf holds only pictures of text");
  await expect(read("broken.pdf", "not a PDF")).rejects.toThrow("broken.pdf could not be read");
  await expect(read("broken.docx", "not a zip")).rejects.toThrow("broken.docx could not be read");
  await expect(read("empty.docx", await word(""))).rejects.toThrow("empty.docx holds no text");
  await expect(read("binary.txt", new Uint8Array([0, 1, 2, 3]))).rejects.toThrow("binary.txt holds no text");
  await expect(read("slides.pptx", "x")).rejects.toThrow("only PDF, Word (.docx) and text files");
  vi.doMock("@/lib/readPdf", () => ({ readPdf: () => Promise.reject(Object.assign(new Error("No password given"), { name: "PasswordException" })) }));
  vi.resetModules();
  const fresh = await import("@/lib/readFile");
  await expect(fresh.readPages(new Blob(["x"]), "secret.pdf")).rejects.toThrow("secret.pdf is protected with a password");
  log.mockRestore();
});

it("knows the files by their ending", () => {
  expect(["a.pdf", "u1/x.docx", "a.txt", "a.doc", "a.pptx", "a.constructor", "pdf"].map(isReadable)).toEqual([true, true, true, false, false, false, false]);
});
