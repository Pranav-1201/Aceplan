import { emptyFolder } from "../_shared/accountFiles.ts";
import { adminClient, requireUser } from "../_shared/auth.ts";
import { GENERIC_ERROR, corsHeadersFor, jsonResponse, parseAllowedOrigins } from "../_shared/http.ts";

// Deletes the account of the caller, with all rows and files (roadmap B21). Called by the Profile page.
// It cannot be asked to delete anyone else: the account comes from the verified token, and nothing is
// read from the request itself.
const allowedOrigins = parseAllowedOrigins(Deno.env.get("ALLOWED_ORIGINS"));

Deno.serve(async (req) => {
  const cors = corsHeadersFor(req.headers.get("Origin"), allowedOrigins);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return jsonResponse(405, { error: "Use POST." }, cors);

  try {
    const session = await requireUser(req);
    if (!session) return jsonResponse(401, { error: "Please sign in first." }, cors);
    const { user, client } = session;

    // Files first: no database link reaches them, and Supabase refuses to delete an account that owns
    // files. When this fails the account still exists, so the student can simply try again.
    // Done as the student, so the storage policies keep it inside their own folder.
    await emptyFolder(client.storage.from("study-materials"), user.id);
    await emptyFolder(client.storage.from("avatars"), user.id);

    // Every table is linked to the account and goes with it (migration 20261225000000).
    const { error } = await adminClient().auth.admin.deleteUser(user.id);
    if (error) throw error;
    return jsonResponse(200, { deleted: true }, cors);
  } catch (error) {
    console.error("delete-account failed:", error);
    return jsonResponse(500, { error: GENERIC_ERROR }, cors);
  }
});
