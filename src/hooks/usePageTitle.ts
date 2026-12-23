import { useEffect } from "react";

const DEFAULT_DESCRIPTION =
  "AcePlan keeps a student's timetable, exams, study time and course materials in one place.";

// Names the browser tab, and describes the page for search engines (roadmap F13). Every page calls it.
// Pass undefined while the name is still loading; the tab then shows only "AcePlan".
export function usePageTitle(title: string | undefined, description: string = DEFAULT_DESCRIPTION) {
  useEffect(() => {
    document.title = title ? `${title} | AcePlan` : "AcePlan";
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  }, [title, description]);
}
