import { describe, expect, it } from "vitest";
import {
  elapsedSeconds,
  pauseUpdate,
  resumeUpdate,
  startInsert,
  roomInDay,
  stopUpdate,
  type TimerRow,
} from "./studyTimer";

// All times are epoch milliseconds so no test depends on the machine's time zone. T0 is an
// arbitrary instant; the helpers only ever look at differences between instants.
const T0 = Date.UTC(2026, 10, 18, 10, 0, 0);
const at = (secondsAfterT0: number) => T0 + secondsAfterT0 * 1000;
const iso = (secondsAfterT0: number) => new Date(at(secondsAfterT0)).toISOString();

const running = (duration: number, resumedAtSec: number): TimerRow => ({
  status: "running",
  duration,
  resumed_at: iso(resumedAtSec),
});
const paused = (duration: number): TimerRow => ({ status: "paused", duration, resumed_at: null });
const completed = (duration: number): TimerRow => ({ status: "completed", duration, resumed_at: null });

describe("startInsert", () => {
  it("creates a running row with no time yet, stamped with the start instant", () => {
    expect(startInsert({ subject_id: "subject-1", topic_id: "topic-1" }, at(0), "2026-11-18")).toEqual({
      subject_id: "subject-1",
      topic_id: "topic-1",
      date: "2026-11-18",
      duration: 0,
      status: "running",
      resumed_at: iso(0),
    });
  });
});

describe("elapsedSeconds", () => {
  it("adds the time since resume to the saved duration while running", () => {
    expect(elapsedSeconds(running(120, 500), at(560))).toBe(180);
  });

  it("ignores the clock while paused", () => {
    expect(elapsedSeconds(paused(120), at(99999))).toBe(120);
  });

  it("ignores the clock for a paused or completed row even if a stale resumed_at is present", () => {
    // The database constraint forbids this combination, but the arithmetic must not depend on it.
    expect(elapsedSeconds({ status: "paused", duration: 120, resumed_at: iso(0) }, at(500))).toBe(120);
    expect(elapsedSeconds({ status: "completed", duration: 300, resumed_at: iso(0) }, at(500))).toBe(300);
    expect(elapsedSeconds({ status: "abandoned", duration: 600, resumed_at: iso(0) }, at(500))).toBe(600);
  });

  it("ignores the clock once completed", () => {
    expect(elapsedSeconds(completed(300), at(99999))).toBe(300);
  });

  it("rounds partial seconds down, not up", () => {
    expect(elapsedSeconds(running(0, 0), T0 + 1999)).toBe(1);
  });

  it("never goes below the saved duration if the clock moved backwards", () => {
    expect(elapsedSeconds(running(120, 500), at(400))).toBe(120);
  });

  it("falls back to the saved duration when resumed_at is missing or unreadable", () => {
    expect(elapsedSeconds({ status: "running", duration: 90, resumed_at: null }, at(500))).toBe(90);
    expect(elapsedSeconds({ status: "running", duration: 90, resumed_at: "not a date" }, at(500))).toBe(90);
  });
});

describe("pauseUpdate", () => {
  it("folds the running time into duration and clears resumed_at", () => {
    expect(pauseUpdate(running(120, 500), at(560))).toEqual({
      status: "paused",
      duration: 180,
      resumed_at: null,
    });
  });

  it("pausing an already paused row adds nothing", () => {
    expect(pauseUpdate(paused(120), at(99999))).toEqual({ status: "paused", duration: 120, resumed_at: null });
  });

  it("refuses a completed row", () => {
    expect(() => pauseUpdate(completed(300), at(0))).toThrow();
  });
});

describe("resumeUpdate", () => {
  it("marks the row running from the resume instant and leaves duration alone", () => {
    expect(resumeUpdate(paused(120), at(500))).toEqual({ status: "running", resumed_at: iso(500) });
  });

  it("refuses a row that is already running (it would reset the open interval)", () => {
    expect(() => resumeUpdate(running(0, 0), at(10))).toThrow();
  });

  it("refuses a completed row", () => {
    expect(() => resumeUpdate(completed(300), at(0))).toThrow();
  });
});

describe("stopUpdate", () => {
  it("completes a running row with the full elapsed time", () => {
    expect(stopUpdate(running(120, 500), at(560))).toEqual({
      status: "completed",
      duration: 180,
      resumed_at: null,
    });
  });

  it("completes a paused row without adding the time spent paused", () => {
    expect(stopUpdate(paused(120), at(99999))).toEqual({ status: "completed", duration: 120, resumed_at: null });
  });

  it("refuses a row that is already completed", () => {
    expect(() => stopUpdate(completed(300), at(0))).toThrow();
  });
});

describe("roomInDay", () => {
  const row = (id: string, date: string, duration: number, status = "completed") => ({ id, date, duration, status });
  it("is 24 hours minus the other sessions of the same date", () => {
    const all = [row("a", "2026-11-18", 3600), row("b", "2026-11-17", 5000), row("c", "2026-11-18", 9000, "abandoned"), row("me", "2026-11-18", 700)];
    expect(roomInDay(all[3], all)).toBe(82_800);
    expect(roomInDay(all[3], [row("a", "2026-11-18", 90_000)])).toBe(0);
  });
});

describe("abandoned rows (old backups) are never touched by the timer", () => {
  const abandoned: TimerRow = { status: "abandoned", duration: 600, resumed_at: null };
  it("cannot be paused, resumed or stopped", () => {
    expect(() => pauseUpdate(abandoned, at(0))).toThrow();
    expect(() => resumeUpdate(abandoned, at(0))).toThrow();
    expect(() => stopUpdate(abandoned, at(0))).toThrow();
  });
});

describe("a whole session: start, pause, resume, pause, resume, stop", () => {
  it("totals exactly the running segments and nothing else", () => {
    // Segments of 120 s, 60 s and 30 s with long pauses between them.
    let row: TimerRow = { ...startInsert({ subject_id: "s" }, at(0), "2026-11-18") };
    row = { ...row, ...pauseUpdate(row, at(120)) }; //  0 to 120 running
    row = { ...row, ...resumeUpdate(row, at(1000)) }; // paused 880 s
    row = { ...row, ...pauseUpdate(row, at(1060)) }; //  60 s running
    row = { ...row, ...resumeUpdate(row, at(5000)) }; // paused 3940 s
    const final = stopUpdate(row, at(5030)); //          30 s running
    expect(final).toEqual({ status: "completed", duration: 210, resumed_at: null });
  });

  it("a reload mid-session reads the same elapsed time from the row alone", () => {
    const row = { ...startInsert({ subject_id: "s" }, at(0), "2026-11-18") };
    expect(elapsedSeconds(row, at(75))).toBe(75);
  });
});
