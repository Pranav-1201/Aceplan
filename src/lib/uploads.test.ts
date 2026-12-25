import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MATERIAL_FILES, MAX_ACCOUNT_BYTES, MAX_FILE_BYTES, STORED_TYPES, UploadRefused, checkUpload } from "./uploads";

const file = (name: string, content: BlobPart = "%PDF-1.7 text") => new File([content], name);
const bytes = (...values: number[]) => new Uint8Array(values);

describe("checkUpload", () => {
  it.each([
    ["a.pdf", "%PDF-1.7", "application/pdf"],
    ["a.pdf", "\n\n%PDF-1.4", "application/pdf"],
    ["A.JPG", bytes(0xff, 0xd8, 0xff, 0xe0), "image/jpeg"],
    ["a.png", bytes(0x89, 0x50, 0x4e, 0x47), "image/png"],
    ["a.docx", bytes(0x50, 0x4b, 0x03, 0x04), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    ["a.ppt", bytes(0xd0, 0xcf, 0x11, 0xe0), "application/vnd.ms-powerpoint"],
    ["a.mp4", "\0\0\0\x18ftypmp42", "video/mp4"],
    ["a.mp3", bytes(0xff, 0xfb, 0x90, 0x00), "audio/mpeg"],
    ["a.mp3", "ID3 tag", "audio/mpeg"],
    ["my.notes.txt", "Größe und Maß", "text/plain"],
  ])("accepts %s", async (name, content, type) => {
    expect((await checkUpload(file(name, content))).type).toBe(type);
  });

  it("does not cut a letter in half at the end of the part it reads", async () => {
    await expect(checkUpload(file("a.txt", `a${"é".repeat(600)}`))).resolves.toBeTruthy();
  });

  it.each([
    ["page.html", "<script>", "kind of file"],
    ["noending", "text", "kind of file"],
    ["a.constructor", "text", "kind of file"],
    ["a.pdf", "<html>", "not really a .pdf"],
    ["a.txt", bytes(0, 1, 2, 3, 4, 5), "not really a .txt"],
    ["a.pdf", "", "empty"],
  ])("refuses %s", async (name, content, reason) => {
    const attempt = checkUpload(file(name, content));
    await expect(attempt).rejects.toThrow(reason);
    await expect(attempt).rejects.toBeInstanceOf(UploadRefused);
  });

  it("refuses a file over the limit, and takes one exactly at it", async () => {
    const sized = (size: number) => Object.defineProperty(file("a.pdf"), "size", { value: size });
    await expect(checkUpload(sized(MAX_FILE_BYTES))).resolves.toBeTruthy();
    await expect(checkUpload(sized(MAX_FILE_BYTES + 1))).rejects.toThrow("larger than 20 MB");
  });
});

describe("the bucket", () => {
  const sql = readFileSync("supabase/migrations/20261225100000_upload_limits.sql", "utf8");

  it("has the same types and sizes", () => {
    const types = [.../allowed_mime_types = array\[([^\]]*)\]/.exec(sql)![1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
    expect(types.sort()).toEqual([...STORED_TYPES].sort());
    expect(sql).toContain(`file_size_limit = ${MAX_FILE_BYTES},`);
    expect(sql).toContain(`storage_used() < ${MAX_ACCOUNT_BYTES}`);
  });

  it("offers every kind it can store", () => {
    expect(MATERIAL_FILES).toBe(".pdf,.doc,.docx,.ppt,.pptx,.txt,.jpg,.jpeg,.png,.mp4,.mp3");
  });
});
