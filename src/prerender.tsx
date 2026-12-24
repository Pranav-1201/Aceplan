import type { ComponentType } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { PUBLIC_PAGES, type PublicPath } from "@/lib/publicPages";
import Index from "@/pages/Index";
import About from "@/pages/public/About";
import Contact from "@/pages/public/Contact";
import Privacy from "@/pages/public/Privacy";
import Terms from "@/pages/public/Terms";

// Runs at build time only (scripts/prerender.mjs), never in a browser. Turns each public page into HTML.
// It leaves out App.tsx on purpose: that starts the connection to Supabase.
const PAGES: Record<PublicPath, ComponentType> = { "/": Index, "/about": About, "/contact": Contact, "/privacy": Privacy, "/terms": Terms };

export const pages = (Object.keys(PAGES) as PublicPath[]).map((path) => {
  const Page = PAGES[path];
  return { path, ...PUBLIC_PAGES[path], html: renderToString(<StaticRouter location={path}><Page /></StaticRouter>) };
});

// The security headers name the Supabase address of this build.
export const supabaseUrl: string = import.meta.env.VITE_SUPABASE_URL;
