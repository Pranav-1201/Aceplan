import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decimal, formatTime, localeFor, shortDate, fullDate } from "./format";

describe("localeFor", () => {
  it("takes the region of the student, whatever the language", () => {
    expect(localeFor(["hi-IN", "en-US"])).toBe("en-IN");
    expect(localeFor(["en", "en-US"])).toBe("en-US");
    expect(localeFor(["zh-Hant-TW"])).toBe("en-TW");
  });
  it("falls back to day before month", () => {
    expect(localeFor(["en"])).toBe("en-GB");
    expect(localeFor(["not a tag!"])).toBe("en-GB");
    expect(localeFor(undefined)).toBe("en-GB");
  });
});

it("shows a calendar day as that day in every time zone", () => {
  // src/test/setup.ts sets the region to the United Kingdom.
  expect(shortDate("2027-03-05")).toBe("5 Mar");
  expect(fullDate("2027-01-01")).toBe("1 Jan 2027");
});

it("keeps the places of a number and reads both clocks", () => {
  expect(decimal(8.5, 2)).toBe("8.50");
  expect(formatTime("13:05:00", "12")).toBe("1:05 PM");
  expect(formatTime("00:15", "12")).toBe("12:15 AM");
  expect(formatTime("09:00:00", "24")).toBe("09:00");
});

// Roadmap F24: otherwise the next screen brings its own order of day and month.
it("is the only file that turns dates and numbers into text", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((name) => name.replace(/\\/g, "/"))
    .filter((name) => /\.tsx?$/.test(name) && !/\.test\.|^components\/ui\/|^lib\/format\.ts$/.test(name));
  const own = files.filter((name) => /from "date-fns|\.toFixed\(|\.toLocale(Date|Time)?String\(|new Intl\.(Date|Number)/.test(readFileSync(`src/${name}`, "utf8")));
  expect(files.length).toBeGreaterThan(100);
  expect(own).toEqual([]);
});
