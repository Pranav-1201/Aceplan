import { expect, it } from "vitest";
import { byTitle, readTags, saveName, tagProblem, viewerFor } from "./materials";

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

it("puts titles in order, with numbers by their size", () => {
  const titles = ["Week 10", "Notes, 18_04_Lab.docx", "week 2", "Notes, 18_03_Hosting.docx", "Notes, 18_10_More.docx"];
  expect(titles.map((title) => ({ title })).sort(byTitle).map(({ title }) => title))
    .toEqual(["Notes, 18_03_Hosting.docx", "Notes, 18_04_Lab.docx", "Notes, 18_10_More.docx", "week 2", "Week 10"]);
});

it("names only the files that a browser cannot show, with their ending once", () => {
  expect(saveName("Notes, 18_01_Work.docx", "u1/1.docx")).toBe("Notes, 18_01_Work.docx");
  expect(saveName("Lab.DOCX", "u1/1.docx")).toBe("Lab.DOCX");
  expect(saveName("Chapter 1", "u1/1.pptx")).toBe("Chapter 1.pptx");
  expect(["pdf", "mp4", "mp3", "txt", "png"].map((ending) => saveName("Lecture", `u1/1.${ending}`))).toEqual([null, null, null, null, null]);
});
