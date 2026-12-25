import { expect, it } from "vitest";
import { attendanceOf, unmarkedClasses } from "./attendance";

const rows = (present: number, absent: number, cancelled = 0) => [
  ...Array(present).fill({ status: "present" }), ...Array(absent).fill({ status: "absent" }), ...Array(cancelled).fill({ status: "cancelled" }),
];

it("counts the classes that can still be missed", () => {
  // 9 of 10 at a minimum of 75%: after two more missed classes it is 9 of 12, exactly 75%.
  expect(attendanceOf(rows(9, 1, 4), 75)).toEqual({ held: 10, present: 9, percent: 90, canMiss: 2, toRecover: 0 });
});

it("warns at the minimum, before it is crossed", () => {
  expect(attendanceOf(rows(3, 1), 75)).toMatchObject({ percent: 75, canMiss: 0, toRecover: 0 });
});

it("says how to get back above it", () => {
  // 1 of 3; two of the next two give 3 of 5, three of three give 4 of 6, and five give 6 of 8.
  expect(attendanceOf(rows(1, 2), 75)).toMatchObject({ canMiss: 0, toRecover: 5 });
});

it("handles a minimum of 100, and no class yet", () => {
  expect(attendanceOf(rows(4, 0), 100)).toMatchObject({ canMiss: 0, toRecover: 0 });
  expect(attendanceOf(rows(4, 1), 100)).toMatchObject({ canMiss: 0, toRecover: null });
  expect(attendanceOf(rows(0, 0, 2), 75)).toEqual({ held: 0, present: 0, percent: null, canMiss: 0, toRecover: 0 });
});

it("agrees with trying it out, for every small case", () => {
  for (let minimum = 1; minimum <= 100; minimum++) for (let present = 0; present < 8; present++) for (let absent = 0; absent < 8; absent++) {
    const { held, canMiss, toRecover } = attendanceOf(rows(present, absent), minimum);
    const fine = (p: number, h: number) => 100 * p >= minimum * h;
    if (held === 0) continue;
    if (fine(present, held)) expect([fine(present, held + canMiss), fine(present, held + canMiss + 1)]).toEqual([true, false]);
    else if (toRecover !== null) expect([fine(present + toRecover, held + toRecover), fine(present + toRecover - 1, held + toRecover - 1)]).toEqual([true, false]);
  }
});

it("asks about the classes of the last six days that were in the timetable then", () => {
  // Today is Wednesday 6 January 2027.
  const period = (id: string, day_of_week: number, created_at = "2026-12-01T00:00:00Z") => ({ id, subject_id: "s", day_of_week, start_time: "09:00", created_at });
  const periods = [period("monday", 1), period("tuesday", 2), period("wednesday", 3), period("new", 1, "2027-01-05T12:00:00Z")];
  const found = unmarkedClasses(periods, [{ period_id: "tuesday", date: "2027-01-05" }], "2027-01-06");
  expect(found.map(({ period: { id }, date }) => [id, date])).toEqual([["monday", "2027-01-04"]]);
});
