// @vitest-environment node
import { describe, expect, it } from "vitest";
import { emptyFolder, type Bucket } from "./accountFiles";

// Behaves like Supabase Storage: lists one level, folders without an id, and never more than the limit.
function bucketWith(paths: string[], { stuck = false } = {}) {
  const files = new Set(paths);
  const bucket: Bucket = {
    list: async (folder, { limit }) => {
      const names = new Map<string, string | null>();
      for (const path of files) {
        if (!path.startsWith(`${folder}/`)) continue;
        const [name, ...deeper] = path.slice(folder.length + 1).split("/");
        names.set(name, deeper.length > 0 ? null : path);
      }
      return { data: [...names].map(([name, id]) => ({ name, id })).slice(0, limit), error: null };
    },
    remove: async (gone) => {
      if (!stuck) gone.forEach((path) => files.delete(path));
      return { error: null };
    },
  };
  return { bucket, files };
}

describe("emptyFolder", () => {
  it("deletes files at every level and leaves other accounts alone", async () => {
    const { bucket, files } = bucketWith(["a/1.pdf", "a/certificates/2.pdf", "a/x/y/3.png", "ab/4.pdf", "b/5.pdf"]);
    await emptyFolder(bucket, "a");
    expect([...files]).toEqual(["ab/4.pdf", "b/5.pdf"]);
  });

  it("goes on after the first page", async () => {
    const { bucket, files } = bucketWith(Array.from({ length: 250 }, (_, i) => `a/${i}.pdf`));
    await emptyFolder(bucket, "a");
    expect(files.size).toBe(0);
  });

  it("is fine with an account without files", async () => {
    await expect(emptyFolder(bucketWith([]).bucket, "a")).resolves.toBeUndefined();
  });

  it("fails when files stay, although no error was reported", async () => {
    await expect(emptyFolder(bucketWith(["a/1.pdf"], { stuck: true }).bucket, "a")).rejects.toThrow("could not be deleted");
  });

  it("fails when listing or deleting fails", async () => {
    const { bucket } = bucketWith(["a/1.pdf"]);
    const error = new Error("storage is down");
    await expect(emptyFolder({ ...bucket, list: async () => ({ data: null, error }) }, "a")).rejects.toThrow(error);
    await expect(emptyFolder({ ...bucket, remove: async () => ({ error }) }, "a")).rejects.toThrow(error);
  });
});
