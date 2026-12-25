import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { addSampleData, createStudent, signInQuietly, type Student } from "./support";

// Roadmap Q7: every page, at five screen widths, must not scroll sideways and must have no
// serious accessibility fault. Accessibility is checked on a phone in the light theme and on a
// desktop in the dark one.
//
// known-faults.json lists what was already wrong when this check was added; Phase 3 fixes it. The
// comparison is exact in both directions: a new fault fails, and so does a fixed one that is still
// on the list. So the list can only shrink. Never add to it to make a change pass.

type Faults = { sideways: number[]; axe: string[] };
const known: Record<string, Faults> = JSON.parse(readFileSync("e2e/known-faults.json", "utf8"));

const WIDTHS = [320, 375, 768, 1024, 1440];
const AXE_AT: Record<number, "light" | "dark"> = { 375: "light", 1440: "dark" };

const SIGNED_OUT = ["/", "/auth", "/reset-password", "/no-such-page"];
const SIGNED_IN = ["/dashboard", "/profile", "/statistics", "/timetable", "/exams", "/my-subjects", "/ai-notes", "/quiz", "/subject/:id"];

// One student with sample data per worker, shared by its tests: these tests only look.
const test = base.extend<object, { seeded: { student: Student; subjectId: string } }>({
  seeded: [
    // Playwright insists on a destructured first argument; nothing in it is needed.
    async ({ browserName: _ }, use) => {
      const student = await createStudent();
      await use({ student, subjectId: await addSampleData(student) });
    },
    { scope: "worker" },
  ],
});

async function check(page: Page, route: string, path: string) {
  const found: Faults = { sideways: [], axe: [] };
  const rules = new Set<string>();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: AXE_AT[width] ?? "light", reducedMotion: "reduce" });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Loading...")).toHaveCount(0);
    // The page must be the one asked for, not a redirect to the sign-in form.
    expect(new URL(page.url()).pathname).toBe(path);

    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (extra > 0) found.sideways.push(width);

    if (AXE_AT[width]) {
      const { violations } = await new AxeBuilder({ page }).analyze();
      for (const { id, impact } of violations) {
        if (impact === "serious" || impact === "critical") rules.add(id);
      }
    }
  }
  found.axe = [...rules].sort();
  console.log(`FOUND ${JSON.stringify({ [route]: found })}`);
  expect(found, `${route}: compare with e2e/known-faults.json`).toEqual(known[route] ?? { sideways: [], axe: [] });
}

for (const route of SIGNED_OUT) {
  test(`${route} (signed out)`, async ({ page }) => check(page, route, route));
}

for (const route of SIGNED_IN) {
  test(`${route} (signed in)`, async ({ page, seeded }) => {
    await signInQuietly(page, seeded.student);
    await check(page, route, route.replace(":id", seeded.subjectId));
  });
}

test("the list of known faults names only pages that are checked", () => {
  const routes = [...SIGNED_OUT, ...SIGNED_IN];
  expect(Object.keys(known).filter((route) => !routes.includes(route))).toEqual([]);
});
