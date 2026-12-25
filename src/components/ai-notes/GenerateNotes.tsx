import { useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AiSource, useAiSource } from "@/components/AiSource";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useChange, useRows } from "@/data/hooks";
import { aiMessage, askAi, readStream } from "@/lib/askAi";
import { count, fullDate } from "@/lib/format";
import { renderMarkdown } from "@/lib/safeHtml";
import { DETAIL_LEVELS, MAX_INSTRUCTION_CHARS } from "../../../supabase/functions/_shared/limits";

const GenerateNotes = ({
  onNoteCreated,
}: {
  onNoteCreated: (id: string) => void;
}) => {
  const [step, setStep] = useState(1);

  // Step 1
  const source = useAiSource();
  const [title, setTitle] = useState("");
  const [userPrompt, setUserPrompt] = useState("");

  // Step 2
  const [detailLevel, setDetailLevel] = useState("Standard");
  const [style, setStyle] = useState("Exam-ready");
  const [includeTables, setIncludeTables] = useState(true);
  const [includeDiagrams, setIncludeDiagrams] = useState(false);
  const [includeExamples, setIncludeExamples] = useState(true);

  // Step 3
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedContent, setGeneratedContent] = useState("");

  const { rows: [materials] } = useRows("study_materials");
  const change = useChange();

  const handleGenerate = async () => {
    setIsGenerating(true);
    setGeneratedContent("");
    setStep(3);
    try {
      const response = await askAi("generate-ai-notes", {
        materialContent: source.text,
        userPrompt: userPrompt.trim() || undefined,
        preferences: { detailLevel, style, includeTables, includeDiagrams, includeExamples },
      });
      const { text, cut } = await readStream(response, setGeneratedContent);
      if (cut) toast.warning("The AI reached its limit, so the end of the notes is missing.");
      const chosen = source.sources.map(({ id }) => id).filter((id) => materials.some((material) => material.id === id));
      const saved = await change(async (store) => {
        const [note] = await store.insert("ai_notes", [{
          title: title.trim() || `AI Notes - ${fullDate(new Date())}`, content: renderMarkdown(text), source_material_ids: chosen, refinement_history: [],
        }]);
        onNoteCreated(note.id);
      }, { done: "Notes generated and saved" });
      if (!saved) setStep(2);
    } catch (error) {
      toast.error(aiMessage(error));
      setStep(2);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                step >= s
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {s}
            </div>
            {s < 3 && (
              <div
                className={`h-0.5 w-8 ${step > s ? "bg-primary" : "bg-muted"}`}
              />
            )}
          </div>
        ))}
        <span className="text-sm text-muted-foreground ml-2">
          {step === 1
            ? "Source Material"
            : step === 2
              ? "Preferences"
              : "Generating"}
        </span>
      </div>

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Source Material</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="note-title">Note Title (optional)</Label>
              <Input
                id="note-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="My Study Notes"
              />
            </div>

            <div>
              <Label htmlFor="note-instructions">Custom Instructions (optional)</Label>
              <Textarea
                id="note-instructions"
                value={userPrompt}
                maxLength={MAX_INSTRUCTION_CHARS}
                onChange={(e) => setUserPrompt(e.target.value)}
                placeholder="E.g., Focus on exam-relevant topics, explain with real-world examples, emphasize formulas..."
                rows={3}
              />
            </div>

            <AiSource source={source} />

            <div className="flex justify-end">
              <Button onClick={() => setStep(2)} disabled={!source.ready}>
                Next <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Generation Preferences</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="note-detail">Detail Level</Label>
                <Select value={detailLevel} onValueChange={setDetailLevel}>
                  <SelectTrigger id="note-detail">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(DETAIL_LEVELS).map(([level, most]) => (
                      <SelectItem key={level} value={level}>{level} (up to {count(most)} characters)</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="note-style">Style</Label>
                <Select value={style} onValueChange={setStyle}>
                  <SelectTrigger id="note-style">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Exam-ready">Exam-ready</SelectItem>
                    <SelectItem value="Simplified">Simplified</SelectItem>
                    <SelectItem value="Conceptual">Conceptual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Include Tables</Label>
                <Switch
                  checked={includeTables}
                  onCheckedChange={setIncludeTables}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Include Diagram Placeholders</Label>
                <Switch
                  checked={includeDiagrams}
                  onCheckedChange={setIncludeDiagrams}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Include Examples</Label>
                <Switch
                  checked={includeExamples}
                  onCheckedChange={setIncludeExamples}
                />
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button onClick={handleGenerate}>
                Generate Notes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {isGenerating && <Loader2 className="h-5 w-5 animate-spin" />}
              {isGenerating ? "Generating Notes..." : "Notes Generated!"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className="tiptap-preview max-h-[500px] overflow-y-auto p-4 border rounded-lg bg-muted/30"
              dangerouslySetInnerHTML={{
                __html: renderMarkdown(generatedContent),
              }}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default GenerateNotes;
