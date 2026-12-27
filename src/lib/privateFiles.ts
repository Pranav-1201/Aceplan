import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { GUEST } from "@/data/guest";
import { MAX_ACCOUNT_BYTES, UploadRefused, checkUpload } from "@/lib/uploads";

// Personal files (study materials, resumes, certificates) live in a private bucket. The database
// stores only the path inside it; a link is made at the moment of the click and then expires.
// Profile pictures are the one public exception and have their own bucket. See D20.
export const PRIVATE_BUCKET = "study-materials";
export const AVATAR_BUCKET = "avatars";

/** Long enough for a PDF viewer to finish loading; a copied link is useless soon after. */
export const DOCUMENT_LINK_SECONDS = 5 * 60;
/** Materials can be video, and the player keeps requesting the same link while it plays. */
export const MATERIAL_LINK_SECONDS = 60 * 60;

/**
 * Opens a private file in a new tab. Call it directly from a click handler.
 *
 * The empty tab is opened before the first await on purpose: a tab opened later no longer counts
 * as part of the click, and browsers block it.
 *
 * With `saveAs` the browser saves the file under that name instead of showing it.
 */
export async function openPrivateFile(path: string, seconds = DOCUMENT_LINK_SECONDS, saveAs?: string): Promise<void> {
  const tab = window.open("", "_blank");
  if (!tab) {
    toast.error("Your browser blocked the new tab. Allow pop-ups for this site and try again.");
    return;
  }
  // The file is user-uploaded content; do not give it a handle on the app's own tab.
  tab.opener = null;

  try {
    const { data, error } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrl(path, seconds);
    if (error) throw error;
    // Not the `download` option of createSignedUrl: it leaves "&" and "#" as they are, which cuts the name off there.
    tab.location.replace(saveAs ? `${data.signedUrl}&download=${encodeURIComponent(saveAs)}` : data.signedUrl);
  } catch (error) {
    console.error("Could not open private file:", error);
    tab.close();
    toast.error("Could not open the file. Please try again.");
  }
}

/**
 * Uploads into the student's own folder and answers the path to store. The name is replaced, the ending kept.
 * Throws UploadRefused when the file is not allowed or the student's space is full.
 */
export async function uploadPrivateFile(account: string, file: File, folder = ""): Promise<string> {
  if (account === GUEST) throw new UploadRefused("Files need an account. Sign in to add them; your work here can come along.");
  const { ending, type } = await checkUpload(file);
  const path = `${account}/${folder}${crypto.randomUUID()}.${ending}`;
  // supabase-js ignores contentType for a File and sends the type the browser gave it, so that is replaced.
  const { error } = await supabase.storage.from(PRIVATE_BUCKET).upload(path, file.slice(0, file.size, type));
  // Before the upload the policy refuses, after it the trigger, each in its own words. The folder is the
  // student's own, so the policy can only mean the space.
  if (error && /row-level security|space for files is full/.test(error.message)) {
    throw new UploadRefused(`Your ${MAX_ACCOUNT_BYTES / 1024 / 1024} MB for files are full. Delete some files first.`);
  }
  if (error) throw error;
  return path;
}

/** The file itself, to show it inside the app. */
export async function downloadPrivateFile(path: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(PRIVATE_BUCKET).download(path);
  if (error) throw error;
  return data;
}

/** The bytes the student's private files take up, of MAX_ACCOUNT_BYTES. */
export async function storageUsed(): Promise<number> {
  const { data, error } = await supabase.rpc("storage_used");
  if (error) throw error;
  return data;
}

/** Deletes files whose rows are gone. A failure is only logged: the student can do nothing about it. */
export async function removePrivateFiles(paths: (string | null)[]): Promise<void> {
  const files = paths.filter((path): path is string => !!path);
  if (files.length === 0) return;
  const { error } = await supabase.storage.from(PRIVATE_BUCKET).remove(files);
  if (error) console.error("Could not delete files:", error);
}

/** Uploads a profile picture and answers its public address. */
export async function uploadAvatar(account: string, image: Blob): Promise<string> {
  const path = `${account}/avatar.jpg`;
  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, image, { upsert: true, contentType: "image/jpeg" });
  if (error) throw error;
  // The path never changes, so without a new ending browsers would keep showing the old picture.
  return `${supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
}
