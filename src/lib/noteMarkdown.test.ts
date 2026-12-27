import { expect, it } from "vitest";
import { noteMarkdown } from "@/lib/noteMarkdown";
import { renderMarkdown } from "@/lib/safeHtml";

const cells = (html: string) =>
  [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("tr")].map((row) => [...row.children].map((cell) => cell.textContent!.trim()));

it("keeps a table through Markdown and back, also with bars, breaks and empty cells", () => {
  // As the editor saves it: a paragraph in every cell, and no thead.
  const html = "<p>Before</p><table><tbody><tr><th><p>Operator</p></th><th><p>Meaning</p></th></tr>"
    + "<tr><td><p><code>a || b</code></p></td><td><p>or</p><p>lazy</p></td></tr><tr><td><p>x | y</p></td><td><p></p></td></tr></tbody></table><p>After</p>";
  const markdown = noteMarkdown(html);
  expect(markdown).toContain("| Operator | Meaning |\n| --- | --- |\n");
  const back = renderMarkdown(markdown);
  expect(cells(back)).toEqual([["Operator", "Meaning"], ["a || b", "or lazy"], ["x | y", ""]]);
  expect(back).toMatch(/<p>Before<\/p>[\s\S]*<\/table>\s*<p>After<\/p>/);
});

it("reads the tables that the AI wrote", () => {
  const markdown = "## Types\n\n| Type | Size |\n| --- | --- |\n| int | 32 |";
  expect(noteMarkdown(renderMarkdown(markdown))).toBe(markdown);
});

it("keeps headings and code", () => {
  expect(noteMarkdown("<h1>Loops</h1><pre><code>for (;;) {}</code></pre>")).toBe("# Loops\n\n```\nfor (;;) {}\n```");
});
