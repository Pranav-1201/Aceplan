// The pages anyone can read. The build writes each of them into its own HTML file (scripts/prerender.mjs),
// so search engines and link previews see the real title and text. Order: as in the footer.
export const PUBLIC_PAGES = {
  "/": {
    title: undefined,
    description: "A semester planner for students. Add your exams and your free hours, and AcePlan works out what to study each day.",
  },
  "/about": { title: "About", description: "What AcePlan does, how it makes a study plan, and what it leaves to you." },
  "/contact": { title: "Contact", description: "How to report a problem with AcePlan or ask a question." },
  "/privacy": { title: "Privacy", description: "What AcePlan stores about you, why, who else handles it, and how to delete it." },
  "/terms": { title: "Terms", description: "The rules for using AcePlan." },
} as const satisfies Record<string, { title: string | undefined; description: string }>;

export type PublicPath = keyof typeof PUBLIC_PAGES;
