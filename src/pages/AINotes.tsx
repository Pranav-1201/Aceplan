import { usePageTitle } from "@/hooks/usePageTitle";
import { lazy, Suspense, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import NotesList from "@/components/ai-notes/NotesList";
import GenerateNotes from "@/components/ai-notes/GenerateNotes";
import { PageSkeleton } from "@/components/PageSkeleton";
import { useAiTools } from "@/hooks/useAiTools";

// Loaded only when a note is opened, because the editor is large.
const NoteEditor = lazy(() => import("@/components/ai-notes/NoteEditor"));

const AINotes = () => {
  const aiTools = useAiTools();
  usePageTitle("Notes");
  const [view, setView] = useState<"tabs" | "edit">("tabs");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  if (view === "edit" && editingNoteId) {
    return (
      <Suspense fallback={<PageSkeleton />}>
        <NoteEditor
          noteId={editingNoteId}
          onBack={() => {
            setView("tabs");
            setEditingNoteId(null);
          }}
        />
      </Suspense>
    );
  }

  return (
    <>
      <div className="page">
        <h1 className="mb-6 text-3xl font-bold">AI Notes</h1>
        <Tabs defaultValue="my-notes">
          <TabsList>
            <TabsTrigger value="my-notes">My AI Notes</TabsTrigger>
            {aiTools && <TabsTrigger value="generate">Generate New</TabsTrigger>}
          </TabsList>
          <TabsContent value="my-notes" className="mt-6">
            <NotesList
              onEdit={(id) => {
                setEditingNoteId(id);
                setView("edit");
              }}
            />
          </TabsContent>
          <TabsContent value="generate" className="mt-6">
            <GenerateNotes
              onNoteCreated={(id) => {
                setEditingNoteId(id);
                setView("edit");
              }}
            />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
};

export default AINotes;
