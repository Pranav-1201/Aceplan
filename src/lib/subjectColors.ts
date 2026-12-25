// The eight subject colours (docs/DECISIONS.md D24). A subject or folder keeps a plain hex value in
// the database; that value only names one of these colours. What is drawn comes from the --subject-*
// tokens in src/index.css, which have a separate, contrast-checked step for each theme. Subjects saved
// before this set existed get the colour with the nearest hue, so no data has to change.
//
// The order is fixed: neighbours stay apart for colour-blind readers too.
export const SUBJECT_COLORS = [
  { name: "Blue", token: "blue", value: "#3B82F6" },
  { name: "Orange", token: "orange", value: "#F97316" },
  { name: "Green", token: "green", value: "#10B981" },
  { name: "Violet", token: "violet", value: "#8B5CF6" },
  { name: "Amber", token: "amber", value: "#EAB308" },
  { name: "Pink", token: "pink", value: "#EC4899" },
  { name: "Cyan", token: "cyan", value: "#06B6D4" },
  { name: "Red", token: "red", value: "#EF4444" },
] as const;

export type SubjectColor = (typeof SUBJECT_COLORS)[number];

// Hue in degrees, or null for a grey or something that is not a hex colour.
function hue(hex: string): number | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return null;
  const [r, g, b] = m.slice(1).map((part) => parseInt(part, 16));
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (range === 0) return null;
  const sector = max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range;
  return (sector * 60 + 360) % 360;
}

const distance = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** The colour of the set that a saved value stands for. Blue when there is no usable value. */
export function nearestSubjectColor(saved: string | null | undefined): SubjectColor {
  const target = saved ? hue(saved) : null;
  if (target === null) return SUBJECT_COLORS[0];
  return SUBJECT_COLORS.reduce((best, color) =>
    distance(hue(color.value)!, target) < distance(hue(best.value)!, target) ? color : best,
  );
}

/** CSS colour for a saved value, right for the theme in use. */
export const subjectColor = (saved: string | null | undefined): string =>
  `hsl(var(--subject-${nearestSubjectColor(saved).token}))`;

/** A quiet tint of the same colour, for the background of a block with normal text on it. */
export const subjectTint = (saved: string | null | undefined): string =>
  `color-mix(in srgb, ${subjectColor(saved)} 20%, hsl(var(--card)))`;

export const randomSubjectColor = (): string =>
  SUBJECT_COLORS[Math.floor(Math.random() * SUBJECT_COLORS.length)].value;
