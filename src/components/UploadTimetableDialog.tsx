import { randomSubjectColor } from "@/lib/subjectColors";
import { useChange, useRows } from "@/data/hooks";
import type { NewRow, Row } from "@/data/store";
import { matchSubject } from "@/lib/matchSubject";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Upload, Loader2, Info } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ParsedPeriod {
  subject: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  location?: string;
  teacher?: string;
}

interface UploadTimetableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const UploadTimetableDialog = ({
  open,
  onOpenChange,
}: UploadTimetableDialogProps) => {
  const { rows: [subjects] } = useRows("subjects");
  const change = useChange();
  const [isUploading, setIsUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [instructions, setInstructions] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const convertFileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64 = reader.result as string;
        // Remove the data:image/...;base64, prefix
        const base64Data = base64.split(',')[1];
        resolve(base64Data);
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error("Please select a file");
      return;
    }

    setIsUploading(true);

    try {
      // Convert file to base64
      const imageBase64 = await convertFileToBase64(file);

      // Call edge function to parse timetable with existing subjects for better matching
      const { data, error } = await supabase.functions.invoke('parse-timetable', {
        body: {
          imageBase64,
          // The real type of the file. The function used to call every upload a JPEG (C15).
          imageType: file.type,
          additionalContext: instructions || undefined,
          existingSubjects: subjects.filter(s => s.is_active).map(s => ({ name: s.name }))
        }
      });

      if (error) throw error;

      if (!data.periods || data.periods.length === 0) {
        toast.error("No periods found in the image. Please try a clearer image.");
        return;
      }

      const parsedPeriods = data.periods as ParsedPeriod[];

      const saved = await change(async (store) => {
        // One after the other, so that a new subject with several classes is made only once.
        const known: Pick<Row<"subjects">, "id" | "name">[] = [...subjects];
        const rows: NewRow<"timetable_periods">[] = [];
        for (const period of parsedPeriods) {
          let subject = matchSubject(period.subject, known);
          if (!subject) {
            [subject] = await store.insert("subjects", [{ name: period.subject.trim().slice(0, 100), color: randomSubjectColor() }]);
            known.push(subject);
          }
          rows.push({
            subject_id: subject.id, day_of_week: period.day_of_week, start_time: period.start_time, end_time: period.end_time,
            location: period.location || null, teacher: period.teacher || null,
          });
        }
        await store.insert("timetable_periods", rows);
      }, { done: `${parsedPeriods.length} classes added from your photo` });
      if (!saved) return;
      setFile(null);
      setInstructions("");
      onOpenChange(false);
    } catch (error) {
      console.error("Error uploading timetable:", error);
      toast.error(error instanceof Error ? error.message : "Failed to parse timetable");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Timetable</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Upload an image of your timetable and AI will automatically extract all periods.
            </AlertDescription>
          </Alert>
          
          <div className="space-y-2">
            <Label htmlFor="file">Timetable Image</Label>
            <input
              id="file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="text-sm w-full"
            />
            {file && (
              <p className="text-xs text-muted-foreground">
                Selected: {file.name}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="instructions">Additional Instructions (Optional)</Label>
            <Textarea
              id="instructions"
              placeholder="Example: Each period is 50 minutes. Day starts at 1:10 PM. PE-2 means Physical Education slot 2. Labs are indicated with 'Batch1' or 'Batch2'."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="min-h-[100px] text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Help the AI understand your timetable better by describing the format, time structure, special notations, or any unique conventions used.
            </p>
          </div>
          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => {
                setFile(null);
                setInstructions("");
                onOpenChange(false);
              }}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!file || isUploading}
            >
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Parsing...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload & Parse
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
