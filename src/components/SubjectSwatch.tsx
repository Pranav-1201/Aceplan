import { subjectColor } from "@/lib/subjectColors";
import { cn } from "@/lib/utils";

// The small square of colour beside a subject's name. The name always stands next to it, so the
// colour is hidden from screen readers.
export const SubjectSwatch = ({ color, className }: { color: string | null | undefined; className?: string }) => (
  <span
    aria-hidden="true"
    className={cn("inline-block h-3 w-3 shrink-0 rounded-[3px]", className)}
    style={{ backgroundColor: subjectColor(color) }}
  />
);
