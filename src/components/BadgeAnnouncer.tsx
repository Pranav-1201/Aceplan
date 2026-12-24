import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useRows } from "@/data/hooks";
import { BADGE_INFO } from "@/lib/badgeUtils";

// Tells the student about a new badge. The database awards badges (roadmap B25); the list is read again
// after every change, and whatever was not there before is new.
export const BadgeAnnouncer = () => {
  const { rows: [badges], loading } = useRows("user_badges");
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (loading) return;
    if (known.current) {
      for (const { badge_type } of badges) {
        if (known.current.has(badge_type)) continue;
        const { name, description } = BADGE_INFO[badge_type];
        toast.success(`Badge earned: ${name}`, { description });
      }
    }
    known.current = new Set(badges.map((badge) => badge.badge_type));
  }, [badges, loading]);
  return null;
};
