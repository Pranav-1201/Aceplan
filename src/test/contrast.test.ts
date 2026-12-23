// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Roadmap F27: every colour pair the design uses must be readable in both themes. Reads the real
// tokens from src/index.css. The minimums are WCAG 2.2 level AA: 4.5 to 1 for text, 3 to 1 for the
// outline of a control.
const TEXT = 4.5;
const CONTROL = 3;

const pairs: [front: string, back: string, minimum: number][] = [
  ["foreground", "background", TEXT],
  ["card-foreground", "card", TEXT],
  ["popover-foreground", "popover", TEXT],
  ["primary-foreground", "primary", TEXT],
  ["secondary-foreground", "secondary", TEXT],
  ["accent-foreground", "accent", TEXT],
  ["destructive-foreground", "destructive", TEXT],
  ["muted-foreground", "muted", TEXT],
  ["muted-foreground", "background", TEXT],
  ["muted-foreground", "card", TEXT],
  // Used as text colours on their own: text-primary, text-destructive, text-success, text-warning.
  ...["primary", "destructive", "success", "warning"].flatMap((name): [string, string, number][] => [
    [name, "background", TEXT],
    [name, "card", TEXT],
    [name, "popover", TEXT],
  ]),
  ["success-foreground", "success", TEXT],
  ["warning-foreground", "warning", TEXT],
  ["muted-foreground", "popover", TEXT],
  ["sidebar-foreground", "sidebar-background", TEXT],
  ["sidebar-accent-foreground", "sidebar-accent", TEXT],
  ["sidebar-primary", "sidebar-background", TEXT],
  ["input", "background", CONTROL],
  ["input", "card", CONTROL],
  ["input", "popover", CONTROL],
  ["ring", "background", CONTROL],
  ["ring", "card", CONTROL],
  // The subject swatches are graphics that carry meaning, so 3 to 1 applies to them too.
  ...["blue", "orange", "green", "violet", "amber", "pink", "cyan", "red"].flatMap((name): [string, string, number][] => [
    [`subject-${name}`, "background", CONTROL],
    [`subject-${name}`, "card", CONTROL],
  ]),
];

const css = readFileSync("src/index.css", "utf8");

function tokens(selector: string): Record<string, number[]> {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([\d.]+) ([\d.]+)% ([\d.]+)%;/g)].map((m) => [m[1], m.slice(2, 5).map(Number)]),
  );
}

// WCAG relative luminance of an HSL colour.
function luminance([hue, saturation, lightness]: number[]): number {
  const s = saturation / 100;
  const l = lightness / 100;
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
}

function contrast(a: number[], b: number[]): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const light = tokens(":root");
const themes = { light, dark: { ...light, ...tokens(".dark") } };

it("measures contrast correctly", () => {
  expect(contrast([0, 0, 0], [0, 0, 100])).toBeCloseTo(21, 5);
  // Pure red on white is 3.998 to 1.
  expect(contrast([0, 100, 50], [0, 0, 100])).toBeCloseTo(3.998, 2);
});

it("finds every colour it is meant to check", () => {
  const missing = pairs.flatMap(([front, back]) => [front, back]).filter((name) => !light[name]);
  expect(missing).toEqual([]);
  expect(themes.dark.background).not.toEqual(themes.light.background);
});

it("has no unreadable pair", () => {
  const weak = Object.entries(themes).flatMap(([theme, colours]) =>
    pairs
      .filter(([front, back, minimum]) => contrast(colours[front], colours[back]) < minimum)
      .map(([front, back]) => `${theme}: ${front} on ${back}`),
  );
  expect(weak).toEqual([]);
});

// Roadmap F15: colours live in the token file and in the list of subject colours, nowhere else.
describe("colour values", () => {
  it("appear only where the tokens are defined", () => {
    const sources = import.meta.glob("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const found = Object.entries(sources)
      .filter(([file]) => !/\.test\.tsx?$|subjectColors\.ts$|\/ui\/chart\.tsx$/.test(file))
      .filter(([, source]) => /["'`:[\s]#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})\b|\b(rgb|hsl)a?\(\s*\d/i.test(source))
      .map(([file]) => file);
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    expect(found).toEqual([]);
  });
});
