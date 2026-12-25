import { describe, expect, it } from "vitest";
import { dueCards, review, type Schedule } from "./flashcards";

// Expected numbers worked out by hand from the published rules of SM-2:
// https://www.gwern.net/docs/www/www.supermemo.com/89c4aa4e8e1fada3b52b9f6ceccda5a327f56037.html
const NEW: Schedule = { ease: 2.5, interval_days: 0, repetitions: 0 };
const run = (qualities: number[], start = NEW) => {
  let card = start;
  return qualities.map((quality) => (card = review(card, quality, "2027-01-01")).interval_days);
};

describe("review", () => {
  it("follows 1, 6 and then the interval times the ease", () => {
    expect(run([4, 4, 4, 4, 4])).toEqual([1, 6, 15, 38, 95]); // 37.5 is rounded up.
  });
  it("changes the ease by the published formula", () => {
    const ease = (quality: number) => review(NEW, quality, "2027-01-01").ease;
    expect([ease(5), ease(4), ease(3)]).toEqual([2.6, 2.5, 2.36]);
    expect(run([5, 5, 5])).toEqual([1, 6, 17]); // The ease is 2.8 by then: 16.8.
  });
  it("starts again after a failure and keeps the ease", () => {
    const known = { ease: 2.2, interval_days: 40, repetitions: 5 };
    expect(review(known, 1, "2027-01-01")).toEqual({ ease: 2.2, interval_days: 1, repetitions: 0, due: "2027-01-02" });
    expect(run([1, 4, 4, 4], known)).toEqual([1, 1, 6, 14]); // 13.2
  });
  it("never lets the ease go below 1.3", () => {
    expect(review({ ease: 1.35, interval_days: 10, repetitions: 4 }, 3, "2027-01-01")).toMatchObject({ ease: 1.3, interval_days: 13 });
  });
  it("counts the due day in calendar days", () => {
    expect(review({ ease: 2.5, interval_days: 1, repetitions: 1 }, 4, "2027-02-25").due).toBe("2027-03-03");
  });
});

it("offers what is due, the oldest first", () => {
  const card = (id: string, due: string) => ({ id, due, created_at: "" });
  expect(dueCards([card("b", "2027-01-05"), card("c", "2027-01-06"), card("a", "2027-01-01")], "2027-01-05").map(({ id }) => id)).toEqual(["a", "b"]);
});
