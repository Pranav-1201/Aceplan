import { expect, test } from "@playwright/test";

// What the host sends, before any script runs (roadmap F25, S12 and SEO). Served by Cloudflare's own local
// server, see playwright.config.ts.

test.describe("public pages", () => {
  for (const [path, words] of [["/", "Every exam on one calendar"], ["/about", "How the plan is made"], ["/privacy", "What is stored"], ["/terms", "Check what matters"], ["/contact", "What helps"]]) {
    test(`${path} has its text, title and address in the HTML`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const html = await response.text();
      expect(html).toContain(words);
      expect(html).toContain(`<link rel="canonical" href="http://localhost:8080${path}" />`);
      expect(html).not.toContain("noindex");
    });
  }

  test("each has its own title and description", async ({ request }) => {
    const pages = await Promise.all(["/", "/about", "/privacy", "/terms", "/contact"].map(async (path) => (await request.get(path)).text()));
    for (const pattern of [/<title>(.*?)<\/title>/, /<meta name="description" content="(.*?)"/]) {
      expect(new Set(pages.map((html) => pattern.exec(html)![1])).size).toBe(pages.length);
    }
  });

  test("the text stays while the code loads", async ({ page }) => {
    // Holds every script of the app back except the first one.
    await page.route(/\/assets\/Index-.*\.js/, async (route) => { await new Promise((done) => setTimeout(done, 1500)); await route.continue(); });
    await page.goto("/", { waitUntil: "commit" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Loading...")).toHaveCount(0);
  });
});

test("addresses of the app open the app and are kept out of search results", async ({ request }) => {
  for (const path of ["/auth", "/timetable", "/subject/some-id"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain("noindex");
  }
});

test("unknown addresses answer 404", async ({ request }) => {
  for (const path of ["/no-such-page", "/assets/old-chunk.js"]) expect((await request.get(path)).status()).toBe(404);
});

test("the service worker keeps files that exist", async ({ request }) => {
  const script = await (await request.get("/sw.js")).text();
  const files: string[] = JSON.parse(/const FILES = (\[.*\]);/.exec(script)![1]);
  expect(files.length).toBeGreaterThan(20);
  for (const file of files) expect((await request.get(file, { maxRedirects: 0 })).status(), file).toBe(200);
});

test("security headers are on every page", async ({ request }) => {
  for (const path of ["/", "/dashboard", "/no-such-page"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["content-security-policy"], path).toContain("default-src 'none'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"]).not.toMatch(/script-src[^;]*unsafe/);
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  }
});

test("search engines get a site map, and the app can be installed", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: http://localhost:8080/sitemap.xml");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("<loc>http://localhost:8080/privacy</loc>");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  for (const { src } of [...manifest.icons, { src: "/icon-180.png" }, { src: "/share.png" }]) {
    const response = await request.get(src);
    expect(response.headers()["content-type"], src).toBe("image/png");
  }
});

test("an uncaught error reaches the database", async ({ page }) => {
  await page.goto("/about");
  const answer = page.waitForResponse(/rpc\/report_error/);
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent("error", { message: "forced by a test", filename: `${location.origin}/a.js` })));
  expect((await answer).ok()).toBe(true);
  const count = await page.request.post(`${process.env.VITE_SUPABASE_URL}/rest/v1/rpc/recent_error_count`, {
    headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY! }, data: {},
  });
  expect(await count.json()).toBeGreaterThan(0);
});
