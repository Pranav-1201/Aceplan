import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

// Catches a crash while a page is drawn, so one broken page is not a blank app (roadmap F14). Used
// around the whole app (src/App.tsx) and around each signed-in page (AppShell).
//
// The report id ties what a student tells us to the line in the browser's console. Nothing is sent
// anywhere yet; error reporting is roadmap item B20.
export class ErrorBoundary extends Component<{ children: ReactNode }, { reportId: string | null }> {
  state = { reportId: null };

  static getDerivedStateFromError() {
    return { reportId: crypto.randomUUID().slice(0, 8) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Page crashed, report ${this.state.reportId}`, error, info.componentStack);
  }

  render() {
    if (!this.state.reportId) return this.props.children;
    return (
      <div role="alert" className="page max-w-xl">
        <h1 className="mb-2 text-3xl font-bold">This page stopped working</h1>
        <p className="mb-6 text-muted-foreground">
          Your saved work is safe. Try again, and if it happens a second time, tell us this number: {this.state.reportId}
        </p>
        {/* A full reload, because a page file that failed to download stays failed until then. */}
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );
  }
}
