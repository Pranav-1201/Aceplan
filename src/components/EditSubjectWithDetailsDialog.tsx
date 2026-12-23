import { SUBJECT_COLORS } from "@/lib/subjectColors";
import { SubjectColorPicker } from "@/components/SubjectColorPicker";
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Subject {
  id: string;
  name: string;
  color: string;
  exam_date: string | null;
  semester: string | null;
  location: string | null;
  teacher: string | null;
  is_active: boolean;
}

interface EditSubjectWithDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subject: Subject;
  onSuccess: () => void;
}

const SEMESTERS = [
  "Semester 1", "Semester 2", "Semester 3", "Semester 4",
  "Semester 5", "Semester 6", "Semester 7", "Semester 8"
];

const EditSubjectWithDetailsDialog = ({
  open,
  onOpenChange,
  subject,
  onSuccess,
}: EditSubjectWithDetailsDialogProps) => {
  const [formData, setFormData] = useState({
    name: "",
    color: SUBJECT_COLORS[0].value as string,
    exam_date: "",
    semester: "",
    location: "",
    teacher: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (subject) {
      setFormData({
        name: subject.name,
        color: subject.color,
        exam_date: subject.exam_date || "",
        semester: subject.semester || "",
        location: subject.location || "",
        teacher: subject.teacher || "",
      });
    }
  }, [subject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error("Please enter a subject name");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from("subjects")
        .update({
          name: formData.name.trim(),
          color: formData.color,
          exam_date: formData.exam_date || null,
          semester: formData.semester || null,
          location: formData.location.trim() || null,
          teacher: formData.teacher.trim() || null,
        })
        .eq("id", subject.id);

      if (error) throw error;

      // Sync teacher and location to all timetable periods for this subject
      if (formData.location.trim() || formData.teacher.trim()) {
        const updateData: { location?: string | null; teacher?: string | null } = {};
        if (formData.location.trim()) updateData.location = formData.location.trim();
        if (formData.teacher.trim()) updateData.teacher = formData.teacher.trim();

        await supabase
          .from("timetable_periods")
          .update(updateData)
          .eq("subject_id", subject.id);
      }

      // Sync exam date to linked exams
      const { data: linkedExams } = await supabase
        .from("exam_subjects")
        .select("exam_id")
        .eq("subject_id", subject.id);

      if (linkedExams && linkedExams.length > 0) {
        const examIds = linkedExams.map(e => e.exam_id);
        
        if (formData.exam_date) {
          // Update linked exams with new date
          await supabase
            .from("exams")
            .update({ 
              exam_date: formData.exam_date,
              title: `${formData.name.trim()} Exam`
            })
            .in("id", examIds);
        }
      } else if (formData.exam_date) {
        // No linked exam exists, create one
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: examData } = await supabase
            .from("exams")
            .insert({
              user_id: user.id,
              title: `${formData.name.trim()} Exam`,
              exam_date: formData.exam_date,
            })
            .select()
            .single();

          if (examData) {
            await supabase
              .from("exam_subjects")
              .insert({
                exam_id: examData.id,
                subject_id: subject.id,
              });
          }
        }
      }

      toast.success("Subject updated successfully");
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      console.error("Error updating subject:", error);
      toast.error("Failed to update subject");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Subject</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Subject Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Mathematics"
              maxLength={100}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="semester">Semester</Label>
            <Select 
              value={formData.semester || "none"} 
              onValueChange={(value) => setFormData({ ...formData, semester: value === "none" ? "" : value })}
            >
              <SelectTrigger id="semester">
                <SelectValue placeholder="Select semester" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No semester</SelectItem>
                {SEMESTERS.map(sem => (
                  <SelectItem key={sem} value={sem}>{sem}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="teacher">Teacher</Label>
              <Input
                id="teacher"
                value={formData.teacher}
                onChange={(e) => setFormData({ ...formData, teacher: e.target.value })}
                placeholder="e.g., Dr. Smith"
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g., Room 101"
                maxLength={100}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="exam_date">Exam Date (Optional)</Label>
            <Input
              id="exam_date"
              type="date"
              value={formData.exam_date}
              onChange={(e) => setFormData({ ...formData, exam_date: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Color</Label>
            <SubjectColorPicker label="Subject color" value={formData.color} onChange={(color) => setFormData({ ...formData, color })} />
          </div>

          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditSubjectWithDetailsDialog;