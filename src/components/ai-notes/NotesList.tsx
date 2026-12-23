import { ConfirmDelete } from "@/components/ConfirmDelete";
import { toastDeleted } from "@/lib/undo";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Trash2, Clock, Loader2, FileText } from "lucide-react";
import { format } from "date-fns";

interface AiNote {
  id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

const NotesList = ({ onEdit }: { onEdit: (id: string) => void }) => {
  const queryClient = useQueryClient();

  const { data: notes, isLoading } = useQuery({
    queryKey: ["ai-notes"],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { data, error } = (await (supabase as any)
        .from("ai_notes")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })) as {
        data: AiNote[] | null;
        error: any;
      };
      if (error) throw error;
      return (data || []) as AiNote[];
    },
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["ai-notes"] });

  const handleDelete = async (id: string) => {
    const { data: deleted, error } = await supabase.from("ai_notes").delete().eq("id", id).select().single();
    if (error) {
      toast.error("Failed to delete note");
      return;
    }
    toastDeleted("Note deleted", () => supabase.from("ai_notes").insert(deleted), refresh);
    refresh();
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!notes?.length) {
    return (
      <div className="text-center py-12 space-y-2">
        <FileText className="h-12 w-12 mx-auto text-muted-foreground" />
        <p className="text-muted-foreground">No AI-generated notes yet.</p>
        <p className="text-sm text-muted-foreground">
          Switch to the &quot;Generate New&quot; tab to create your first notes!
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {notes.map((note) => (
        <Card
          key={note.id}
          className="relative hover:border-primary"
        >
          <CardHeader>
            <CardTitle className="text-lg">
              {/* Covers the whole card; the delete button sits above it. */}
              <button
                type="button"
                onClick={() => onEdit(note.id)}
                className="line-clamp-2 rounded-sm text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {note.title}
              </button>
            </CardTitle>
            <CardDescription className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {format(new Date(note.updated_at), "MMM d, yyyy h:mm a")}
            </CardDescription>
          </CardHeader>
          <CardFooter className="justify-end">
            <ConfirmDelete title="Delete this note?" description={`"${note.title}" will be removed.`} onConfirm={() => handleDelete(note.id)}>
              <Button variant="ghost" size="icon" aria-label={`Delete ${note.title}`} className="relative z-10">
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </ConfirmDelete>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
};

export default NotesList;
