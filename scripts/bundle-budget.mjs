// Roadmap Q9: fails when the JavaScript every visitor downloads first grows past the budget.
// Run after `npm run build` (CI does). If a change really needs the space, raise the number in the
// same pull request and say why; first check whether the code could load later instead.
import { readFileSync, statSync } from "node:fs";

const BUDGET_KB = Number(process.argv[2] ?? 500);

const html = readFileSync("dist/index.html", "utf8");
const files = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((match) => match[1]);
if (files.length === 0) throw new Error("No script found in dist/index.html; has the build changed?");

const size = files.reduce((total, file) => total + statSync(`dist/${file}`).size, 0) / 1000;
console.log(`First load: ${size.toFixed(2)} kB of ${BUDGET_KB} kB (${files.join(", ")})`);
if (!(size <= BUDGET_KB)) {
  console.error("Over the bundle budget. See scripts/bundle-budget.mjs.");
  process.exit(1);
}
