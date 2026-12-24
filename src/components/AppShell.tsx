import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import {
  BarChart3, BookOpen, CalendarDays, ClipboardList, FileText, LayoutDashboard, ListChecks, LogIn, LogOut, Menu, Search, User,
  type LucideIcon,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BadgeAnnouncer } from "@/components/BadgeAnnouncer";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { MoveGuestData } from "@/components/MoveGuestData";
import { OfflineNotice } from "@/components/OfflineNotice";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { deviceStore, guestCount } from "@/data/deviceStore";
import { GUEST, forgetGuest, parkGuest } from "@/data/guest";
import { offlineStore } from "@/data/offlineStore";
import { forgetSession, storedAccount } from "@/data/savedCopies";
import { StoreProvider } from "@/data/StoreProvider";
import { supabaseStore } from "@/data/store";
import { supabase } from "@/integrations/supabase/client";
import { AI_TOOLS } from "@/lib/site";
import { cn } from "@/lib/utils";

// Loaded when it is first opened.
const SearchDialog = lazy(() => import("@/components/SearchDialog"));

type Destination = { to: string; label: string; icon: LucideIcon };

// The first four are also the tabs of the phone bar; the others sit behind "More" there.
const DESTINATIONS: Destination[] = [
  { to: "/dashboard", label: "Today", icon: LayoutDashboard },
  { to: "/timetable", label: "Timetable", icon: CalendarDays },
  { to: "/exams", label: "Exams", icon: ClipboardList },
  { to: "/my-subjects", label: "Subjects", icon: BookOpen },
  { to: "/statistics", label: "Statistics", icon: BarChart3 },
];
// Only when they are on, and only with an account.
const AI_DESTINATIONS: Destination[] = AI_TOOLS
  ? [{ to: "/ai-notes", label: "Notes", icon: FileText }, { to: "/quiz", label: "Quiz", icon: ListChecks }]
  : [];
const SIGN_IN: Destination = { to: "/auth", label: "Sign in", icon: LogIn };
const PROFILE: Destination = { to: "/profile", label: "Profile", icon: User };
const PHONE_TABS = 4;

const isCurrent = (to: string, path: string) =>
  path === to || (to === "/my-subjects" && path.startsWith("/subject/"));

const row = "flex min-h-10 w-full items-center justify-start gap-3 rounded-md px-3 text-base font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring";
const quiet = "text-sidebar-foreground hover:bg-sidebar-border hover:text-sidebar-accent";
const current = "bg-sidebar-accent text-sidebar-accent-foreground";

const RowLink = ({ to, label, icon: Icon, onClick }: Destination & { onClick?: () => void }) => {
  const here = isCurrent(to, useLocation().pathname);
  return (
    <Link to={to} onClick={onClick} aria-current={here ? "page" : undefined} className={cn(row, here ? current : quiet)}>
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
      {label}
    </Link>
  );
};

// The frame around every signed-in page (route layout in src/App.tsx): a side panel on wide screens,
// a bar of tabs at the bottom on smaller ones, and the page between them. A page supplies only its own
// content, inside an element with the class "page". Loading and failing pages keep this frame, so the
// student can always go somewhere else.
const AppShell = () => {
  const navigate = useNavigate();
  const account = useOutletContext<string>();
  const client = useQueryClient();
  const guest = account === GUEST;
  const online = useMemo(() => (guest ? null : offlineStore(supabaseStore(supabase, account))), [guest, account]);
  const store = useMemo(() => online ?? deviceStore(), [online]);
  // Sends study time that was recorded without a connection, and reads everything again.
  useEffect(() => {
    if (!online) return;
    const back = () => void online.send().then(() => client.invalidateQueries({ queryKey: ["rows", account] }));
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [online, account, client]);
  // Signing out without a connection (below) removes the session without the library, so the library does not tell
  // the other open tabs. They see it here.
  useEffect(() => {
    if (guest) return;
    const onStorage = () => { if (storedAccount() === null) window.location.assign("/auth"); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [guest]);
  // Keeps the app itself for the time without a connection. Only here: a visitor of the public pages does not
  // need it. Written by scripts/prerender.mjs, so there is none while developing.
  useEffect(() => {
    if (import.meta.env.PROD) navigator.serviceWorker?.register("/sw.js").catch((error) => console.error("No offline use:", error));
  }, []);
  // Once an account is open here, a guest's work waits until somebody asks for it. An empty one just goes.
  useEffect(() => {
    if (guest) return;
    const count = guestCount();
    if (count === 0) forgetGuest();
    else if (count !== null) parkGuest();
  }, [guest]);
  const destinations = guest ? DESTINATIONS : [...DESTINATIONS, ...AI_DESTINATIONS];
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const main = useRef<HTMLElement>(null);
  const shownPath = useRef(pathname);

  // A new page starts at its top, and keyboard and screen reader users start inside it instead of on
  // the link they left behind. Not on the first load, where the browser already does the right thing.
  useEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.defaultPrevented) return;
      event.preventDefault();
      // Not on top of another window, where something half written would be left behind.
      if (!document.querySelector('[role="dialog"], [role="alertdialog"]')) setSearching(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const signOut = async () => {
    await online?.send();
    // The library would try for half a minute to renew an old session first.
    const { error } = navigator.onLine ? await supabase.auth.signOut() : { error: "offline" };
    if (error) {
      // Whoever leaves a shared computer must still be signed out of it. Loading the
      // page anew also empties the memory.
      console.error("Signed out on this device only:", error);
      forgetSession();
      window.location.assign("/auth");
      return;
    }
    toast.success("Signed out");
    navigate("/auth");
  };

  // Profile, theme and sign-out: at the foot of the side panel, and at the end of "More" on phones.
  const accountRows = (close?: () => void) => (
    <>
      <RowLink {...PROFILE} onClick={close} />
      <ThemeToggle className={cn(row, quiet)} />
      {guest ? <RowLink {...SIGN_IN} onClick={close} /> : (
        <button type="button" onClick={signOut} className={cn(row, quiet)}>
          <LogOut aria-hidden="true" className="h-5 w-5 shrink-0" />
          Sign out
        </button>
      )}
    </>
  );

  const inMore = [...destinations.slice(PHONE_TABS), PROFILE].some(({ to }) => isCurrent(to, pathname));
  const tab = "flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring";

  return (
    <StoreProvider store={store}>
    <div className="min-h-screen pb-20 lg:pb-0 lg:pl-56 print:min-h-0 print:p-0">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col overflow-y-auto bg-sidebar px-4 py-6 lg:flex">
        <Link to="/dashboard" className="mb-6 rounded-md px-3 font-display text-2xl font-bold text-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
          AcePlan
        </Link>
        <button type="button" onClick={() => setSearching(true)} aria-keyshortcuts="Control+K Meta+K" className={cn(row, quiet, "mb-1")}>
          <Search aria-hidden="true" className="h-5 w-5 shrink-0" />
          Search
        </button>
        <nav aria-label="Main" className="space-y-1">
          {destinations.map((item) => <RowLink key={item.to} {...item} />)}
        </nav>
        <div className="mt-auto space-y-1 border-t border-sidebar-border pt-4">{accountRows()}</div>
      </aside>

      <main ref={main} id="main" tabIndex={-1} className="focus:outline-none">
        {!guest && <OfflineNotice />}
        {/* Outside the part that starts afresh on every page, so that "Not now" holds and a move is not begun twice. */}
        {!guest && <MoveGuestData key={account} />}
        {/* The key clears a shown error when the student moves to another page. */}
        <ErrorBoundary key={pathname}>
          <BadgeAnnouncer />
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 gap-1 bg-sidebar p-2 lg:hidden">
        {destinations.slice(0, PHONE_TABS).map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} aria-current={isCurrent(to, pathname) ? "page" : undefined} className={cn(tab, isCurrent(to, pathname) ? current : quiet)}>
            <Icon aria-hidden="true" className="h-5 w-5" />
            {label}
          </Link>
        ))}
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger className={cn(tab, inMore ? current : quiet)}>
            <Menu aria-hidden="true" className="h-5 w-5" />
            More
          </SheetTrigger>
          <SheetContent side="bottom" className="border-sidebar-border bg-sidebar text-sidebar-foreground">
            <SheetHeader className="mb-2 text-left">
              <SheetTitle className="text-sidebar-accent">More</SheetTitle>
              <SheetDescription className="sr-only">Other pages, your profile, the theme and signing out</SheetDescription>
            </SheetHeader>
            <div className="space-y-1">
              <button type="button" onClick={() => { setMoreOpen(false); setSearching(true); }} className={cn(row, quiet)}>
                <Search aria-hidden="true" className="h-5 w-5 shrink-0" />
                Search
              </button>
              {destinations.slice(PHONE_TABS).map((item) => <RowLink key={item.to} {...item} onClick={() => setMoreOpen(false)} />)}
              {accountRows(() => setMoreOpen(false))}
            </div>
          </SheetContent>
        </Sheet>
      </nav>
      {searching && <Suspense fallback={null}><SearchDialog onClose={() => setSearching(false)} /></Suspense>}
    </div>
    </StoreProvider>
  );
};

export default AppShell;
