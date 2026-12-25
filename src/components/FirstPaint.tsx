import { PageSkeleton } from "@/components/PageSkeleton";

const samePath = (a: string, b: string) => a.replace(/\/+$/, "") === b.replace(/\/+$/, "");

// The public pages arrive with their text already in the HTML (scripts/prerender.mjs). Taken before React
// empties the page.
const root = typeof document === "undefined" ? null : document.getElementById("root");
const path = root?.dataset.page;
const html = path !== undefined && samePath(path, window.location.pathname) ? root!.innerHTML : null;

// Shown while the code of a page is loading: the text that was already there, so that nothing flickers, or
// the outline of a page.
export const FirstPaint = () =>
  html !== null && samePath(path!, window.location.pathname) ? <div dangerouslySetInnerHTML={{ __html: html }} /> : <PageSkeleton />;
