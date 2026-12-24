// Tags of materials, and which files the app can show by itself (roadmap ST20).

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
