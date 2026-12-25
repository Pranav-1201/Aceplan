import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useRows } from "@/data/hooks";
import { search } from "@/lib/search";

// Opened from the frame with its button or Ctrl+K (AppShell). Enter goes to the first result.
const SearchDialog = ({ onClose }: { onClose: () => void }) => {
  const { rows: [subjects, topics, exams, assignments, materials, notes], loading } =
    useRows("subjects", "topics", "exams", "assignments", "study_materials", "ai_notes");
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const hits = search(query, { subjects, topics, exams, assignments, materials, notes });
  const asked = query.trim() !== "" && !loading;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="top-4 max-h-[90vh] translate-y-0 overflow-y-auto sm:top-24" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Search</DialogTitle></DialogHeader>
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (hits.length === 0) return;
            navigate(hits[0].to);
            onClose();
          }}
        >
          <Input
            autoFocus type="search" autoComplete="off" aria-label="Search your planner" placeholder="Subject, topic, exam or material"
            value={query} onChange={(event) => setQuery(event.target.value)}
          />
        </form>
        <p role="status" className={hits.length > 0 ? "sr-only" : "text-muted-foreground"}>
          {!asked ? "" : hits.length === 0 ? "Nothing found. Try fewer or shorter words." : `${hits.length} found`}
        </p>
        {hits.length > 0 && (
          <ul className="-mx-2">
            {hits.map(({ id, label, detail, to }) => (
              <li key={id}>
                <Link
                  to={to} onClick={onClose}
                  className="block break-words rounded-md px-2 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {label}
                  <span className="block text-sm text-muted-foreground">{detail}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SearchDialog;
