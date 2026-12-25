import { looksLikeText } from "@/lib/fileText";
import { MAX_FILE_BYTES, accept } from "@/lib/uploads";

// Reads the text of a file for the AI tools (roadmap F7, decision D12). Everything happens in the browser: the
// file itself is never sent to the AI. The two libraries are large, so they load at the first such file.

const TEXT = ["txt", "md", "markdown", "csv"];
export const READABLE_FILES = accept("pdf", "docx", ...TEXT);

const endingOf = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? "";
export const isReadable = (name: string) => ["pdf", "docx", ...TEXT].includes(endingOf(name));

/** A file without text for us, with the reason in words for the student. */
export class Unreadable extends Error {}

/** The text, page by page. Only a PDF has more than one. `title` is what the student calls the file. */
export async function readPages(file: Blob, name: string, title = name): Promise<string[]> {
  const ending = endingOf(name);
  if (!isReadable(name)) throw new Unreadable(`${title}: only PDF, Word (.docx) and text files can be read. Save the file as one of these, or paste the text.`);
  if (file.size > MAX_FILE_BYTES) throw new Unreadable(`${title} is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB.`);
  let pages: string[];
  try {
    if (ending === "pdf") pages = await (await import("@/lib/readPdf")).readPdf(await file.arrayBuffer());
    else if (ending === "docx") pages = [await (await import("@/lib/readWord")).readWord(await file.arrayBuffer())];
    else pages = [await file.text()].filter(looksLikeText);
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") throw new Unreadable(`${title} is protected with a password. Save it without one first.`);
    console.error("Could not read a file:", error);
    throw new Unreadable(`${title} could not be read. It may be damaged.`);
  }
  if (pages.every((page) => page.trim() === "")) {
    throw new Unreadable(ending === "pdf" ? `${title} holds only pictures of text, such as a scan. Paste the text instead.` : `${title} holds no text.`);
  }
  return pages;
}
