// Geometry of the weekly timetable (roadmap F18): where a class sits in a column whose height is
// proportional to time. Times are "HH:MM" or "HH:MM:SS" strings, as the database stores them.
export interface Timed {
  start_time: string;
  end_time: string;
}

export function minuteOfDay(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

// A class saved with an end that is not after its start is still shown, as a half-hour block.
const span = ({ start_time, end_time }: Timed): [start: number, end: number] => {
  const start = minuteOfDay(start_time);
  return [start, Math.max(minuteOfDay(end_time), start + 30)];
};

/** The first and last full hour to draw: all classes, and never less than six hours. */
export function hourRange(periods: Timed[]): { first: number; last: number } {
  if (periods.length === 0) return { first: 9, last: 17 };
  const spans = periods.map(span);
  const first = Math.floor(Math.min(...spans.map(([start]) => start)) / 60);
  const last = Math.ceil(Math.max(...spans.map(([, end]) => end)) / 60);
  const end = Math.min(24, Math.max(last, first + 6));
  return { first: Math.min(first, end - 6), last: end };
}

export type Placed<T> = { period: T; top: number; height: number; lane: number; lanes: number };

/**
 * Places the classes of one day, in percent of the column. Classes that overlap share the width: each
 * gets a lane, and `lanes` is the number of lanes in its group of overlapping classes.
 */
export function placeDay<T extends Timed>(periods: T[], first: number, last: number): Placed<T>[] {
  const percent = (minutes: number) => (minutes / ((last - first) * 60)) * 100;
  const sorted = [...periods].sort((a, b) => span(a)[0] - span(b)[0] || span(b)[1] - span(a)[1]);
  const placed: Placed<T>[] = [];
  let group: Placed<T>[] = [];
  let laneEnds: number[] = [];

  const closeGroup = () => {
    for (const item of group) item.lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };

  for (const period of sorted) {
    const [start, end] = span(period);
    if (laneEnds.every((laneEnd) => laneEnd <= start)) closeGroup();
    const free = laneEnds.findIndex((laneEnd) => laneEnd <= start);
    const lane = free === -1 ? laneEnds.length : free;
    laneEnds[lane] = end;
    const item = { period, top: percent(start - first * 60), height: percent(end - start), lane, lanes: 1 };
    group.push(item);
    placed.push(item);
  }
  closeGroup();
  return placed;
}
