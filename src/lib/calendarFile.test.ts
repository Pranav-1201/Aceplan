import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readCalendar, writeCalendar, type CalendarContents } from "./calendarFile";

const zone = process.env.TZ;
beforeEach(() => { process.env.TZ = "Asia/Kolkata"; });
afterEach(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });

const TODAY = "2027-03-01"; // A Monday.
const contents: CalendarContents = {
  subjects: [{ id: "s1", name: "Optics; waves, and\\or light" }, { id: "s2", name: "गणित और भौतिकी का बहुत लंबा नाम जो एक पंक्ति में नहीं आता" }],
  periods: [
    { id: "p1", subject_id: "s1", day_of_week: 3, start_time: "09:00:00", end_time: "10:30:00", location: "Room 1, North", teacher: "Dr. Sample" },
    { id: "p2", subject_id: "s2", day_of_week: 1, start_time: "00:15:00", end_time: "23:45:00", location: null, teacher: null },
  ],
  exams: [{ id: "e1", title: "Midterm", date: "2027-03-31", subjects: [{ name: "Optics; waves, and\\or light" }] as never, covers: ["Optics: lenses"] }],
  assignments: [{ id: "a1", title: "Sheet 1", due_date: "2027-03-05", subject_id: "s1" }],
  from: TODAY, until: "2027-06-30",
};
const file = (...lines: string[]) => ["BEGIN:VCALENDAR", ...lines, "END:VCALENDAR"].join("\r\n");
const event = (...lines: string[]) => ["BEGIN:VEVENT", ...lines, "END:VEVENT"];

describe("writeCalendar", () => {
  it("gives back everything when it is read again", () => {
    const { classes, dates } = readCalendar(writeCalendar(contents), TODAY);
    expect(classes).toEqual([
      { name: contents.subjects[1].name, day: 1, start: "00:15", end: "23:45", location: null, teacher: null },
      { name: contents.subjects[0].name, day: 3, start: "09:00", end: "10:30", location: "Room 1, North", teacher: "Dr. Sample" },
    ]);
    expect(dates).toEqual([
      { kind: "assignment", title: "Sheet 1", date: "2027-03-05", about: "Subjects: Optics; waves, and\\or light", likely: true },
      { kind: "exam", title: "Midterm", date: "2027-03-31", about: "Subjects: Optics; waves, and\\or light\nOptics: lenses", likely: true },
    ]);
  });

  it("keeps to the format: line ends, 75 bytes, first lesson, whole days, stable ids", () => {
    const text = writeCalendar(contents);
    expect(text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    for (const line of text.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    // Node may know the zone by its older name; the entry and its description must say the same one.
    const [, zoneName] = /DTSTART;TZID=(Asia\/(?:Kolkata|Calcutta)):20270303T090000/.exec(text)!;
    expect(text).toContain(`BEGIN:VTIMEZONE\r\nTZID:${zoneName}\r\n`);
    expect(text).toContain("RRULE:FREQ=WEEKLY;UNTIL=20270630T182959Z"); // The end of 30 June in India.
    expect(text).toContain("DTSTART;VALUE=DATE:20270331\r\nDTEND;VALUE=DATE:20270401");
    expect(text).toContain("UID:class-p1@aceplan");
    expect(text.match(/TZOFFSETTO:\+0530/g)).toHaveLength(1);
  });

  it("reminds of exams a week and an evening before, and of assignments the evening before", () => {
    const parts = writeCalendar(contents).split("BEGIN:VEVENT");
    const triggers = (uid: string) => parts.find((part) => part.includes(uid))!.match(/TRIGGER:\S+/g);
    expect(triggers("exam-e1")).toEqual(["TRIGGER:-P6DT6H", "TRIGGER:-PT6H"]);
    expect(triggers("assignment-a1")).toEqual(["TRIGGER:-PT6H"]);
    expect(triggers("class-p1")).toBeNull();
  });

  it("describes the change to summer time", () => {
    process.env.TZ = "America/New_York";
    const text = writeCalendar(contents);
    // 14 March 2027, two o'clock on the old clock.
    expect(text).toContain("DTSTART:20270314T020000\r\nTZOFFSETFROM:-0500\r\nTZOFFSETTO:-0400");
  });
});

describe("readCalendar", () => {
  it("makes one class for each day of a weekly entry, with the time as written", () => {
    const { classes } = readCalendar(file(...event(
      "DTSTART;TZID=\"Europe/Berlin\":20270201T081500", "DURATION:PT1H30M", "RRULE:FREQ=WEEKLY;BYDAY=MO,TH", "SUMMARY:Algebra", "LOCATION:Hall\\, 2",
      "BEGIN:VALARM", "DESCRIPTION:Reminder", "SUMMARY:Alarm", "END:VALARM",
    )), TODAY);
    expect(classes.map(({ name, day, start, end, location }) => [name, day, start, end, location])).toEqual([
      ["Algebra", 1, "08:15", "09:45", "Hall, 2"], ["Algebra", 4, "08:15", "09:45", "Hall, 2"],
    ]);
  });

  it("reads a hostile line quickly, and a colon inside quotes", () => {
    const began = performance.now();
    const hostile = `DTSTART${';a=,""'.repeat(200_000)}`;
    const { classes } = readCalendar(file(hostile, ...event(
      hostile, 'DTSTART;X="a:b;c":20270302T090000', "DTEND:20270302T100000", "RRULE:FREQ=WEEKLY", "SUMMARY:Algebra")), TODAY);
    expect(classes).toHaveLength(1);
    expect(performance.now() - began).toBeLessThan(2000);
  });

  it("converts times in UTC, together with their day", () => {
    const { classes } = readCalendar(file(...event("DTSTART:20270228T200000Z", "DTEND:20270228T210000Z", "RRULE:FREQ=WEEKLY;BYDAY=SU", "SUMMARY:Algebra")), TODAY);
    expect(classes).toMatchObject([{ day: 1, start: "01:30", end: "02:30" }]);
  });

  it("recognises a class that is written lesson by lesson", () => {
    const lesson = (day: string) => event(`DTSTART:202703${day}T090000`, `DTEND:202703${day}T100000`, "SUMMARY:Physics");
    const { classes, dates } = readCalendar(file(...lesson("02"), ...lesson("09"), ...lesson("16")), TODAY);
    expect(classes).toMatchObject([{ name: "Physics", day: 2 }]);
    expect(dates).toEqual([]);
  });

  it("chooses exams, only offers other appointments, and leaves out what is over or cancelled", () => {
    const { classes, dates } = readCalendar(file(
      ...event("DTSTART:20270310T090000", "SUMMARY:Final exam Physics"),
      ...event("DTSTART;VALUE=DATE:20270311", "SUMMARY:Sports day"),
      ...event("DTSTART;VALUE=DATE:20270101", "SUMMARY:Old test"),
      ...event("DTSTART;VALUE=DATE:20270312", "STATUS:CANCELLED", "SUMMARY:Cancelled test"),
      ...event("DTSTART:20260801T090000", "DTEND:20260801T100000", "RRULE:FREQ=WEEKLY;UNTIL=20261201T000000Z", "SUMMARY:Last term"),
      ...event("DTSTART:20260801T090000", "DTEND:20260801T100000", "RRULE:FREQ=WEEKLY;COUNT=10", "SUMMARY:Also last term"),
      ...event("DTSTART:broken", "SUMMARY:Broken"),
    ), TODAY);
    expect(classes).toEqual([]);
    expect(dates.map(({ title, likely }) => [title, likely])).toEqual([["Final exam Physics", true], ["Sports day", false]]);
  });
});
