// A note as a page of its own, for printing and for Word. Such a page cannot see the app's design
// tokens, so it uses plain named colours.

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** `content` is HTML from the editor; `title` is plain text the student typed. */
export function noteDocument(title: string, content: string): string {
  const name = escapeHtml(title);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${name}</title><style>
body{font-family:Calibri,system-ui,sans-serif;max-width:800px;margin:0 auto;padding:2rem;line-height:1.6}
h1,h2,h3{margin-top:1.5em}
table{border-collapse:collapse;width:100%}
td,th{border:1px solid silver;padding:8px}
mark{background:yellow}
ul,ol{padding-left:1.5em}
</style></head><body><h1>${name}</h1>${content}</body></html>`;
}
