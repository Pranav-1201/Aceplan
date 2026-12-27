import Turndown from "turndown";

// A saved note is HTML; the AI and the download get it as Markdown. Every such place calls this, because Turndown
// alone runs the cells of a table together.
export function noteMarkdown(html: string): string {
  const turndown = new Turndown({ headingStyle: "atx", codeBlockStyle: "fenced" });
  turndown.addRule("cell", {
    filter: ["th", "td"],
    // A line break would end the row, and a "|" would start another cell.
    replacement: (content) => `| ${content.trim().replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|")} `,
  });
  turndown.addRule("row", {
    filter: "tr",
    replacement: (content, node) => {
      const row = node as HTMLTableRowElement;
      const first = row.closest("table")?.querySelector("tr") === row;
      return `${content}|\n${first ? `${"| --- ".repeat(row.children.length)}|\n` : ""}`;
    },
  });
  turndown.addRule("rows", { filter: ["thead", "tbody", "tfoot"], replacement: (content) => content });
  turndown.addRule("table", { filter: "table", replacement: (content) => `\n\n${content.trim()}\n\n` });
  return turndown.turndown(html).trim();
}
