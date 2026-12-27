// Tags and order of materials, and which files the app can show by itself (roadmap ST20).

const MAX_TAGS = 20; // The limit in the database.
export const MAX_TAG_LENGTH = 40;

/** Tags as typed, separated by commas. The same word twice counts once, however it is written. */
export function readTags(text: string): string[] {
  const tags = new Map<string, string>();
  for (const tag of text.split(",").map((part) => part.trim()).filter(Boolean)) {
    if (!tags.has(tag.toLowerCase())) tags.set(tag.toLowerCase(), tag);
  }
  return [...tags.values()];
}
export const tagProblem = (text: string): string | null => {
  const tags = readTags(text);
  if (tags.length > MAX_TAGS) return `Use at most ${MAX_TAGS} tags`;
  return tags.some((tag) => tag.length > MAX_TAG_LENGTH) ? `Use at most ${MAX_TAG_LENGTH} characters for each tag` : null;
};

/** For sort(): by title, with numbers by their size, so "Week 2" comes before "Week 10". */
export const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title, undefined, { numeric: true });

export type Viewer = { kind: "pdf" | "picture" | "text"; type: string };
const VIEWERS: Record<string, Viewer> = {
  pdf: { kind: "pdf", type: "application/pdf" },
  jpg: { kind: "picture", type: "image/jpeg" },
  jpeg: { kind: "picture", type: "image/jpeg" },
  png: { kind: "picture", type: "image/png" },
  txt: { kind: "text", type: "text/plain" },
};
/** How to show a stored file, or null when it has to be opened outside the app. */
export const viewerFor = (path: string): Viewer | null => {
  const ending = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  return Object.prototype.hasOwnProperty.call(VIEWERS, ending) ? VIEWERS[ending] : null;
};

/**
 * The name to save a stored file under, or null when the browser should show or play it instead.
 * Only Word and PowerPoint files get one: no browser shows them, and storage knows them by a random name.
 */
export const saveName = (title: string, path: string): string | null => {
  const ending = /\.(docx?|pptx?)$/i.exec(path)?.[0].toLowerCase();
  if (!ending) return null;
  return title.toLowerCase().endsWith(ending) ? title : `${title}${ending}`;
};
