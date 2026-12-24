import { expect, it } from "vitest";
import { search, type Searchable } from "./search";

const data: Searchable = {
  subjects: [{ id: "s1", name: "Géométrie", teacher: "Dr. Sample" }, { id: "s2", name: "Physics", teacher: null }, { id: "s3", name: "हिन्दी", teacher: null }],
  topics: [{ id: "t1", name: "Wave optics", subject_id: "s2" }, { id: "t2", name: "Optics of lenses", subject_id: "s2" }],
  exams: [{ id: "e1", title: "Physics midterm", exam_date: "2027-03-10" }],
  assignments: [{ id: "a1", title: "Lab report", due_date: "2027-03-02" }],
  materials: [{ id: "m1", title: "Week 1", content: "Snell's law and optics", folder: "Slides", subject_id: "s2" }],
  notes: [{ id: "n1", title: "Summary of optics" }],
};
const labels = (query: string) => search(query, data).map(({ label }) => label);

it("puts titles that begin with the word first and the text of materials last", () => {
  expect(labels("optics")).toEqual(["Optics of lenses", "Wave optics", "Summary of optics", "Week 1"]);
});
it("needs every word, in the title or in what stands below it", () => {
  expect(labels("physics optics")).toEqual(["Wave optics", "Optics of lenses", "Week 1"]);
  expect(labels("physics midterm chemistry")).toEqual([]);
  expect(search("mar 2027 physics", data)).toEqual([{ id: "e1", label: "Physics midterm", detail: "Exam, 10 Mar 2027", to: "/exams" }]);
});
it("ignores accents and capitals, but keeps the signs of other scripts", () => {
  expect(labels("geometrie")).toEqual(["Géométrie"]);
  expect(labels("हिन्दी")).toEqual(["हिन्दी"]);
  expect(labels("हनद")).toEqual([]);
});
it("shows nothing for an empty query", () => expect(labels("  ")).toEqual([]));
