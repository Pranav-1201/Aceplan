// The ready-made build for browsers. The other one expects Node, also in the tests.
import mammoth from "mammoth/mammoth.browser.min.js";

/** The text of a .docx file, without its pictures. Loaded by readFile.ts. */
export async function readWord(arrayBuffer: ArrayBuffer): Promise<string> {
  return (await mammoth.extractRawText({ arrayBuffer })).value.trim();
}
