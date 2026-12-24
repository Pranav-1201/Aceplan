import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Maximize2, Pause, Play, Save } from "lucide-react";
import { SelectField } from "@/components/Fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useById, useRows } from "@/data/hooks";
import { clockTime, useTimer } from "@/hooks/useTimer";
import { elapsedSeconds } from "@/lib/studyTimer";

const FocusMode = lazy(() => import("@/components/FocusMode").then((module) => ({ default: module.FocusMode })));

// The timer on the home screen. A session can also be started from today's plan (TodayPlan); this card
// then shows it, because both read the same row.
const StudyTimer = () => {
  const { rows: [subjects, topics, assignments] } = useRows("subjects", "topics", "assignments");
  const timer = useTimer();
  const { session, busy, start, pause, resume, save } = timer;
  const [focused, setFocused] = useState(false);
  const leaveFocus = useCallback(() => setFocused(false), []);
  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [now, setNow] = useState(() => Date.now());

  // Redraw once a second while running. The time shown is computed from the row and the clock, never
  // counted up, so a throttled background tab cannot drift.
  const running = session?.status === "running";
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [running]);

  const subject = useById(subjects).get(session?.subject_id ?? "");
  const topic = useById(topics).get(session?.topic_id ?? "");
  const assignment = useById(assignments).get(session?.assignment_id ?? "");
  const name = subject?.name ?? assignment?.title ?? "Study";
  const topicsOfChosen = topics.filter((candidate) => candidate.subject_id === subjectId);

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-xl">Study timer</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {session ? (
          <p>
            <span className="font-semibold">{name}</span>
            {(topic || (assignment && subject)) && <span className="text-muted-foreground">, {topic?.name ?? assignment?.title}</span>}
          </p>
        ) : (
          <>
            <SelectField
              label="Subject"
              placeholder="Choose a subject"
              field={{ id: "timer-subject", value: subjectId, onChange: (value) => { setSubjectId(value); setTopicId(""); } }}
              options={subjects.filter(({ is_active }) => is_active).map(({ id, name }) => ({ value: id, label: name }))}
            />
            {topicsOfChosen.length > 0 && (
              <SelectField
                label="Topic"
                field={{ id: "timer-topic", value: topicId, onChange: setTopicId }}
                options={[{ value: "", label: "No topic" }, ...topicsOfChosen.map(({ id, name }) => ({ value: id, label: name }))]}
              />
            )}
          </>
        )}
        <p role="timer" className="font-display text-4xl font-bold tabular-nums">{clockTime(session ? elapsedSeconds(session, now) : 0)}</p>
        <div className="flex gap-2">
          {!session && (
            <Button className="flex-1" disabled={!subjectId || busy} onClick={() => start({ subject_id: subjectId, topic_id: topicId || null })}>
              <Play className="mr-2 h-4 w-4" />Start
            </Button>
          )}
          {running && (
            <Button className="flex-1" variant="secondary" disabled={busy} onClick={() => pause()}><Pause className="mr-2 h-4 w-4" />Pause</Button>
          )}
          {session?.status === "paused" && (
            <Button className="flex-1" disabled={busy} onClick={resume}><Play className="mr-2 h-4 w-4" />Resume</Button>
          )}
          {session && (
            <Button className="flex-1" variant="outline" disabled={busy} onClick={() => save(name)}><Save className="mr-2 h-4 w-4" />Save</Button>
          )}
        </div>
        {session && (
          <Button className="w-full" variant="ghost" onClick={() => setFocused(true)}><Maximize2 className="mr-2 h-4 w-4" />Focus mode</Button>
        )}
      </CardContent>
      {focused && <Suspense fallback={null}><FocusMode timer={timer} name={name} detail={topic?.name ?? (subject ? assignment?.title : undefined)} onClose={leaveFocus} /></Suspense>}
    </Card>
  );
};

export default StudyTimer;
