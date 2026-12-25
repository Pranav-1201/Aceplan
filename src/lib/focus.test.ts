import { expect, it } from "vitest";
import { nextPhase, PRESETS, startBlock } from "./focus";

const [short] = PRESETS; // 25 and 5 minutes.
const T = 1_000_000_000;

it("ends a block after its length, also when the session had time before", () => {
  const block = startBlock(600, short);
  expect(block).toEqual({ kind: "work", until: 2100 });
  expect(nextPhase(block, 2099, T, short)).toBeNull();
  expect(nextPhase(block, 2100, T, short)).toEqual({ phase: { kind: "break", endsAt: T + 300_000 }, endedAt: T });
});

it("goes back to the real end when it notices late", () => {
  const next = nextPhase(startBlock(0, short), 1500 + 3600, T, short)!;
  expect(next.endedAt).toBe(T - 3_600_000);
  // The break is long over too.
  expect(nextPhase(next.phase, 1500, T, short)).toEqual({ phase: { kind: "ready" } });
});

it("never ends a block without a length", () => {
  expect(nextPhase(startBlock(0, PRESETS[3]), 100_000, T, PRESETS[3])).toBeNull();
});
