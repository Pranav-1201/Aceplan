// Plays the AI provider for the browser tests. The real functions, inside the Supabase of the test, call it
// because their settings say so (.github/workflows/ci.yml). It answers with the material it was sent, so that a
// test can see whether the text of a file really arrived.
import { createServer } from "node:http";

const answers = {
  mcqs: () => ({
    mcqs: Array.from({ length: 2 }, (_, i) => ({ question: `Which one is right, ${i + 1}?`, options: ["This", "That", "Neither", "Both"], correctAnswer: "A", explanation: "The first." })),
    subjective: [{ question: "Explain a vector.", expectedAnswer: "It has a direction.", keywords: ["direction"] }],
  }),
  results: (user) => ({ results: JSON.parse(user).map(({ number }) => ({ number, marks: 2, feedback: "Well explained.", keywordsMatched: ["direction"], keywordsMissed: [] })) }),
  cards: (user) => ({ cards: [{ front: "What was in the file?", back: user.split("\n").pop() }, { front: "A second card?", back: "Yes." }] }),
};

createServer((request, response) => {
  if (request.method === "GET") return response.end("ready");
  let text = "";
  request.on("data", (part) => (text += part)).on("end", () => {
    const { stream, messages } = JSON.parse(text);
    const [system, user] = messages.map(({ content }) => content);
    if (stream) {
      const words = user.split("The material:").pop().trim();
      const pieces = ["## From your ", "file\n\n", words].map((content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
      return response.end(`${pieces.join("")}data: [DONE]\n\n`);
    }
    const kind = Object.keys(answers).find((name) => system.includes(`"required":["${name}"`));
    response.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(answers[kind](user)) } }] }));
  });
}).listen(9998, "0.0.0.0");
