import type { Row } from "@/data/store";
import type { ExamView } from "@/lib/exams";
import { addDays, parseLocalDate, toLocalDateString } from "@/lib/localDate";

// Calendar files, .ics (roadmap ST7, RFC 5545). Used by src/components/CalendarDialogs.tsx. Reading and
// writing live in one file, because the test of each is the other one.

// ---------------------------------------------------------------------------------------- writing

export interface CalendarContents {
  periods: Pick<Row<"timetable_periods">, "id" | "subject_id" | "day_of_week" | "start_time" | "end_time" | "location" | "teacher">[];
  subjects: Pick<Row<"subjects">, "id" | "name">[];
  exams: Pick<ExamView, "id" | "title" | "date" | "subjects" | "covers">[];
  assignments: Pick<Row<"assignments">, "id" | "title" | "due_date" | "subject_id">[];
  /** First and last day of the classes. The app does not know when a term ends, so the student says it. */
  from: string;
  until: string;
}

const pad = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, "0");
const compact = (date: string) => date.replace(/-/g, "");
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** A line may have 75 bytes; the rest goes on after a line break and a space. Never cuts a character. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      out += "\r\n ";
      bytes = 1;
    }
    out += char;
    bytes += size;
  }
  return out;
}

const offset = (minutes: number) => `${minutes < 0 ? "-" : "+"}${pad(minutes / 60)}${pad(minutes % 60)}`;

// The rules of the student's time zone for these days, taken from the browser. Calendars disagree about
// times without a zone, and the standard wants the zone described in the file.
function timeZone(name: string, from: string, until: string): string[] {
  const at = (ms: number) => -new Date(ms).getTimezoneOffset();
  const part = (ms: number, before: number, after: number) => {
    // The moment of the change, on a clock that has not been changed yet.
    const local = new Date(ms + before * 60_000).toISOString().replace(/[-:]/g, "").slice(0, 15);
    return ["BEGIN:STANDARD", `DTSTART:${local}`, `TZOFFSETFROM:${offset(before)}`, `TZOFFSETTO:${offset(after)}`, "END:STANDARD"];
  };
  let time = parseLocalDate(from).getTime() - 86_400_000;
  const end = parseLocalDate(until).getTime() + 2 * 86_400_000;
  const lines = part(time, at(time), at(time));
  for (; time < end; time += 86_400_000) {
    let [low, high] = [time, time + 86_400_000];
    if (at(low) === at(high)) continue;
    while (high - low > 60_000) {
      const middle = Math.floor((low + high) / 120_000) * 60_000;
      if (at(middle) === at(low)) low = middle; else high = middle;
    }
    lines.push(...part(high, at(low), at(high)));
  }
  return ["BEGIN:VTIMEZONE", `TZID:${name}`, ...lines, "END:VTIMEZONE"];
}

/** The text of a calendar file. Every entry keeps its UID, so opening a newer file updates the older entries. */
export function writeCalendar({ periods, subjects, exams, assignments, from, until }: CalendarContents, now = new Date()): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const nameOf = (id: string | null) => subjects.find((subject) => subject.id === id)?.name;
  const stamp = `DTSTAMP:${now.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;
  const event = (kind: string, id: string, title: string, about: string[], lines: string[]) => [
    "BEGIN:VEVENT", `UID:${kind.toLowerCase()}-${id}@aceplan`, stamp, `SUMMARY:${escape(title)}`, `CATEGORIES:${kind}`,
    ...(about.length > 0 ? [`DESCRIPTION:${escape(about.join("\n"))}`] : []), ...lines, "END:VEVENT",
  ];
  // The day after the last one: that is how the standard writes a whole day.
  const wholeDay = (date: string) => [`DTSTART;VALUE=DATE:${compact(date)}`, `DTEND;VALUE=DATE:${compact(addDays(date, 1))}`, "TRANSP:TRANSPARENT"];
  // Reminders (roadmap ST8), counted from the midnight at which a whole day begins: six in the evening before.
  const alarm = (trigger: string, title: string) =>
    ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escape(title)}`, `TRIGGER:${trigger}`, "END:VALARM"];
  const EVENING_BEFORE = "-PT6H";
  const WEEK_BEFORE = "-P6DT6H";
  const classes = periods.flatMap((period) => {
    const first = addDays(from, (period.day_of_week - parseLocalDate(from).getDay() + 7) % 7);
    if (first > until) return [];
    const time = (value: string) => `;TZID=${zone}:${compact(first)}T${value.slice(0, 5).replace(":", "")}00`;
    // The end of a series is written in UTC when the start has a zone.
    const last = new Date(parseLocalDate(addDays(until, 1)).getTime() - 1000).toISOString().replace(/[-:]/g, "").slice(0, 15);
    return event("CLASS", period.id, nameOf(period.subject_id) ?? "Class", period.teacher ? [`Teacher: ${period.teacher}`] : [], [
      `DTSTART${time(period.start_time)}`, `DTEND${time(period.end_time)}`, `RRULE:FREQ=WEEKLY;UNTIL=${last}Z`,
      ...(period.location ? [`LOCATION:${escape(period.location)}`] : []),
    ]);
  });
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AcePlan//AcePlan//EN", "CALSCALE:GREGORIAN",
    ...(classes.length > 0 ? timeZone(zone, from, until) : []),
    ...classes,
    ...exams.flatMap((exam) => event("EXAM", exam.id, exam.title,
      [...(exam.subjects.length > 0 ? [`Subjects: ${exam.subjects.map(({ name }) => name).join(", ")}`] : []), ...exam.covers],
      [...wholeDay(exam.date), ...alarm(WEEK_BEFORE, exam.title), ...alarm(EVENING_BEFORE, exam.title)])),
    ...assignments.flatMap((work) => event("ASSIGNMENT", work.id, work.title,
      nameOf(work.subject_id) ? [`Subjects: ${nameOf(work.subject_id)}`] : [],
      [...wholeDay(work.due_date), ...alarm(EVENING_BEFORE, work.title)])),
    "END:VCALENDAR",
  ].map((line) => `${fold(line)}\r\n`).join("");
}

// ---------------------------------------------------------------------------------------- reading

export interface FoundClass { name: string; day: number; start: string; end: string; location: string | null; teacher: string | null }
export interface FoundDate {
  kind: "exam" | "assignment";
  title: string;
  date: string;
  about: string;
  /** Whether it reads like an exam or an assignment. Other appointments are offered, but not chosen. */
  likely: boolean;
}

interface Moment { date: string; time: string | null; /** Days between the day in the file and the student's. */ shift: number }
type Properties = Record<string, { value: string; date: boolean }>;

const unescape = (text: string) => text.replace(/\\([\\;,nN])/g, (_, char: string) => (char === "n" || char === "N" ? "\n" : char)).trim();

/**
 * Splits NAME;PARAM="a:b":value at the first colon outside quotes. One pass and no pattern for the whole line:
 * the file comes from anywhere, and a pattern can be made to try for ever.
 */
function property(line: string): { name: string; params: string; value: string } | null {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    else if (line[i] === ":" && !quoted) {
      const head = line.slice(0, i).toUpperCase();
      const cut = head.indexOf(";");
      return { name: cut < 0 ? head : head.slice(0, cut), params: cut < 0 ? "" : head.slice(cut), value: line.slice(i + 1) };
    }
  }
  return null;
}

function events(text: string): Properties[] {
  const all: Properties[] = [];
  let current: Properties | null = null;
  let inside = 0; // Depth of parts inside an event, such as its alarms: they have a description of their own.
  for (const line of text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
    const found = property(line);
    if (!found) continue;
    const { name, params, value } = found;
    if (name === "BEGIN" && value.toUpperCase() === "VEVENT") [current, inside] = [{}, 0];
    else if (name === "BEGIN" && current) inside++;
    else if (name === "END" && current && inside > 0) inside--;
    else if (name === "END" && current) {
      all.push(current);
      current = null;
    } else if (current && inside === 0) current[name] ??= { value, date: params.includes("VALUE=DATE") && !params.includes("VALUE=DATE-TIME") };
  }
  return all;
}

// Times with a zone, or without one, are taken as written: nine o'clock at the university is nine o'clock in
// the timetable. Only times in UTC say nothing about the clock on the wall and are converted.
function moment(property: { value: string } | undefined): Moment | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(property?.value.trim() ?? "");
  if (!match) return null;
  const [, year, month, day, hour, minute, , utc] = match;
  const written = `${year}-${month}-${day}`;
  if (Number.isNaN(parseLocalDate(written).getTime()) || Number(hour ?? 0) > 23 || Number(minute ?? 0) > 59) return null;
  if (!hour) return { date: written, time: null, shift: 0 };
  if (!utc) return { date: written, time: `${hour}:${minute}`, shift: 0 };
  const local = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute)));
  const date = toLocalDateString(local);
  return { date, time: `${pad(local.getHours())}:${pad(local.getMinutes())}`, shift: Math.sign(date.localeCompare(written)) };
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** The end on the clock. A class that goes past midnight ends with the day, because a class belongs to one day. */
function endOf(event: Properties, start: Moment): string {
  const end = moment(event.DTEND);
  if (end?.time) return end.date > start.date ? "23:59" : end.time;
  const [, hours = "0", mins = "0"] = /^PT(?:(\d+)H)?(?:(\d+)M)?/.exec(event.DURATION?.value ?? "PT1H") ?? [];
  const last = Math.min(minutes(start.time!) + Number(hours) * 60 + Number(mins), 23 * 60 + 59);
  return `${pad(last / 60)}:${pad(last % 60)}`;
}

const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/**
 * What a calendar file has for a planner: what repeats every week becomes a class, single appointments from
 * today on can become exams or assignments. Classes that ended before today are left out.
 */
export function readCalendar(text: string, today: string): { classes: FoundClass[]; dates: FoundDate[] } {
  const classes = new Map<string, FoundClass>();
  const dates: FoundDate[] = [];
  // Many universities write every single lesson. The same one on two dates is a class.
  const lessons = new Map<string, { found: FoundClass; dates: Set<string>; single: FoundDate }>();
  const keyOf = (found: FoundClass) => JSON.stringify([found.name, found.day, found.start, found.end]);

  for (const event of events(text)) {
    const start = moment(event.DTSTART);
    const title = unescape(event.SUMMARY?.value ?? "");
    // A RECURRENCE-ID is one moved lesson of a series that is in the file anyway.
    if (!start || !title || event.STATUS?.value.toUpperCase() === "CANCELLED" || event["RECURRENCE-ID"]) continue;
    const about = unescape(event.DESCRIPTION?.value ?? "");
    const category = event.CATEGORIES?.value.toUpperCase() ?? "";
    const isWork = category.includes("ASSIGNMENT") || /\b(assignment|homework|due|submission|deadline)\b/i.test(title);
    const single: FoundDate = {
      kind: isWork ? "assignment" : "exam", title, date: start.date, about,
      likely: isWork || category.includes("EXAM") || /\b(exams?|tests?|quiz|midterms?|mid-?sem|end-?sem|finals?|viva)\b/i.test(title),
    };
    const rule = Object.fromEntries((event.RRULE?.value.toUpperCase() ?? "").split(";").map((part) => part.split("=")));
    const weekly = rule.FREQ === "WEEKLY" || rule.FREQ === "DAILY";
    if (!start.time || (event.RRULE && !weekly)) {
      if (start.date >= today) dates.push(single);
      continue;
    }
    const end = endOf(event, start);
    if (end <= start.time) continue;
    const teacher = /^Teacher: (.+)$/m.exec(about)?.[1] ?? null;
    const found: FoundClass = {
      name: title, day: parseLocalDate(start.date).getDay(), start: start.time, end,
      location: unescape(event.LOCATION?.value ?? "") || null, teacher,
    };
    if (!weekly) {
      const lesson = lessons.get(keyOf(found)) ?? { found, dates: new Set<string>(), single };
      lesson.dates.add(start.date);
      lessons.set(keyOf(found), lesson);
      continue;
    }
    const named = (rule.BYDAY ?? "").split(",").map((day: string) => DAYS.indexOf(day.slice(-2))).filter((day: number) => day >= 0);
    const days = named.length > 0 ? named.map((day: number) => (day + start.shift + 7) % 7) : rule.FREQ === "DAILY" ? DAYS.map((_, day) => day) : [found.day];
    const weeks = Math.ceil(Number(rule.COUNT) / days.length) * Number(rule.INTERVAL ?? 1);
    const last = rule.UNTIL ? moment({ value: rule.UNTIL })?.date : rule.COUNT ? addDays(start.date, Math.min(weeks, 5000) * 7) : undefined;
    if (last && last < today) continue;
    for (const day of days) classes.set(keyOf({ ...found, day }), { ...found, day });
  }

  for (const { found, dates: on, single } of lessons.values()) {
    const last = [...on].sort().pop()!;
    if (last < today) continue;
    if (on.size > 1 && !single.likely) classes.set(keyOf(found), found);
    else for (const date of on) if (date >= today) dates.push({ ...single, date });
  }
  return {
    classes: [...classes.values()].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)),
    dates: dates.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title)),
  };
}
