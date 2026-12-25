import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PUBLIC_PAGES } from "./publicPages";

const read = (file: string) => readFileSync(file, "utf8");
const quoted = (text: string) => [...text.matchAll(/"(\/[^"]*)"/g)].map((match) => match[1]);

describe("addresses", () => {
  const inApp = [...read("src/App.tsx").matchAll(/<Route path="([^"*]+)"/g)].map((match) => match[1].replace(/:\w+/, "*"));
  const served = quoted(/const APP_ROUTES = \[([^\]]*)\]/.exec(read("scripts/prerender.mjs"))![1]);

  it("are all known to the host, which answers 404 for any other", () => {
    expect(inApp.length).toBeGreaterThan(10);
    expect([...served, ...Object.keys(PUBLIC_PAGES)].sort()).toEqual([...inApp].sort());
  });
});
