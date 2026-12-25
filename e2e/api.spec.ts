import { expect, test } from "@playwright/test";
import { createStudent } from "./support";

// What Supabase itself refuses when someone goes around the pages. No browser is needed.

const pdf = (size = 8) => new Blob(["%PDF-1.4".padEnd(size)], { type: "application/pdf" });
const MB = 1024 * 1024;

// Every one of them does its own sign-in check, because the gateway lets the public key through (D46).
const FUNCTIONS = ["delete-account", "draft-flashcards", "generate-ai-notes", "generate-ai-quiz", "grade-ai-quiz", "parse-timetable", "refine-ai-notes"];

test("no function works without being signed in", async ({ request }) => {
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY!;
  const attempts: Record<string, string>[] = [{ apikey: key }, { apikey: key, Authorization: `Bearer ${key}` }];
  for (const name of FUNCTIONS) {
    for (const headers of attempts) {
      const answer = await request.post(`${process.env.VITE_SUPABASE_URL}/functions/v1/${name}`, { headers, data: {} });
      expect(answer.status(), name).toBe(401);
    }
  }
});

// Roadmap B20 and D31.
test("the bucket refuses other kinds of files, large ones, and writing over a file", async () => {
  const { client, id } = await createStudent();
  const files = client.storage.from("study-materials");
  const html = await files.upload(`${id}/page.html`, new Blob(["<script>"], { type: "text/html" }));
  expect(html.error?.message).toContain("mime type");
  expect((await files.upload(`${id}/large.pdf`, pdf(21 * MB))).error?.message).toContain("maximum allowed size");
  expect((await files.upload(`${id}/a.pdf`, pdf())).error).toBeNull();
  expect((await files.update(`${id}/a.pdf`, pdf(100))).error).not.toBeNull();
  expect((await files.upload(`${id}/a.pdf`, pdf(100), { upsert: true })).error).not.toBeNull();
});

// All of them start while the student's space is still empty. src/lib/privateFiles.ts knows these words.
test("uploads that run side by side stay within the space of a student", async () => {
  const { client, id } = await createStudent();
  const files = client.storage.from("study-materials");
  const results = await Promise.all(Array.from({ length: 8 }, (_, i) => files.upload(`${id}/${i}.pdf`, pdf(15 * MB))));
  const refused = results.filter(({ error }) => error);
  expect(refused.map(({ error }) => error!.message)).toEqual(Array(2).fill("The space for files is full"));
  expect((await client.rpc("storage_used")).data).toBe(90 * MB);
  // What was refused left nothing behind.
  expect((await files.list(id)).data).toHaveLength(6);
});
