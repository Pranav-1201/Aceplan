// The one way to an AI model (roadmap B26, B19 and B12). Every AI function is `Deno.serve(aiEndpoint(...))`,
// and this file does what they have in common: sign-in, the switch, the daily budget, the call and the log.
//
// The provider is a setting. Any service with OpenAI's "chat completions" format works; no address and no
// model is written in the code, because providers retire models. docs/DEPLOYMENT.md lists the settings.
import { z } from "https://esm.sh/zod@4.6.7/v4";
import { requireUser, type SignedInUser } from "./auth.ts";
import { AI_OFF, GENERIC_ERROR, corsHeadersFor, isOn, jsonResponse, parseAllowedOrigins, parseLimit } from "./http.ts";

/** Ends a request with a message for the student. `outcome` is what the log says. */
export class Refusal extends Error {
  constructor(readonly status: number, message: string, readonly outcome = "refused") {
    super(message);
  }
}

const UNEXPECTED = "The AI returned an unexpected answer. Please try again.";
const TIMEOUT_MS = 120_000;
const LONGEST_WAIT_S = 45;

type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export interface Question {
  /** What the model has to do. Never contains anything a student wrote. */
  system: string;
  user: string | Part[];
}

export interface Ai {
  /** One reply that fits the schema. With `picture`, the model that reads pictures answers. */
  json<T extends z.ZodType>(schema: T, question: Question, picture?: boolean): Promise<z.output<T>>;
  /** The reply as it is written, in the provider's event stream. */
  stream(question: Question): Promise<ReadableStream<Uint8Array>>;
}

function setting(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

// Read for every call, so that a test can change them.
function settings(picture: boolean) {
  const kind = picture ? "VISION" : "TEXT";
  return {
    address: `${setting("AI_BASE_URL").replace(/\/+$/, "")}/chat/completions`,
    key: setting("AI_API_KEY"),
    model: setting(`AI_${kind}_MODEL`),
    // Fields that only some providers know, such as {"reasoning_effort":"low"}.
    extra: JSON.parse(Deno.env.get(`AI_${kind}_EXTRA`) || "{}"),
    maxTokens: parseLimit(Deno.env.get("AI_MAX_OUTPUT_TOKENS"), 4000),
    // "schema": the provider holds the model to the shape. Not every model can, and none is known to for
    // pictures. Without it the shape is described to the model. The reply is checked either way.
    strict: !picture && Deno.env.get("AI_JSON_MODE") === "schema",
  };
}

async function takeCall(session: SignedInUser) {
  const { data, error } = await session.client.rpc("take_ai_call");
  if (error) throw new Error(`The budget could not be checked: ${error.message}`);
  if (data === "ok") return;
  throw data === "everyone"
    ? new Refusal(429, "AcePlan's AI calls for today are used up. Please try again tomorrow.", "budget of everyone")
    : new Refusal(429, "Your AI calls for today are used up. Please try again tomorrow.", "budget of student");
}

async function call(session: SignedInUser, question: Question, picture: boolean, more: Record<string, unknown>) {
  const { address, key, model, extra, maxTokens } = settings(picture);
  // Last, so that nothing is counted when a setting is missing.
  await takeCall(session);
  const request = {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      max_completion_tokens: maxTokens,
      ...extra,
      ...more,
      model,
      messages: [{ role: "system", content: question.system }, { role: "user", content: question.user }],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS), // One limit for both tries together.
  };
  let response = await fetch(address, request);
  // The free plans count tokens a minute for everybody together, so two students at once are enough for a 429.
  // The provider says when it has room again. Within a minute that is worth waiting for, once, and the student's
  // call is not counted twice. A longer wait means that the provider's day is used up.
  const wait = response.status === 429 ? Number(response.headers.get("Retry-After")) : 0;
  if (wait > 0 && wait <= LONGEST_WAIT_S) {
    await response.body?.cancel();
    await new Promise((done) => setTimeout(done, wait * 1000));
    response = await fetch(address, request);
  }
  if (response.ok) return response;
  // The provider's explanation can repeat the student's text, so only its number is logged.
  await response.body?.cancel();
  const outcome = `provider ${response.status}`;
  if (response.status === 429) throw new Refusal(429, "The AI service is busy. Please try again in a minute.", outcome);
  if (response.status === 413) throw new Refusal(413, "This is too much text for one AI call. Use a shorter part.", outcome);
  throw new Refusal(502, GENERIC_ERROR, outcome);
}

const completion = z.object({
  choices: z.array(z.object({ finish_reason: z.string().nullish(), message: z.object({ content: z.string() }) })).min(1),
});

async function askForJson<T extends z.ZodType>(session: SignedInUser, schema: T, question: Question, picture: boolean) {
  const shape = z.toJSONSchema(schema);
  delete shape.$schema;
  const { strict } = settings(picture);
  const response = await call(
    session,
    { ...question, system: `${question.system}\n\nAnswer with one JSON object and nothing else. It has to fit this JSON schema:\n${JSON.stringify(shape)}` },
    picture,
    { response_format: strict ? { type: "json_schema", json_schema: { name: "reply", strict: true, schema: shape } } : { type: "json_object" } },
  );
  const reply = completion.safeParse(await response.json().catch(() => null));
  if (!reply.success) throw new Refusal(502, UNEXPECTED, "reply without content");
  const [{ finish_reason, message }] = reply.data.choices;
  if (finish_reason === "length") throw new Refusal(502, "The AI's answer became too long. Use less text or a shorter quiz.", "reply cut off");
  let content: unknown;
  try {
    content = JSON.parse(message.content);
  } catch {
    throw new Refusal(502, UNEXPECTED, "reply is not JSON");
  }
  const checked = schema.safeParse(content);
  if (!checked.success) throw new Refusal(502, UNEXPECTED, "reply does not fit");
  return checked.data;
}

/**
 * Makes the handler of one AI function. `work` gets the request's JSON and the AI, and returns what to send
 * back: an event stream, or anything else as JSON. It checks its input itself and throws a Refusal.
 */
export function aiEndpoint(name: string, work: (body: Record<string, unknown>, ai: Ai) => Promise<unknown>) {
  return async (req: Request): Promise<Response> => {
    const cors = corsHeadersFor(req.headers.get("Origin"), parseAllowedOrigins(Deno.env.get("ALLOWED_ORIGINS")));
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });

    const start = Date.now();
    // One line for each request (B12): never who asked, what was sent or what came back.
    const answer = (outcome: string, response: Response) => {
      console.log(JSON.stringify({ function: name, outcome, status: response.status, ms: Date.now() - start }));
      return response;
    };
    try {
      // A valid token is not enough, because the public key is one too: it has to be a real student.
      const session = await requireUser(req);
      if (!session) throw new Refusal(401, "Please sign in to use this feature.", "not signed in");
      if (!isOn(Deno.env.get("AI_TOOLS"))) throw new Refusal(503, AI_OFF, "switched off");
      const body = await req.json().catch(() => null);
      if (typeof body !== "object" || body === null || Array.isArray(body)) throw new Refusal(400, "Invalid request.");

      const result = await work(body, {
        json: (schema, question, picture = false) => askForJson(session, schema, question, picture),
        stream: async (question) => (await call(session, question, false, { stream: true })).body!,
      });
      return answer("ok", result instanceof ReadableStream
        ? new Response(result, { headers: { ...cors, "Content-Type": "text/event-stream" } })
        : jsonResponse(200, result, cors));
    } catch (error) {
      if (error instanceof Refusal) return answer(error.outcome, jsonResponse(error.status, { error: error.message }, cors));
      console.error(`${name}:`, error instanceof Error ? error.message : "unknown error");
      return answer("error", jsonResponse(500, { error: GENERIC_ERROR }, cors));
    }
  };
}
