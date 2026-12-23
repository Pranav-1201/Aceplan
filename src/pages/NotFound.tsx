import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";

const NotFound = () => {
  usePageTitle("Page not found");
  return (
    <main className="page flex min-h-screen max-w-xl flex-col items-start justify-center">
      <h1 className="mb-2 text-4xl font-bold">There is no page here</h1>
      <p className="mb-6 text-muted-foreground">The address may be mistyped, or the page may have moved.</p>
      <Button asChild>
        <Link to="/">Go to the start page</Link>
      </Button>
    </main>
  );
};

export default NotFound;
