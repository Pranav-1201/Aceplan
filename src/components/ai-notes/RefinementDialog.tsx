import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { aiMessage, askAi, readStream } from "@/lib/askAi";
import { renderMarkdown } from "@/lib/safeHtml";
import TurndownService from "turndown";
import { useChange, useRows } from "@/data/hooks";
import { MAX_INSTRUCTION_CHARS, MAX_MATERIAL_CHARS } from "../../../supabase/functions/_shared/limits";

interface RefinementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentContent: string;
  noteId: string;
  onRefined: (newHtmlContent: string) => void;
}

const RefinementDialog = ({
  open,
  onOpenChange,
  currentContent,
  noteId,
  onRefined,
}: RefinementDialogProps) => {
  const [instruction, setInstruction] = useState("");
  const [isRefining, setIsRefining] = useState(false);
  const [preview, setPreview] = useState("");
  const { rows: [notes] } = useRows("ai_notes");
  const change = useChange();

  const quickActions = [
    "Make simpler",
    "Add more examples",
    "Make more exam-focused",
    "Add more detail",
    "Simplify language",
    "Add summary tables",
  ];

  const handleRefine = async () => {
    if (!instruction.trim()) {
      toast.error("Please enter a refinement instruction");
      return;
    }

    setIsRefining(true);
    setPreview("");

    try {
      const td = new TurndownService();
      const markdownContent = td.turndown(currentContent);

      if (markdownContent.length > MAX_MATERIAL_CHARS) {
        toast.error("This note is too long for one AI call. Split it into two notes first.");
        return;
      }

      const response = await askAi("refine-ai-notes", { currentContent: markdownContent, instruction: instruction.trim() });
      const { text, cut } = await readStream(response, setPreview);
      // The end would be lost when the shorter text takes the place of the note.
      if (cut) {
        toast.error("The AI reached its limit before the end, so your note was left as it is.");
        return;
      }

      // Store previous version in refinement_history
      const note = notes.find(({ id }) => id === noteId);
      const saved = note?.refinement_history;
      const history = Array.isArray(saved) ? [...saved] : [];
      history.push({
        content: note?.content ?? null,
        instruction: instruction.trim(),
        timestamp: new Date().toISOString(),
      });

      // Without the earlier version saved, the refined one must not replace it.
      if (!(await change((store) => store.update("ai_notes", noteId, { refinement_history: history })))) return;

      const htmlContent = renderMarkdown(text);
      onRefined(htmlContent);
      setInstruction("");
      setPreview("");
    } catch (e) {
      toast.error(aiMessage(e));
    } finally {
      setIsRefining(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Refine with AI</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {quickActions.map((action) => (
              <Button
                key={action}
                variant="outline"
                size="sm"
                onClick={() => setInstruction(action)}
                disabled={isRefining}
              >
                {action}
              </Button>
            ))}
          </div>
          <Textarea
            aria-label="What to change"
            value={instruction}
            maxLength={MAX_INSTRUCTION_CHARS}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="Enter your refinement instruction..."
            rows={3}
            disabled={isRefining}
          />
          {preview && (
            <div className="max-h-48 overflow-y-auto p-3 bg-muted rounded-lg text-sm whitespace-pre-wrap">
              {preview}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isRefining}
          >
            Cancel
          </Button>
          <Button
            onClick={handleRefine}
            disabled={isRefining || !instruction.trim()}
          >
            {isRefining ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Refining...
              </>
            ) : (
              "Refine"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RefinementDialog;
