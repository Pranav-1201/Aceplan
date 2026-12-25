import { PageSkeleton } from "@/components/PageSkeleton";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Printer, Settings, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AddPeriodDialog } from "@/components/AddPeriodDialog";
import { EditPeriodDialog } from "@/components/EditPeriodDialog";
import { UploadTimetableDialog } from "@/components/UploadTimetableDialog";
import { ClearTimetableDialog } from "@/components/ClearTimetableDialog";
import { ManageSubjectsDialog } from "@/components/ManageSubjectsDialog";
import { TimetableGrid } from "@/components/TimetableGrid";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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

interface Period {
  id: string;
  subject_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  location?: string;
  teacher?: string;
  notes?: string;
  subjects?: Subject;
}

const Timetable = () => {
  usePageTitle("Timetable");
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<Period[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const [isManageSubjectsOpen, setIsManageSubjectsOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<Period | null>(null);

  // Paper gets the light theme whichever one is on screen, also when printing from the browser menu.
  useEffect(() => {
    const root = document.documentElement;
    let wasDark = false;
    const before = () => {
      wasDark = root.classList.contains("dark");
      root.classList.remove("dark");
    };
    const after = () => {
      if (wasDark) root.classList.add("dark");
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      const [periodsData, subjectsData] = await Promise.all([
        supabase
          .from("timetable_periods")
          .select("*, subjects(*)")
          .order("day_of_week")
          .order("start_time"),
        supabase.from("subjects").select("*")
      ]);

      if (periodsData.error) throw periodsData.error;
      if (subjectsData.error) throw subjectsData.error;

      setPeriods(periodsData.data || []);
      setSubjects(subjectsData.data || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load timetable");
    } finally {
      setLoading(false);
    }
  };

  const handleClearTimetable = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("timetable_periods")
        .delete()
        .eq("user_id", user.id);

      if (error) throw error;

      toast.success("Timetable cleared successfully");
      setIsClearDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error("Error clearing timetable:", error);
      toast.error("Failed to clear timetable");
    }
  };

  if (loading) return <PageSkeleton />;

  return (
    <>
      
      <div className="page">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <h1 className="text-3xl font-bold">Timetable</h1>
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button onClick={() => setIsAddDialogOpen(true)}>Add a class</Button>
            <Button onClick={() => setIsUploadDialogOpen(true)} variant="outline">Read from a photo</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="More timetable actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => window.print()} disabled={periods.length === 0}>
                  <Printer className="mr-2 h-4 w-4" />
                  Print
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsManageSubjectsOpen(true)}>
                  <Settings className="mr-2 h-4 w-4" />
                  Manage subjects
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsClearDialogOpen(true)} className="text-destructive focus:text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Clear timetable
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {periods.length === 0 ? (
          <div className="rounded-lg bg-card p-6">
            <h2 className="mb-1 text-xl font-semibold">No classes yet</h2>
            <p className="text-muted-foreground">
              {subjects.length === 0
                ? "Read your timetable from a photo, or add your subjects first and then your classes."
                : "Add your first class, or read your whole timetable from a photo."}
            </p>
          </div>
        ) : (
          <div className="md:rounded-lg md:bg-card md:p-4 print:bg-transparent print:p-0">
            <TimetableGrid periods={periods} onSelect={(period) => setSelectedPeriod(period)} />
          </div>
        )}
      </div>
      <AddPeriodDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        subjects={subjects.filter(s => s.is_active)}
        onSuccess={fetchData}
      />

      {selectedPeriod && (
        <EditPeriodDialog
          open={!!selectedPeriod}
          onOpenChange={(open) => !open && setSelectedPeriod(null)}
          period={selectedPeriod}
          subjects={subjects.filter(s => s.is_active)}
          onSuccess={fetchData}
        />
      )}

      <UploadTimetableDialog
        open={isUploadDialogOpen}
        onOpenChange={setIsUploadDialogOpen}
        subjects={subjects.filter(s => s.is_active)}
        onSuccess={fetchData}
      />

      <ClearTimetableDialog
        open={isClearDialogOpen}
        onOpenChange={setIsClearDialogOpen}
        onConfirm={handleClearTimetable}
      />

      <ManageSubjectsDialog
        open={isManageSubjectsOpen}
        onOpenChange={setIsManageSubjectsOpen}
        subjects={subjects}
        onSuccess={fetchData}
      />
    </>
  );
};

export default Timetable;
