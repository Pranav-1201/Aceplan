// The last step of `npm run build` (roadmap F25, S12 and the SEO items; decision D32). Turns the one HTML
// file Vite makes into what the host needs:
//   index.html, about.html, ...  the public pages with their text, title and description inside
//   app.html                     an empty page that starts the app, for every address behind the sign-in
//   404.html                     the same, sent with status 404 for addresses that do not exist
//   _redirects, _headers         rules for Cloudflare Pages
//   sw.js                        keeps the app in the browser, for the time without a connection
//   sitemap.xml                  only when SITE_URL is set, because it needs full addresses
// Usage: node scripts/prerender.mjs [folder of the build, default "dist"] [folder of the server build, default "dist-ssr"]
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [dist = "dist", server = "dist-ssr"] = process.argv.slice(2);
const siteUrl = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : null;
const { pages, supabaseUrl } = await import(pathToFileURL(resolve(server, "prerender.js")).href);

const template = readFileSync(join(dist, "index.html"), "utf8");
const write = (name, text) => writeFileSync(join(dist, name), text);
const escape = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
// Fails instead of silently leaving something out when index.html changes.
const replace = (html, pattern, text) => {
  if (!pattern.test(html)) throw new Error(`index.html no longer has ${pattern}`);
  return html.replace(pattern, () => text);
};
const ROOT = /<div id="root"><\/div>/;

for (const { path, title, description, html } of pages) {
  const fullTitle = title ? `${title} | AcePlan` : "AcePlan: every exam on one calendar";
  let page = replace(template, ROOT, `<div id="root" data-page="${path}">${html}</div>`);
  page = replace(page, /<title>[^<]*<\/title>/, `<title>${escape(fullTitle)}</title>`);
  page = replace(page, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escape(description)}" />`);
  page = replace(page, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${escape(fullTitle)}" />`);
  page = replace(page, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${escape(description)}" />`);
  if (siteUrl) {
    page = replace(page, /<\/head>/, [
      `  <link rel="canonical" href="${siteUrl}${path}" />`,
      `    <meta property="og:url" content="${siteUrl}${path}" />`,
      `    <meta property="og:image" content="${siteUrl}/share.png" />`,
      `    <meta property="og:image:alt" content="AcePlan: every exam on one calendar" />`,
      "  </head>",
    ].join("\n"));
    page = replace(page, /<meta name="twitter:card" content="summary" \/>/, '<meta name="twitter:card" content="summary_large_image" />');
  }
  write(path === "/" ? "index.html" : `${path.slice(1)}.html`, page);
}

const shell = replace(template, /<\/head>/, '  <meta name="robots" content="noindex" />\n  </head>');
write("app.html", shell);
write("404.html", shell);

// Every address the app itself answers. src/lib/routes.test.ts compares this with src/App.tsx.
const APP_ROUTES = [
  "/auth", "/reset-password", "/dashboard", "/profile", "/portfolio", "/statistics", "/timetable", "/exams", "/my-subjects",
  "/ai-notes", "/quiz", "/subject/*",
];
write("_redirects", APP_ROUTES.map((route) => `${route} /app 200\n`).join(""));

const supabase = new URL(supabaseUrl).origin;
const policy = [
  "default-src 'none'",
  "script-src 'self'",
  // Several interface libraries write <style> elements while running.
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  // blob: is the picture being cropped. Pictures from other sites stay out of notes, so that text from an AI
  // cannot make the browser call an address of its choice.
  `img-src 'self' data: blob: ${supabase}`,
  // A PDF of the student, shown by the browser's own viewer (src/components/MaterialViewer.tsx).
  "frame-src blob:",
  `connect-src 'self' ${supabase}`,
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
write("_headers", `/*
  Content-Security-Policy: ${policy}
  Strict-Transport-Security: max-age=31536000
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  ! Access-Control-Allow-Origin
/assets/*
  Cache-Control: public, max-age=31536000, immutable
`);

// The service worker (roadmap ST9, decision D37). Pages come from the network first, so a new release shows at
// once; the kept app is used only when the network does not answer. The files have their content in their name
// and never change. A new release is kept beside the old one until the last tab with the old one is closed.
// The readers for PDF and Word (src/lib/readFile.ts) are left out: they are 2 MB and only serve the AI tools, which
// need a connection anyway.
const READERS = [/^readPdf-/, /^readWord-/, /^pdf\.worker/];
const assets = readdirSync(join(dist, "assets")).sort();
for (const reader of READERS) if (!assets.some((name) => reader.test(name))) throw new Error(`No file in the build is called ${reader}`);
const kept = ["/app", "/theme.js", "/favicon.svg", "/icon-192.png", "/manifest.webmanifest",
  ...assets.filter((name) => !READERS.some((reader) => reader.test(name))).map((name) => `/assets/${name}`)];
const contents = createHash("sha256");
for (const file of kept) contents.update(file).update(readFileSync(join(dist, file === "/app" ? "app.html" : file)));
write("sw.js", `const CACHE = "aceplan-${contents.digest("hex").slice(0, 16)}";
const FILES = ${JSON.stringify(kept)};
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "no-cache" })))));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)))));
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  if (request.mode === "navigate") event.respondWith(fetch(request).catch(() => caches.match("/app")));
  else event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)));
});
`);

if (siteUrl) {
  write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(({ path }) => `  <url><loc>${siteUrl}${path}</loc></url>`).join("\n")}
</urlset>
`);
  write("robots.txt", `${readFileSync(join(dist, "robots.txt"), "utf8").trimEnd()}\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
}
console.log(`Prerendered ${pages.length} pages${siteUrl ? ` for ${siteUrl}` : "; SITE_URL is not set, so without full addresses"}`);
