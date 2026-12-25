import type { Confidence } from "./planner";

/** One step down for a topic that went wrong in a past paper (decision D43). */
export const lowered = (confidence: string): Confidence => (confidence === "solid" ? "shaky" : "new");
