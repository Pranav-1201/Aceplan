// What an AI model may answer (roadmap B9). A reply that does not fit is refused as a whole; nothing is
// searched for or repaired in it. In this file the shape is separate from the rules in refine(): only the
// shape is sent to the provider, whose strict mode knows few rules, and both are checked here.
import { z } from "https://esm.sh/zod@3.25.76/v4";

const text = (max: number) => z.string().refine((value) => value.trim() !== "" && value.length <= max);
const some = <T extends z.ZodType>(item: T, min: number, max: number) =>
  z.array(item).refine((list) => list.length >= min && list.length <= max);

export const quizReply = z.object({
  mcqs: some(z.object({
    question: text(1000),
    options: some(text(500), 4, 4),
    correctAnswer: z.enum(["A", "B", "C", "D"]),
    explanation: z.string(),
  }), 1, 30),
  subjective: some(z.object({
    question: text(1000),
    expectedAnswer: text(4000),
    keywords: some(text(200), 0, 20),
  }), 0, 15),
});

// `count` answers were sent, numbered from 1, and each has to come back exactly once.
export const gradingReply = (count: number) => z.object({
  results: z.array(z.object({
    number: z.number(),
    marks: z.number().refine((marks) => [0, 1, 2].includes(marks)),
    feedback: z.string(),
    keywordsMatched: z.array(z.string()),
    keywordsMissed: z.array(z.string()),
  })).refine((results) => results.length === count
    && new Set(results.map(({ number }) => number)).size === count
    && results.every(({ number }) => Number.isInteger(number) && number >= 1 && number <= count)),
});

const time = z.string().refine((value) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(value));
export const timetableReply = z.object({
  periods: some(z.object({
    subject: text(100),
    day_of_week: z.number().refine((day) => Number.isInteger(day) && day >= 0 && day <= 6),
    start_time: time,
    end_time: time,
    location: z.string().nullable(),
    teacher: z.string().nullable(),
  }), 0, 100),
});

// The lengths are those of the table flashcards.
export const cardsReply = z.object({
  cards: some(z.object({ front: text(2000), back: text(4000) }), 1, 20),
});
