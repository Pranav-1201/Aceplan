import { decimal } from "@/lib/format";

// Grade arithmetic (roadmap ST13). All of it is plain numbers, so it can be checked by hand; the tests do.

export type Scale = "percent" | "ten" | "four" | "letter";

/** The highest term grade in each scale. A letter is saved as its grade points, so it also ends at 4. */
export const SCALES: Record<Scale, { name: string; max: number }> = {
  ten: { name: "10 points (CGPA)", max: 10 },
  four: { name: "4.0 (GPA)", max: 4 },
  percent: { name: "Percent", max: 100 },
  letter: { name: "Letters", max: 4 },
};

// The usual table in the United States. Schools differ, so every screen that uses it says so.
export const LETTERS = [
  { letter: "A", points: 4, from: 93 }, { letter: "A-", points: 3.7, from: 90 },
  { letter: "B+", points: 3.3, from: 87 }, { letter: "B", points: 3, from: 83 }, { letter: "B-", points: 2.7, from: 80 },
  { letter: "C+", points: 2.3, from: 77 }, { letter: "C", points: 2, from: 73 }, { letter: "C-", points: 1.7, from: 70 },
  { letter: "D+", points: 1.3, from: 67 }, { letter: "D", points: 1, from: 60 }, { letter: "F", points: 0, from: 0 },
];

const letterFor = (percent: number) => LETTERS.find((row) => percent >= row.from) ?? LETTERS[LETTERS.length - 1];

/** A result in percent, written in the student's scale. */
export function inScale(percent: number, scale: Scale): string {
  if (scale === "percent") return `${decimal(percent, 1)}%`;
  if (scale === "ten") return decimal(percent / 10, 2);
  const { letter, points } = letterFor(percent);
  return scale === "four" ? decimal(points, 1) : letter;
}

/** A term's or a whole degree's grade, written in the student's scale. */
export function showGrade(grade: number, scale: Scale): string {
  if (scale === "percent") return `${decimal(grade, 1)}%`;
  if (scale !== "letter") return decimal(grade, 2);
  return LETTERS.reduce((best, row) => (Math.abs(row.points - grade) < Math.abs(best.points - grade) ? row : best)).letter;
}

export interface GradedTerm {
  gpa: number | null;
  credits: number | null;
}

/** The grade over all terms. Weighted by credits when every graded term has them; a plain average otherwise. */
export function overall(terms: GradedTerm[]): number | null {
  const graded = terms.filter((term) => term.gpa !== null);
  if (graded.length === 0) return null;
  const weighted = graded.every((term) => (term.credits ?? 0) > 0);
  const weight = (term: GradedTerm) => (weighted ? term.credits! : 1);
  return graded.reduce((sum, term) => sum + term.gpa! * weight(term), 0) / graded.reduce((sum, term) => sum + weight(term), 0);
}

/** The grade the next term needs for `target` overall. Can be below 0 (already safe) or above the scale (out of reach). */
export function neededNextTerm(terms: GradedTerm[], target: number, credits: number | null): number {
  const graded = terms.filter((term) => term.gpa !== null);
  const weighted = (credits ?? 0) > 0 && graded.length > 0 && graded.every((term) => (term.credits ?? 0) > 0);
  const weight = (term: GradedTerm) => (weighted ? term.credits! : 1);
  const next = weighted ? credits! : 1;
  const before = graded.reduce((sum, term) => sum + weight(term), 0);
  const earned = graded.reduce((sum, term) => sum + term.gpa! * weight(term), 0);
  return (target * (before + next) - earned) / next;
}

/** An exam or an assignment that counts for a subject. `weight` is its share of the grade in percent. */
export interface Part {
  score: number | null;
  max_score: number;
  weight: number | null;
}

export interface SubjectGrade {
  /** The average so far in percent, or null before the first mark. */
  soFar: number | null;
  /** All weights together. A complete list adds up to 100. */
  weights: number;
  /** The weight that has no mark yet. */
  open: number;
}

export function subjectGrade(parts: Part[]): SubjectGrade {
  const counted = parts.filter((part) => (part.weight ?? 0) > 0);
  const marked = counted.filter((part) => part.score !== null);
  const weigh = (list: Part[]) => list.reduce((sum, part) => sum + part.weight!, 0);
  const done = weigh(marked);
  const points = marked.reduce((sum, part) => sum + (part.score! / part.max_score) * part.weight!, 0);
  return { soFar: done > 0 ? (points / done) * 100 : null, weights: weigh(counted), open: weigh(counted) - done };
}

/** The average in percent needed on everything without a mark to finish at `target` percent. Null when nothing is open. */
export function neededForTarget(parts: Part[], target: number): number | null {
  const { soFar, weights, open } = subjectGrade(parts);
  if (open <= 0) return null;
  const earned = ((soFar ?? 0) / 100) * (weights - open);
  return (((target / 100) * weights - earned) / open) * 100;
}
