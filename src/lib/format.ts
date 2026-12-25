import { parseLocalDate } from "@/lib/localDate";

// The one place that turns dates, times and numbers into text (roadmap F24). src/lib/format.test.ts fails when
// another file does it by itself.

/**
 * English words in the order of the student's region: "5 Mar 2027" in India, "Mar 5, 2027" in the United States.
 * The language is fixed because the app's own words are English; a second language would change it here.
 */
export function localeFor(languages: readonly string[] | undefined): string {
  for (const language of languages ?? []) {
    try {
      const { region } = new Intl.Locale(language);
      if (region) return `en-${region}`;
    } catch {
      // Not a language tag; try the next one.
    }
  }
  return "en-GB"; // Day before month, as in most of the world.
}
const LOCALE = localeFor(typeof navigator === "undefined" ? undefined : navigator.languages);

/** Takes a calendar day ("2027-03-05"), a moment (an ISO text) or a Date. */
const dateFormat = (options: Intl.DateTimeFormatOptions) => {
  const { format } = new Intl.DateTimeFormat(LOCALE, options);
  return (value: string | Date): string =>
    format(typeof value !== "string" ? value : value.length === 10 ? parseLocalDate(value) : new Date(value));
};

/** 5 Mar */
export const shortDate = dateFormat({ day: "numeric", month: "short" });
/** 5 Mar 2027 */
export const fullDate = dateFormat({ day: "numeric", month: "short", year: "numeric" });
/** Fri 5 Mar */
export const weekdayDate = dateFormat({ weekday: "short", day: "numeric", month: "short" });
/** Fri 5 Mar 2027 */
export const weekdayFullDate = dateFormat({ weekday: "short", day: "numeric", month: "short", year: "numeric" });
/** Friday 5 March */
export const longDate = dateFormat({ weekday: "long", day: "numeric", month: "long" });
/** 5 March */
export const dayAndMonth = dateFormat({ day: "numeric", month: "long" });
/** Fri */
export const weekday = dateFormat({ weekday: "short" });
/** Fri 5 */
export const weekdayAndDay = dateFormat({ weekday: "short", day: "numeric" });
/** 5 Mar 2027, 14:30 */
export const dateAndTime = dateFormat({ dateStyle: "medium", timeStyle: "short" });

/** Always with this many places, such as a grade: 8.50 */
export const decimal = (value: number, places: number): string =>
  value.toLocaleString(LOCALE, { minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: false });

/** A count with its separators: 12,000 */
export const count = (value: number): string => value.toLocaleString(LOCALE);

/** "09:00" or "09:00:00" the way the student reads the clock. */
export function formatTime(time: string, clock: "12" | "24"): string {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  return clock === "24" ? `${hours}:${minutes}` : `${hour % 12 || 12}:${minutes} ${hour >= 12 ? "PM" : "AM"}`;
}
