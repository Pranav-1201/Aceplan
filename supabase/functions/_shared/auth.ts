// Deno-only helper for the edge functions that spend money (AI). It proves the caller is a
// real signed-in user. A valid JWT alone is not enough: the older public anon key is itself a
// valid JWT, so it must be rejected here. The pure parts live in ./http.ts and are unit tested.
// Pinned to an exact version (finding S14): "@2" floats, so a new release could change behaviour
// with no change in this repository. Keep it equal to the version in package-lock.json; the
// wiring test (../functions.wiring.test.ts) fails if they differ. Resolves on esm.sh (checked).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.78.0";
import { apiKey, bearerToken } from "./http.ts";

export type SignedInUser = {
  user: { id: string; email?: string };
  // A client that acts as this user (row level security applies to everything it does).
  client: ReturnType<typeof createClient>;
};

// Returns the signed-in user and a client acting as them, or null when the request carries no
// token, an invalid token, or a token that does not belong to a user (such as the anon key).
export async function requireUser(req: Request): Promise<SignedInUser | null> {
  const token = bearerToken(req.headers.get("Authorization"));
  if (!token) return null;

  const publicKey = apiKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"), Deno.env.get("SUPABASE_ANON_KEY"));
  if (!publicKey) throw new Error("No public Supabase key is available to this function");

  const client = createClient(Deno.env.get("SUPABASE_URL")!, publicKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });

  // getUser asks the auth server to validate the token, so a forged or expired one fails.
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;

  return { user: { id: data.user.id, email: data.user.email }, client };
}

// A client that no policy holds back. Only delete-account uses it, for the one thing a student cannot do
// as themselves; the wiring test fails when another function starts to.
export function adminClient(): ReturnType<typeof createClient> {
  const secretKey = apiKey(Deno.env.get("SUPABASE_SECRET_KEYS"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
  if (!secretKey) throw new Error("No secret Supabase key is available to this function");
  return createClient(Deno.env.get("SUPABASE_URL")!, secretKey, { auth: { persistSession: false } });
}
