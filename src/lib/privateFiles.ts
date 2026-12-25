import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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
 */
export async function openPrivateFile(path: string, seconds = DOCUMENT_LINK_SECONDS): Promise<void> {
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
    tab.location.replace(data.signedUrl);
  } catch (error) {
    console.error("Could not open private file:", error);
    tab.close();
    toast.error("Could not open the file. Please try again.");
  }
}
