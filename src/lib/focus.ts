// Focus mode (roadmap ST17): blocks of work with breaks between them. The study session itself stays in
// src/lib/studyTimer.ts; this only knows when a block or a break is over.

export interface Preset { id: string; label: string; work: number | null; rest: number }

/** Minutes of work and rest. Without a length the timer just runs. */
export const PRESETS: Preset[] = [
  { id: "25", label: "25 min, then 5 min break", work: 25, rest: 5 },
  { id: "50", label: "50 min, then 10 min break", work: 50, rest: 10 },
  { id: "90", label: "90 min, then 20 min break", work: 90, rest: 20 },
  { id: "open", label: "No breaks", work: null, rest: 0 },
];

export type Phase =
  /** `until` is the study time, in seconds, at which the block is full. */
  | { kind: "work"; until: number | null }
  | { kind: "break"; endsAt: number }
  | { kind: "ready" };

export const startBlock = (elapsed: number, preset: Preset): Phase =>
  ({ kind: "work", until: preset.work === null ? null : elapsed + preset.work * 60 });

/**
 * What follows now, or null when nothing changes. A sleeping computer or a tab in the background notices late,
 * so `endedAt` is the moment the block was really full: the time after it is not study time.
 */
export function nextPhase(phase: Phase, elapsed: number, now: number, preset: Preset): { phase: Phase; endedAt?: number } | null {
  if (phase.kind === "work" && phase.until !== null && elapsed >= phase.until) {
    const endedAt = now - (elapsed - phase.until) * 1000;
    return { phase: { kind: "break", endsAt: endedAt + preset.rest * 60_000 }, endedAt };
  }
  if (phase.kind === "break" && now >= phase.endsAt) return { phase: { kind: "ready" } };
  return null;
}

const KEY = "aceplan-focus";
export interface FocusSettings { preset: string; sound: boolean }

export function readFocusSettings(): FocusSettings {
  try {
    return { preset: "25", sound: false, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { preset: "25", sound: false };
  }
}
export function saveFocusSettings(settings: FocusSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Then it is asked again the next time.
  }
}
