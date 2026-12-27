// @vitest-environment node
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

// Runs the real AI functions against a small server that plays the provider (roadmap Phase 8, B26, B19, B9,
// B12). Only the sign-in and the database are replaced. What a real model writes is not tested here.

const student = vi.hoisted(() => ({ signedIn: true, budget: "ok", calls: 0 }));
vi.mock("./_shared/auth.ts", () => ({
  requireUser: async () => student.signedIn
    ? { user: { id: "u1" }, client: { rpc: async (name: string) => {
      if (name !== "take_ai_call") throw new Error(name);
      student.calls++;
      return { data: student.budget, error: null };
    } } }
    : null,
}));

interface Asked { headers: IncomingHttpHeaders; url?: string; body: { model: string; stream?: boolean; response_format?: { type: string; json_schema?: { strict: boolean } }; messages: { role: string; content: unknown }[]; [more: string]: unknown } }
interface Provider { server: Server; address: string; asked: Asked[]; answer: { status: number; content: string; finish?: string }; /** Refuses the next call, with this Retry-After. */ busy?: string }

async function startProvider(): Promise<Provider> {
  const provider = { asked: [], answer: { status: 200, content: "{}" } } as unknown as Provider;
  provider.server = createServer((req, res) => {
    let text = "";
    req.on("data", (part) => (text += part)).on("end", () => {
      const body = JSON.parse(text);
      provider.asked.push({ headers: req.headers, url: req.url, body });
      if (provider.busy) {
        res.writeHead(429, { "Retry-After": provider.busy }).end();
        provider.busy = undefined;
        return;
      }
      const { status, content, finish = "stop" } = provider.answer;
      res.statusCode = status;
      if (status !== 200) return res.end(JSON.stringify({ error: { message: `refused: ${text}` } }));
      if (body.stream) return res.end(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\ndata: [DONE]\n\n`);
      res.end(JSON.stringify({ choices: [{ finish_reason: finish, message: { content } }] }));
    });
  });
  await new Promise<void>((done) => provider.server.listen(0, "127.0.0.1", done));
  provider.address = `http://127.0.0.1:${(provider.server.address() as AddressInfo).port}/v1`;
  return provider;
}

const env: Record<string, string | undefined> = {};
const handlers: Record<string, (req: Request) => Promise<Response>> = {};
let first: Provider, second: Provider;
const logged = vi.spyOn(console, "log").mockImplementation(() => {});
const problems = vi.spyOn(console, "error").mockImplementation(() => {});

beforeAll(async () => {
  [first, second] = await Promise.all([startProvider(), startProvider()]);
  let latest: (req: Request) => Promise<Response>;
  vi.stubGlobal("Deno", { env: { get: (name: string) => env[name] }, serve: (handler: typeof latest) => { latest = handler; } });
  const load = async (name: string, module: Promise<unknown>) => { await module; handlers[name] = latest; };
  await load("notes", import("./generate-ai-notes/index.ts"));
  await load("refine", import("./refine-ai-notes/index.ts"));
  await load("quiz", import("./generate-ai-quiz/index.ts"));
  await load("grade", import("./grade-ai-quiz/index.ts"));
  await load("timetable", import("./parse-timetable/index.ts"));
  await load("cards", import("./draft-flashcards/index.ts"));
});
afterAll(() => { first.server.close(); second.server.close(); vi.unstubAllGlobals(); });

beforeEach(() => {
  for (const name of Object.keys(env)) delete env[name];
  Object.assign(env, { AI_TOOLS: "on", AI_BASE_URL: first.address, AI_API_KEY: "key-1", AI_TEXT_MODEL: "text-1", AI_VISION_MODEL: "vision-1" });
  Object.assign(student, { signedIn: true, budget: "ok", calls: 0 });
  for (const provider of [first, second]) { provider.asked = []; provider.busy = undefined; provider.answer = { status: 200, content: "{}" }; }
});
afterEach(() => { logged.mockClear(); problems.mockClear(); });

const send = (name: string, body: unknown) =>
  handlers[name](new Request("http://functions.test", { method: "POST", body: JSON.stringify(body), headers: { Origin: "http://localhost:8080" } }));
const reply = (value: unknown) => { first.answer = { status: 200, content: typeof value === "string" ? value : JSON.stringify(value) }; };
const lastLog = () => JSON.parse(logged.mock.lastCall![0]);

const QUESTION = { question: "What is a vector?", options: ["An arrow", "A number", "A letter", "A colour"], correctAnswer: "A", explanation: "It has a direction." };
const WRITTEN = { question: "Explain a vector.", expectedAnswer: "Size and direction", keywords: ["size", "direction"] };
const QUIZ = { mcqs: [QUESTION], subjective: [WRITTEN] };
const CARDS = { cards: [{ front: "What is a vector?", back: "Something with a size and a direction." }] };
const PERIOD = { subject: "Optics", day_of_week: 1, start_time: "9:00", end_time: "10:00", location: null, teacher: null };
const MATERIAL = { materialContent: "A vector has a size and a direction." };
const PHOTO = { imageBase64: "AAAA", imageType: "image/png", existingSubjects: [{ name: "Optics" }] };

it("changes the provider through settings only", async () => {
  reply(CARDS);
  expect((await send("cards", MATERIAL)).status).toBe(200);
  second.answer = { status: 200, content: JSON.stringify(CARDS) };
  Object.assign(env, { AI_BASE_URL: `${second.address}/`, AI_API_KEY: "key-2", AI_TEXT_MODEL: "text-2", AI_JSON_MODE: "schema", AI_TEXT_EXTRA: '{"reasoning_effort":"low"}' });
  expect(await (await send("cards", MATERIAL)).json()).toEqual(CARDS);

  expect(first.asked).toHaveLength(1);
  expect(second.asked).toHaveLength(1);
  const [one, two] = [first.asked[0], second.asked[0]];
  expect([one.url, one.headers.authorization, one.body.model, one.body.response_format]).toEqual(["/v1/chat/completions", "Bearer key-1", "text-1", { type: "json_object" }]);
  expect([two.url, two.headers.authorization, two.body.model, two.body.reasoning_effort]).toEqual(["/v1/chat/completions", "Bearer key-2", "text-2", "low"]);
  expect(two.body.response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true, schema: { required: ["cards"], additionalProperties: false } } });
});

it("streams notes, and keeps the student's words out of the instructions", async () => {
  reply("# Vectors");
  const response = await send("notes", { ...MATERIAL, userPrompt: "Make it rhyme", preferences: { detailLevel: "Brief" } });
  expect(response.headers.get("Content-Type")).toBe("text/event-stream");
  expect(await response.text()).toContain("# Vectors");
  const [system, user] = first.asked[0].body.messages;
  expect(system.content).not.toMatch(/rhyme|A vector has/);
  expect(user.content).toContain("Make it rhyme");
  expect(user.content).toContain(MATERIAL.materialContent);

  expect(await (await send("refine", { currentContent: "# Old", instruction: "Shorter" })).text()).toContain("# Vectors");
});

it.each([["student", /^Your AI calls/], ["everyone", /^AcePlan's AI calls/]])("makes no call when the budget of %s is used up", async (budget, words) => {
  student.budget = budget;
  for (const [name, body] of [["notes", MATERIAL], ["quiz", MATERIAL], ["cards", MATERIAL], ["timetable", PHOTO]] as const) {
    const response = await send(name, body);
    expect(response.status).toBe(429);
    expect((await response.json()).error).toMatch(words);
  }
  expect(first.asked).toEqual([]);
});

it("refuses visitors, the switch being off, bad input and missing settings before anything is counted", async () => {
  student.signedIn = false;
  expect((await send("cards", MATERIAL)).status).toBe(401);
  student.signedIn = true;
  env.AI_TOOLS = undefined;
  expect((await send("cards", MATERIAL)).status).toBe(503);
  env.AI_TOOLS = "on";
  for (const [name, body] of [["cards", {}], ["cards", []], ["notes", { materialContent: "a".repeat(12_001) }], ["quiz", { materialContent: " " }],
    ["timetable", { ...PHOTO, imageType: "image/svg+xml" }], ["grade", {}], ["grade", { mcqs: [{}] }],
    ["grade", { ...quiz, userSubjectiveAnswers: ["a".repeat(4000), "a".repeat(4000)], subjective: quiz.subjective.map((one) => ({ ...one, expectedAnswer: "a".repeat(4000) })) }]] as const) {
    expect([name, (await send(name, body)).status]).toEqual([name, 400]);
  }
  env.AI_TEXT_MODEL = "";
  expect((await send("cards", MATERIAL)).status).toBe(500);
  expect(problems).toHaveBeenLastCalledWith("draft-flashcards:", "AI_TEXT_MODEL is not set");
  expect(student.calls).toBe(0);
  expect(first.asked).toEqual([]);
});

const wrongAnswers: [string, unknown, unknown][] = [
  ["cards", MATERIAL, "Here you are: " + JSON.stringify(CARDS)],
  ["cards", MATERIAL, "```json\n" + JSON.stringify(CARDS) + "\n```"],
  ["cards", MATERIAL, { cards: [] }],
  ["cards", MATERIAL, { cards: [{ front: "Q", back: " " }] }],
  ["quiz", MATERIAL, { mcqs: [QUESTION] }],
  ["quiz", MATERIAL, { ...QUIZ, mcqs: [{ ...QUESTION, options: ["One", "Two"] }] }],
  ["quiz", MATERIAL, { ...QUIZ, mcqs: [{ ...QUESTION, correctAnswer: "E" }] }],
  ["timetable", PHOTO, [PERIOD]],
  ["timetable", PHOTO, { periods: [{ ...PERIOD, day_of_week: 7 }] }],
  ["timetable", PHOTO, { periods: [{ ...PERIOD, start_time: "nine" }] }],
];
it.each(wrongAnswers)("%s refuses a reply that does not fit (%#)", async (name, body, content) => {
  reply(content);
  const response = await send(name, body);
  expect(response.status).toBe(502);
  expect((await response.json()).error).toContain("unexpected answer");
});

it("says why when the provider refuses or stops early, and logs nothing a student wrote", async () => {
  for (const [status, expected] of [[429, 429], [413, 413], [400, 502], [500, 502]]) {
    first.answer = { status, content: "" };
    expect((await send("cards", MATERIAL)).status).toBe(expected);
    expect(lastLog()).toMatchObject({ function: "draft-flashcards", outcome: `provider ${status}`, status: expected });
  }
  first.answer = { status: 200, content: '{"cards":[', finish: "length" };
  expect((await (await send("cards", MATERIAL)).json()).error).toContain("too long");
  expect(JSON.stringify([logged.mock.calls, problems.mock.calls])).not.toMatch(/vector|u1|key-1/);
});

it("waits once for a busy provider without counting the call twice, but not until tomorrow", async () => {
  reply(CARDS);
  first.busy = "0.01";
  expect(await (await send("cards", MATERIAL)).json()).toEqual(CARDS);
  expect([student.calls, first.asked.length]).toEqual([1, 2]);
  first.busy = "600";
  expect((await send("cards", MATERIAL)).status).toBe(429);
  expect([student.calls, first.asked.length]).toEqual([2, 3]);
});

it("shuffles the options and keeps the right one right", async () => {
  reply({ ...QUIZ, mcqs: Array(30).fill(QUESTION) });
  const { mcqs } = await (await send("quiz", MATERIAL)).json() as { mcqs: typeof QUESTION[] };
  for (const { options, correctAnswer } of mcqs) {
    expect(options["ABCD".indexOf(correctAnswer)]).toBe("An arrow");
    expect([...options].sort()).toEqual([...QUESTION.options].sort());
  }
  // One place for all 30 has a chance of 1 in 4 to the power of 29.
  expect(new Set(mcqs.map(({ correctAnswer }) => correctAnswer)).size).toBeGreaterThan(1);
});

it.each([{ explanation: "Option A has a direction." }, { options: ["An arrow", "A number", "A letter", "All of the above"] }, { options: ["An arrow", "A number", "A letter", "Both A and B"] }])(
  "leaves the order when the words depend on it (%#)", async (part) => {
    const question = { ...QUESTION, ...part };
    reply({ ...QUIZ, mcqs: Array(30).fill(question) });
    const { mcqs } = await (await send("quiz", MATERIAL)).json();
    expect(mcqs).toEqual(Array.from({ length: 30 }, (_, i) => ({ id: i + 1, ...question })));
  });

it("numbers the quiz itself", async () => {
  reply(QUIZ);
  vi.spyOn(Math, "random").mockReturnValueOnce(0.99).mockReturnValueOnce(0.99).mockReturnValueOnce(0.99); // Leaves the order.
  expect(await (await send("quiz", { ...MATERIAL, quizLevel: "detailed" })).json()).toEqual({
    mcqs: [{ id: 1, ...QUESTION }], subjective: [{ id: 1, ...WRITTEN, maxMarks: 2 }],
  });
  expect(first.asked[0].body.messages[0].content).toContain("exactly 5 questions for a short written answer");
});

it("reads a timetable with the model for pictures", async () => {
  env.AI_JSON_MODE = "schema";
  reply({ periods: [PERIOD] });
  expect(await (await send("timetable", PHOTO)).json()).toEqual({ periods: [{ ...PERIOD, start_time: "09:00" }] });
  expect(first.asked[0].body).toMatchObject({ model: "vision-1", response_format: { type: "json_object" } });
  expect(first.asked[0].body.messages[1].content).toContainEqual({ type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } });
});

const quiz = { mcqs: [{ id: 1, ...QUESTION }], subjective: [{ id: 1, ...WRITTEN }, { id: 2, ...WRITTEN, question: "Second" }], userMcqAnswers: ["a"] };
const mark = (number: number, marks: number) => ({ number, marks, feedback: "Good.", keywordsMatched: ["size"], keywordsMissed: [] });

it("grades without the AI when nothing was written", async () => {
  const result = await (await send("grade", { ...quiz, userSubjectiveAnswers: ["", null] })).json();
  expect(result).toMatchObject({ totalMarks: 5, obtainedMarks: 1, percentage: 20 });
  expect(result.subjectiveResults[0]).toMatchObject({ marks: 0, feedback: "Not answered.", keywordsMissed: ["size", "direction"] });
  expect([student.calls, first.asked]).toEqual([0, []]);
});

it("matches the marks by number, and refuses missing, doubled or impossible ones", async () => {
  const body = { ...quiz, userSubjectiveAnswers: ["First answer", "Second answer"] };
  reply({ results: [mark(2, 2), mark(1, 0)] });
  const result = await (await send("grade", body)).json();
  expect(result.subjectiveResults.map(({ question, marks }: { question: string; marks: number }) => [question, marks])).toEqual([[WRITTEN.question, 0], ["Second", 2]]);
  for (const results of [[mark(1, 2)], [mark(1, 2), mark(1, 2)], [mark(1, 2), mark(3, 2)], [mark(1, 2), mark(2, 100)]]) {
    reply({ results });
    expect((await send("grade", body)).status).toBe(502);
  }

  // Only the second was answered: it is number 1 for the AI and still the second question here.
  reply({ results: [mark(1, 2)] });
  const partly = await (await send("grade", { ...quiz, userSubjectiveAnswers: ["", "Second answer"] })).json();
  expect(partly.subjectiveResults.map(({ marks }: { marks: number }) => marks)).toEqual([0, 2]);
});
