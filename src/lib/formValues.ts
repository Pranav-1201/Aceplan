import { z } from "zod";

// Pieces of form schemas that turn what a student types into numbers. Used with src/hooks/useForm.ts.

const read = (text: string) => Number(text.replace(",", "."));

/** A number or nothing. Accepts a comma, which many keyboards offer as the decimal sign. */
export const optionalNumber = (min: number, max: number) =>
  z.string().trim().transform((text, context) => {
    if (text === "") return null;
    const value = read(text);
    if (Number.isFinite(value) && value >= min && value <= max) return value;
    context.addIssue({ code: "custom", message: `Enter a number from ${min} to ${max}` });
    return z.NEVER;
  });

/** Hours as typed, for example 1.5, saved as whole minutes. */
export const hours = (max: number) =>
  z.string().trim().transform((text, context) => {
    const minutes = Math.round(read(text) * 60);
    if (text !== "" && Number.isFinite(minutes) && minutes >= 5 && minutes <= max * 60) return minutes;
    context.addIssue({ code: "custom", message: `Enter hours, from 0.1 to ${max}` });
    return z.NEVER;
  });

/** Minutes as the hours a form shows. */
export const asHours = (minutes: number): string => String(Math.round(minutes / 6) / 10);

export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");
