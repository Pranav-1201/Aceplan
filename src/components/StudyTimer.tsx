import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Timer, Play, Pause, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { todayLocal } from "@/lib/localDate";
import { toast } from "sonner";
import { checkStudySessionBadges } from "@/lib/badgeUtils";
import {
  elapsedSeconds,
  pauseUpdate,
  resumeUpdate,
  startInsert,
  stopUpdate,
  type SessionStatus,
  type TimerRow,
} from "@/lib/studyTimer";

interface StudyTimerProps {
  subjects: { id: string; name: string }[];
}

// The open (running or paused) `study_sessions` row. The database allows at most one per user
// (unique index, migration 20261118000000), so this is the whole timer state: a reload, a second
// tab or a crash all find the same row. The arithmetic lives in src/lib/studyTimer.ts.
interface OpenSession extends TimerRow {
  id: string;
  subject_id: string | null;
}

// Postgres error code for a unique-index violation.
const UNIQUE_VIOLATION = "23505";

const formatTime = (totalSeconds: number) => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hours, minutes, secs].map((n) => n.toString().padStart(2, "0")).join(":");
};

const StudyTimer = ({ subjects }: StudyTimerProps) => {
  const [session, setSession] = useState<OpenSession | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);

  // Load the user's open session, if any. Used on mount and after a duplicate-start conflict.
  const loadOpenSession = useCallback(async () => {
    const { data, error } = await supabase
      .from("study_sessions")
      .select("id, subject_id, status, duration, resumed_at")
      .in("status", ["running", "paused"])
      .maybeSingle();
    if (error) {
      console.error("Failed to load the open study session:", error);
      return;
    }
    if (data) {
      setSession({ ...data, status: data.status as SessionStatus });
      setSelectedSubjectId(data.subject_id ?? "");
    } else {
      setSession(null);
    }
  }, []);

  useEffect(() => {
    // The previous timer kept its state here. Nothing reads it now, so remove stale copies.
    localStorage.removeItem("activeTimer");
    loadOpenSession();
  }, [loadOpenSession]);

  // Redraw once a second while running. The seconds shown are computed from the row and the
  // clock, never counted up, so a throttled background tab cannot drift.
  const isRunning = session?.status === "running";
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const seconds = session ? elapsedSeconds(session, now) : 0;
  const subjectName = (id: string | null) => subjects.find((s) => s.id === id)?.name || "subject";

  // Runs a database action with the buttons disabled, so a double click cannot send it twice.
  const guarded = async (action: () => Promise<void>, failure: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      console.error(failure, error);
      toast.error(failure);
    } finally {
      setBusy(false);
    }
  };

  const handleStart = () =>
    guarded(async () => {
      if (!selectedSubjectId) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const instant = Date.now();
      const { data, error } = await supabase
        .from("study_sessions")
        .insert(startInsert(user.id, selectedSubjectId, instant, todayLocal()))
        .select("id, subject_id, status, duration, resumed_at")
        .single();
      if (error) {
        if (error.code === UNIQUE_VIOLATION) {
          // Another tab already started a session: show that one instead of making a second.
          toast.info("A study session is already open; showing it");
          await loadOpenSession();
          return;
        }
        throw error;
      }
      setNow(instant);
      setSession({ ...data, status: data.status as SessionStatus });
    }, "Failed to start the study session");

  const handlePause = () =>
    guarded(async () => {
      if (!session) return;
      const { data, error } = await supabase
        .from("study_sessions")
        .update(pauseUpdate(session, Date.now()))
        .eq("id", session.id)
        .select("id, subject_id, status, duration, resumed_at")
        .single();
      if (error) throw error;
      setSession({ ...data, status: data.status as SessionStatus });
    }, "Failed to pause the study session");

  const handleResume = () =>
    guarded(async () => {
      if (!session) return;
      const instant = Date.now();
      const { data, error } = await supabase
        .from("study_sessions")
        .update(resumeUpdate(session, instant))
        .eq("id", session.id)
        .select("id, subject_id, status, duration, resumed_at")
        .single();
      if (error) throw error;
      setNow(instant);
      setSession({ ...data, status: data.status as SessionStatus });
    }, "Failed to resume the study session");

  // "Save & Reset": finish the session. Works from running or paused.
  const handleStop = () =>
    guarded(async () => {
      if (!session) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const final = stopUpdate(session, Date.now());
      const name = subjectName(session.subject_id);

      if (final.duration <= 0) {
        // Nothing was studied: remove the row instead of keeping an empty session.
        const { error } = await supabase.from("study_sessions").delete().eq("id", session.id);
        if (error) throw error;
        toast.info("No time recorded to save");
      } else {
        const { error } = await supabase
          .from("study_sessions")
          .update({ ...final, notes: `Study session for ${name}` })
          .eq("id", session.id);
        if (error) throw error;
        // Badges are checked only for a completed session, so unfinished time never earns one.
        await checkStudySessionBadges(user.id, final.duration);
        toast.success(`${name} session saved: ${formatTime(final.duration)}`);
      }
      setSession(null);
    }, "Failed to save study session");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Timer className="h-5 w-5" />
          Study Timer
        </CardTitle>
        <CardDescription>
          Your session is saved as you go, so closing the tab never loses it
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <label htmlFor="timer-subject" className="text-sm font-medium">Select Subject</label>
          <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId} disabled={!!session}>
            <SelectTrigger id="timer-subject">
              <SelectValue placeholder="Choose a subject to study" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((subject) => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="text-center">
          <div className="text-2xl sm:text-3xl md:text-4xl font-display tabular-nums font-bold mb-3 md:mb-4">{formatTime(seconds)}</div>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            {!session && (
              <Button onClick={handleStart} className="flex-1" disabled={!selectedSubjectId || busy}>
                <Play className="h-4 w-4 mr-2" />
                Start
              </Button>
            )}
            {session?.status === "running" && (
              <Button onClick={handlePause} variant="secondary" className="flex-1" disabled={busy}>
                <Pause className="h-4 w-4 mr-2" />
                Pause
              </Button>
            )}
            {session?.status === "paused" && (
              <Button onClick={handleResume} className="flex-1" disabled={busy}>
                <Play className="h-4 w-4 mr-2" />
                Resume
              </Button>
            )}
            {session && (
              <Button onClick={handleStop} variant="outline" className="flex-1" disabled={busy}>
                <Save className="h-4 w-4 mr-2" />
                Save & Reset
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default StudyTimer;
