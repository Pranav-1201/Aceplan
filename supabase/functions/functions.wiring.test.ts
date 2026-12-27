import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Roadmap B23 (findings S14 and C15). The edge functions cannot run here (no Deno, no project), so
// these tests read their SOURCE and fail if a floating import comes back, if a function goes back
// to the old std library, or if the timetable upload goes back to labelling every image as JPEG.
// They check wiring only; behaviour of the helpers is tested in http.test.ts.

// vitest runs from the repository root (see vitest.config.ts).
const root = resolve(process.cwd(), "supabase/functions");
const read = (relative: string) => readFileSync(join(root, relative), "utf8");

const functionDirs = readdirSync(root).filter(
  (name) => !name.startsWith("_") && statSync(join(root, name)).isDirectory(),
);
const sharedFiles = readdirSync(join(root, "_shared"))
  .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
  .map((file) => `_shared/${file}`);
const sources = [...functionDirs.map((dir) => `${dir}/index.ts`), ...sharedFiles];

describe("the scan itself", () => {
  it("finds all seven functions, so an empty scan cannot pass silently", () => {
    expect(functionDirs.sort()).toEqual([
      "delete-account",
      "draft-flashcards",
      "generate-ai-notes",
      "generate-ai-quiz",
      "grade-ai-quiz",
      "parse-timetable",
      "refine-ai-notes",
    ]);
  });
});

describe("serving (S14)", () => {
  it.each(functionDirs)("%s serves with Deno.serve and imports no std library", (dir) => {
    const source = read(`${dir}/index.ts`);
    expect(source).toContain("Deno.serve(");
    expect(source).not.toMatch(/deno\.land\/std/);
  });
});

describe("public key", () => {
  it("is chosen in one place, so no function depends on the old anon key alone", () => {
    const readers = sources.filter((file) => read(file).includes("SUPABASE_ANON_KEY"));
    expect(readers).toEqual(["_shared/auth.ts"]);
    expect(read("_shared/auth.ts")).toContain('apiKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")');
  });
});

describe("the secret key", () => {
  it("is read in one place and used by one function", () => {
    expect(sources.filter((file) => /SECRET_KEY|SERVICE_ROLE/.test(read(file)))).toEqual(["_shared/auth.ts"]);
    expect(sources.filter((file) => read(file).includes("adminClient"))).toEqual(["delete-account/index.ts", "_shared/auth.ts"]);
  });

  it("deletes the account in the token, after its files, and reads nothing from the request", () => {
    const source = read("delete-account/index.ts");
    expect(source).toContain("deleteUser(user.id)");
    expect(source).not.toMatch(/req\.(json|text|formData|body|url)/);
    expect(source.indexOf("requireUser(req)")).toBeLessThan(source.indexOf("emptyFolder(client"));
    expect(source.lastIndexOf("emptyFolder(client")).toBeLessThan(source.indexOf("deleteUser("));
  });
});

describe("remote imports (S14)", () => {
  const imports = sources.flatMap((file) =>
    [...read(file).matchAll(/from\s+"(https?:\/\/[^"]+)"/g)].map((match) => ({ file, url: match[1] })),
  );

  it("finds at least one remote import, so an empty scan cannot pass silently", () => {
    expect(imports.length).toBeGreaterThanOrEqual(1);
  });

  it("pins every remote import to an exact version", () => {
    const floating = imports.filter(({ url }) => !/@\d+\.\d+\.\d+(\/|$)/.test(url));
    expect(floating).toEqual([]);
  });

  it("uses the versions the app is installed and tested with", () => {
    const version = (name: string) =>
      JSON.parse(readFileSync(resolve(process.cwd(), `node_modules/${name}/package.json`), "utf8")).version;
    expect([...new Set(imports.map(({ url }) => url))].sort()).toEqual([
      `https://esm.sh/@supabase/supabase-js@${version("@supabase/supabase-js")}`,
      `https://esm.sh/zod@${version("zod")}/v4`,
    ]);
  });
});

describe("timetable image type (C15)", () => {
  const source = read("parse-timetable/index.ts");

  it("validates the type it is sent and builds the data URL from it", () => {
    expect(source).toContain("parseImageType(");
    expect(source).toContain("data:${imageType};base64,");
  });

  it("refuses an upload whose type is not on the list, with a 400", () => {
    expect(source).toMatch(/if \(!imageType\) throw new Refusal\(400,/);
  });

  it("no longer labels every image as JPEG", () => {
    expect(source).not.toMatch(/data:image\/jpeg/);
  });

  it("is sent the real type by the upload dialog", () => {
    const dialog = readFileSync(resolve(process.cwd(), "src/components/UploadTimetableDialog.tsx"), "utf8");
    expect(dialog).toMatch(/imageType:\s*photo\.type/);
  });

  it("only offers the file types the function accepts", () => {
    const dialog = readFileSync(resolve(process.cwd(), "src/components/UploadTimetableDialog.tsx"), "utf8");
    expect(dialog).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(dialog).not.toContain('accept="image/*"');
  });
});
