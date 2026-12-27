// Models put the right answer under "B" far more often than under the others, so a student could pass by guessing.
interface Choice { options: string[]; correctAnswer: string; explanation: string }

// Words that would point to the wrong option after shuffling: "Option B", "A and C", "all of the above".
const NAMES_A_PLACE = /\b(?:[Oo]ptions?|[Aa]nswers?|[Cc]hoices?) \(?[A-D]\b|\b[A-D] (?:and|or|&) [A-D]\b|\b(?:above|below)\b/;

/** The same question with its options in a random order. */
export function shuffleOptions<T extends Choice>(question: T): T {
  if (NAMES_A_PLACE.test([...question.options, question.explanation].join("\n"))) return question;
  const right = question.correctAnswer.charCodeAt(0) - 65;
  const order = question.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { ...question, options: order.map((i) => question.options[i]), correctAnswer: String.fromCharCode(65 + order.indexOf(right)) };
}
