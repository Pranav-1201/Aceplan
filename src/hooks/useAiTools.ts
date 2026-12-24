import { GUEST } from "@/data/guest";
import { useStore } from "@/data/StoreProvider";
import { AI_TOOLS } from "@/lib/site";

/** Whether to offer the AI tools: only when they are on (decision D33), and only with an account. */
export const useAiTools = () => useStore().account !== GUEST && AI_TOOLS;
