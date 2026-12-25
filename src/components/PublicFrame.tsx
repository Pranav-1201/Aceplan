import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";
import { PUBLIC_PAGES, type PublicPath } from "@/lib/publicPages";

const link = "rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

// The frame of the pages anyone can read: name, theme and sign-in at the top, the other pages at the foot.
export const PublicFrame = ({ path, children }: { path: PublicPath; children: ReactNode }) => {
  const { title, description } = PUBLIC_PAGES[path];
  usePageTitle(title, description);
  const { pathname } = useLocation();
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex items-center justify-between gap-2 py-6">
        <Link to="/" className={`font-display text-2xl font-bold ${link} hover:no-underline`}>AcePlan</Link>
        <div className="flex items-center gap-1 sm:gap-3">
          <ThemeToggle className="flex h-10 items-center gap-2 rounded-md px-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          <Button asChild variant="outline">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </header>
      <main>{children}</main>
      <footer className="mt-16 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t py-8 text-sm text-muted-foreground">
        <span>© {new Date().getFullYear()} AcePlan</span>
        <nav aria-label="About this site">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {(Object.keys(PUBLIC_PAGES) as PublicPath[]).filter((to) => to !== "/").map((to) => (
              <li key={to}><Link to={to} aria-current={pathname === to ? "page" : undefined} className={link}>{PUBLIC_PAGES[to].title}</Link></li>
            ))}
          </ul>
        </nav>
      </footer>
    </div>
  );
};

/** A page of text inside the frame. */
export const TextPage = ({ path, title, intro, children }: { path: PublicPath; title: string; intro: string; children: ReactNode }) => (
  <PublicFrame path={path}>
    <article className="max-w-[68ch] space-y-10 py-8 leading-relaxed md:py-12 [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-bold [&_section]:space-y-3 [&_ul:not([class])]:list-disc [&_ul:not([class])]:space-y-1 [&_ul:not([class])]:pl-5">
      <header>
        <h1 className="mb-4 text-4xl font-bold sm:text-5xl">{title}</h1>
        <p className="text-lg text-muted-foreground">{intro}</p>
      </header>
      {children}
    </article>
  </PublicFrame>
);
