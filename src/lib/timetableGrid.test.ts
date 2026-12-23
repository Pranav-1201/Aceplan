// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hourRange, placeDay } from "./timetableGrid";

const period = (start_time: string, end_time: string) => ({ start_time, end_time });

describe("timetable grid", () => {
  it("draws every class and at least six hours", () => {
    expect(hourRange([])).toEqual({ first: 9, last: 17 });
    expect(hourRange([period("09:15:00", "10:05:00"), period("14:00", "17:30")])).toEqual({ first: 9, last: 18 });
    expect(hourRange([period("10:00", "11:00")])).toEqual({ first: 10, last: 16 });
    expect(hourRange([period("22:00", "23:30")])).toEqual({ first: 18, last: 24 });
  });

  it("makes height and position proportional to time", () => {
    const [a, b] = placeDay([period("11:30", "13:00"), period("09:00", "10:00")], 9, 19);
    expect([a.top, a.height]).toEqual([0, 10]);
    expect([b.top, b.height]).toEqual([25, 15]);
  });

  it("puts overlapping classes side by side and leaves the others at full width", () => {
    const placed = placeDay([period("09:00", "11:00"), period("10:00", "12:00"), period("11:00", "12:00"), period("13:00", "14:00")], 9, 15);
    expect(placed.map(({ lane, lanes }) => [lane, lanes])).toEqual([[0, 2], [1, 2], [0, 2], [0, 1]]);
  });

  it("treats classes that only touch as separate", () => {
    const placed = placeDay([period("09:00", "10:00"), period("10:00", "11:00")], 9, 15);
    expect(placed.map(({ lanes }) => lanes)).toEqual([1, 1]);
  });

  it("still shows a class whose end is not after its start", () => {
    expect(placeDay([period("10:00", "10:00")], 10, 16)[0].height).toBeCloseTo((30 / 360) * 100);
  });
});
