import { describe, expect, it } from "vitest";
import { inScale, neededForTarget, neededNextTerm, overall, showGrade, subjectGrade } from "./grades";

const part = (score: number | null, max_score: number, weight: number | null) => ({ score, max_score, weight });

describe("a subject's grade", () => {
  // Midterm 24 of 30, worth 30. Homework 45 of 50, worth 20. Final not written yet, worth 50.
  const parts = [part(24, 30, 30), part(45, 50, 20), part(null, 100, 50)];

  it("averages the marks so far by weight", () => {
    // 0.8 x 30 + 0.9 x 20 = 42 of 50 points = 84%
    expect(subjectGrade(parts)).toEqual({ soFar: expect.closeTo(84), weights: 100, open: 50 });
    expect([inScale(84, "percent"), inScale(84, "ten"), inScale(84, "four"), inScale(84, "letter")]).toEqual(["84.0%", "8.40", "3.0", "B"]);
  });

  it("answers what the final needs", () => {
    // Percent: 90 needs (90 - 42) / 50 = 96%. Ten points: 8.0 is 80%, (80 - 42) / 50 = 76%. An A- from 90%: 96%.
    expect(neededForTarget(parts, 90)).toBeCloseTo(96);
    expect(neededForTarget(parts, 80)).toBeCloseTo(76);
    expect(neededForTarget(parts, 95)).toBeGreaterThan(100);
    expect(neededForTarget(parts, 40)).toBeLessThan(0);
  });

  it("has no answer when everything is marked, and ignores parts without a weight", () => {
    expect(neededForTarget([part(8, 10, 100)], 90)).toBeNull();
    expect(subjectGrade([part(5, 10, null)])).toEqual({ soFar: null, weights: 0, open: 0 });
  });

  it("works when the weights do not add up to 100", () => {
    // 20 of 40 points earned; 60% of 80 is 48, so 28 of the other 40 points: 70%.
    expect(neededForTarget([part(5, 10, 40), part(null, 10, 40)], 60)).toBeCloseTo(70);
  });
});

describe("the grade over all terms", () => {
  it("uses credits when every graded term has them", () => {
    // (8.1 x 20 + 8.6 x 22) / 42 = 351.2 / 42
    expect(overall([{ gpa: 8.1, credits: 20 }, { gpa: 8.6, credits: 22 }, { gpa: null, credits: 24 }])).toBeCloseTo(8.3619, 4);
  });

  it("is a plain average when a term has no credits", () => {
    expect(overall([{ gpa: 8, credits: 20 }, { gpa: 9, credits: null }])).toBe(8.5);
    expect(overall([])).toBeNull();
  });

  it("answers what the next term needs", () => {
    // 4.0 scale: 3.2 over 30 credits, target 3.4 with 15 more: (3.4 x 45 - 96) / 15 = 3.8
    expect(neededNextTerm([{ gpa: 3.2, credits: 30 }], 3.4, 15)).toBeCloseTo(3.8);
    // Without credits: (8.5 x 3 - 16) / 1 = 9.5
    expect(neededNextTerm([{ gpa: 8, credits: null }, { gpa: 8, credits: null }], 8.5, null)).toBeCloseTo(9.5);
    expect(neededNextTerm([], 9, 20)).toBe(9);
  });

  it("writes a grade in the student's scale", () => {
    expect([showGrade(8.3619, "ten"), showGrade(3.8, "four"), showGrade(84.25, "percent"), showGrade(3.6, "letter")]).toEqual(["8.36", "3.80", "84.3%", "A-"]);
  });
});
