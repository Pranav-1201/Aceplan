import { describe, expect, it } from "vitest";
import { matchSubject } from "./matchSubject";

const subjects = ["Computer Networks", "Data Structures", "Physics", "Physical Education", "C"].map((name) => ({ name }));
const match = (name: string) => matchSubject(name, subjects)?.name;

describe("matchSubject", () => {
  it.each([
    ["physics", "Physics"], ["CN", "Computer Networks"], ["Computer", "Computer Networks"],
    ["Data Struct", "Data Structures"], ["PE", "Physical Education"], ["C", "C"],
  ])("finds %s", (name, found) => expect(match(name)).toBe(found));

  it.each(["Chemistry", "Networks and Society", "", "Economics"])("leaves %s as a new subject", (name) => expect(match(name)).toBeUndefined());
});
