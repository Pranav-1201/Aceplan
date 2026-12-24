import { looksLikeText } from "@/lib/fileText";

// What may be uploaded to the private bucket (roadmap B20, D31). The bucket enforces the types and sizes
// too (migration 20261225100000); here the student hears about it before a long upload.
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_ACCOUNT_BYTES = 100 * 1024 * 1024;

const startsWith = (...expected: number[]) => (bytes: Uint8Array) => expected.every((value, i) => bytes[i] === value);
const text = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);
const oldOffice = startsWith(0xd0, 0xcf, 0x11, 0xe0);
const zip = startsWith(0x50, 0x4b, 0x03, 0x04); // docx and pptx are zip files

// Ending: the type to store, and how the file has to begin. The type a browser reports is not used: it is
// empty for some files, and comes from the ending anyway.
const KINDS: Record<string, { type: string; fits: (start: Uint8Array) => boolean }> = {
  // A PDF may have a little junk before its mark.
  pdf: { type: "application/pdf", fits: (bytes) => text(bytes).includes("%PDF-") },
  doc: { type: "application/msword", fits: oldOffice },
  docx: { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fits: zip },
  ppt: { type: "application/vnd.ms-powerpoint", fits: oldOffice },
  pptx: { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation", fits: zip },
  txt: { type: "text/plain", fits: (bytes) => looksLikeText(new TextDecoder().decode(bytes, { stream: true })) },
  jpg: { type: "image/jpeg", fits: startsWith(0xff, 0xd8, 0xff) },
  jpeg: { type: "image/jpeg", fits: startsWith(0xff, 0xd8, 0xff) },
  png: { type: "image/png", fits: startsWith(0x89, 0x50, 0x4e, 0x47) },
  mp4: { type: "video/mp4", fits: (bytes) => text(bytes.slice(4, 8)) === "ftyp" },
  mp3: { type: "audio/mpeg", fits: (bytes) => text(bytes.slice(0, 3)) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) },
};

export const STORED_TYPES = [...new Set(Object.values(KINDS).map(({ type }) => type))];

/** For the "accept" of a file input. */
export const accept = (...endings: string[]) => endings.map((ending) => `.${ending}`).join(",");
export const MATERIAL_FILES = accept(...Object.keys(KINDS));
export const DOCUMENT_FILES = accept("pdf", "doc", "docx");
export const CERTIFICATE_FILES = accept("pdf", "jpg", "jpeg", "png");

/** A file that will not be stored, with the reason in words for the student. */
export class UploadRefused extends Error {}

/** For the `explain` of useChange(). */
export const explainUpload = (error: unknown) => (error instanceof UploadRefused ? error.message : null);

/** Answers the ending and type to store the file under, or throws UploadRefused. */
export async function checkUpload(file: File): Promise<{ ending: string; type: string }> {
  const ending = /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase() ?? "";
  // hasOwn, because a name such as "a.constructor" would find something in any object.
  const kind = Object.prototype.hasOwnProperty.call(KINDS, ending) ? KINDS[ending] : undefined;
  if (!kind) throw new UploadRefused(`${file.name}: this kind of file cannot be stored. Use PDF, Word, PowerPoint, text, JPEG, PNG, MP4 or MP3.`);
  if (file.size > MAX_FILE_BYTES) throw new UploadRefused(`${file.name} is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB.`);
  if (file.size === 0) throw new UploadRefused(`${file.name} is empty.`);
  if (!kind.fits(new Uint8Array(await file.slice(0, 1024).arrayBuffer()))) {
    throw new UploadRefused(`${file.name} is damaged, or is not really a .${ending} file.`);
  }
  return { ending, type: kind.type };
}
