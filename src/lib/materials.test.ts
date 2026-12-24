import { expect, it } from "vitest";
import { readTags, tagProblem, viewerFor } from "./materials";

it("reads tags, each once", () => {
  expect(readTags(" Lab, formula sheet ,, lab,")).toEqual(["Lab", "formula sheet"]);
  expect(readTags("  ")).toEqual([]);
});

it("refuses what the database would refuse", () => {
  expect(tagProblem("a, b")).toBeNull();
  expect(tagProblem("x".repeat(41))).toMatch(/40 characters/);
  expect(tagProblem(Array.from({ length: 21 }, (_, i) => `t${i}`).join(","))).toMatch(/20 tags/);
});

it("knows what can be shown in the app", () => {
  expect(viewerFor("u1/a.PDF")).toEqual({ kind: "pdf", type: "application/pdf" });
  expect([viewerFor("u1/a.docx"), viewerFor("u1/a.constructor"), viewerFor("u1/a")]).toEqual([null, null, null]);
});
