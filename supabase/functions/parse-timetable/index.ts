import { z } from "https://esm.sh/zod@3.25.76/v4";
import { aiEndpoint, Refusal } from "../_shared/ai.ts";
import { isText, parseImageType } from "../_shared/http.ts";
import { timetableReply } from "../_shared/replies.ts";

const MAX_IMAGE_BASE64_CHARS = 6_000_000;
const MAX_CONTEXT_CHARS = 500;
const subjects = z.array(z.object({ name: z.string().trim().min(1).max(100) })).max(50);

const SYSTEM = `You read the photo of a student's timetable and list every class in it.

- "day_of_week": 0 is Sunday, 1 is Monday, 6 is Saturday
- "start_time" and "end_time": 24-hour clock, such as 09:00
- "location" and "teacher": null when the photo does not show them
- The student's own subjects come with the photo. When a name or an abbreviation in the photo clearly means one of them ("CN" for "Computer Networks"), use the student's exact name. Otherwise use the name in the photo
- When the photo shows no timetable, return an empty list`;

const fullTime = (time: string) => time.padStart(5, "0"); // 9:00 becomes 09:00

// The classes in a photo. Called by src/components/UploadTimetableDialog.tsx.
Deno.serve(aiEndpoint("parse-timetable", async ({ imageBase64, imageType: rawImageType, additionalContext, existingSubjects }, ai) => {
  if (!isText(imageBase64, MAX_IMAGE_BASE64_CHARS)) throw new Refusal(400, "The image is missing or too large.");
  // It becomes part of an address below, so only a type on the list is accepted (C15).
  const imageType = parseImageType(rawImageType);
  if (!imageType) throw new Refusal(400, "Please upload a JPEG, PNG or WebP image.");
  if (additionalContext && !isText(additionalContext, MAX_CONTEXT_CHARS)) throw new Refusal(400, "The extra notes are too long.");
  const known = subjects.safeParse(existingSubjects ?? []);
  if (!known.success) throw new Refusal(400, "The subject list is invalid.");

  const { periods } = await ai.json(timetableReply, {
    system: SYSTEM,
    user: [
      { type: "text", text: `The student's subjects: ${JSON.stringify(known.data.map(({ name }) => name))}${additionalContext ? `\nAbout this timetable: ${additionalContext}` : ""}` },
      { type: "image_url", image_url: { url: `data:${imageType};base64,${imageBase64}` } },
    ],
  }, true);
  return { periods: periods.map((period) => ({ ...period, start_time: fullTime(period.start_time), end_time: fullTime(period.end_time) })) };
}));
