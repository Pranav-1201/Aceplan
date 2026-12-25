import { useEffect, useRef, useState } from "react";
import { Pause, Play, Save, X } from "lucide-react";
import { SelectField } from "@/components/Fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { clockTime, type useTimer } from "@/hooks/useTimer";
import { nextPhase, PRESETS, readFocusSettings, saveFocusSettings, startBlock, type Phase } from "@/lib/focus";
import { elapsedSeconds } from "@/lib/studyTimer";

/** Two short notes. Made by the browser, so there is no sound file to load. */
function chime(context: AudioContext | null) {
  if (!context) return;
  for (const [i, pitch] of [660, 880].entries()) {
    const at = context.currentTime + i * 0.25;
    const note = context.createOscillator();
    const volume = context.createGain();
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0.2, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    note.connect(volume).connect(context.destination);
    note.start(at);
    note.stop(at + 0.5);
  }
}

interface FocusModeProps {
  timer: ReturnType<typeof useTimer>;
  name: string;
  detail?: string;
  onClose: () => void;
}

// The study timer alone on the screen, in blocks with breaks. Closing it changes nothing: the session goes on.
export const FocusMode = ({ timer: { session, busy, pause, resume, save }, name, detail, onClose }: FocusModeProps) => {
  const [settings, setSettings] = useState(readFocusSettings);
  const preset = PRESETS.find(({ id }) => id === settings.preset) ?? PRESETS[0];
  const [now, setNow] = useState(() => Date.now());
  const [phase, setPhase] = useState<Phase>(() =>
    (session?.status === "running" ? startBlock(elapsedSeconds(session, Date.now()), preset) : { kind: "ready" }));
  const audio = useRef<AudioContext | null>(null);
  const elapsed = session ? elapsedSeconds(session, now) : 0;

  useEffect(() => {
    if (readFocusSettings().sound) audio.current ??= new AudioContext();
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(interval);
      void audio.current?.close();
      audio.current = null;
    };
  }, []);

  // Saved or ended somewhere else.
  useEffect(() => {
    if (!session) onClose();
  }, [session, onClose]);

  useEffect(() => {
    const next = session && nextPhase(phase, elapsed, now, preset);
    if (!next) return;
    setPhase(next.phase);
    if (settings.sound) chime(audio.current);
    if (next.endedAt === undefined || session.status !== "running") return;
    // Not paused after all, for example because the server refused: then the timer just runs on.
    void pause(next.endedAt).then((paused) => { if (!paused) setPhase({ kind: "work", until: null }); });
  }, [session, phase, elapsed, now, preset, settings.sound, pause]);

  const change = (changes: Partial<typeof settings>) => {
    const next = { ...settings, ...changes };
    setSettings(next);
    saveFocusSettings(next);
    // Browsers allow sound only after a click, so it is prepared here and when a block begins.
    if (next.sound) audio.current ??= new AudioContext();
    if (changes.preset && phase.kind === "work") setPhase(startBlock(elapsed, PRESETS.find(({ id }) => id === changes.preset)!));
  };
  const begin = async () => {
    if (settings.sound) audio.current ??= new AudioContext();
    if (await resume()) setPhase(startBlock(elapsed, preset));
  };

  if (!session) return null;
  const running = session.status === "running";
  const left = phase.kind === "break" ? Math.max(0, Math.ceil((phase.endsAt - now) / 1000))
    : phase.kind === "work" && phase.until !== null ? Math.max(0, phase.until - elapsed) : null;
  const says = phase.kind === "break" ? "Break" : running ? "Focus" : phase.kind === "ready" ? "Ready for the next block" : "Paused";

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="inset-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col items-center justify-center gap-6 overflow-y-auto border-0 bg-background p-6 text-center text-foreground sm:rounded-none">
        <div>
          <DialogTitle className="break-words text-2xl">{name}</DialogTitle>
          <DialogDescription className="text-base">{detail ?? "Study session"}</DialogDescription>
        </div>
        <p role="status" className="text-lg font-medium">{says}</p>
        <p role="timer" className="font-display text-7xl font-bold tabular-nums sm:text-9xl">{clockTime(left ?? elapsed)}</p>
        {left !== null && <p className="text-muted-foreground">Studied in this session: <span className="tabular-nums">{clockTime(elapsed)}</span></p>}
        <div className="flex flex-wrap justify-center gap-2">
          {running
            ? <Button size="lg" variant="secondary" disabled={busy} onClick={() => pause()}><Pause className="mr-2 h-4 w-4" />Pause</Button>
            : (
              <Button size="lg" disabled={busy} onClick={phase.kind === "work" ? resume : begin}>
                <Play className="mr-2 h-4 w-4" />{phase.kind === "work" ? "Resume" : phase.kind === "break" ? "Skip the break" : "Start a block"}
              </Button>
            )}
          <Button size="lg" variant="outline" disabled={busy} onClick={() => save(name)}><Save className="mr-2 h-4 w-4" />Save</Button>
          <Button size="lg" variant="ghost" onClick={onClose}><X className="mr-2 h-4 w-4" />Leave focus mode</Button>
        </div>
        <div className="w-full max-w-xs space-y-4 text-left">
          <SelectField
            label="Blocks"
            field={{ id: "focus-preset", value: preset.id, onChange: (id) => change({ preset: id }) }}
            options={PRESETS.map(({ id, label }) => ({ value: id, label }))}
          />
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="focus-sound">Sound at the end of a block</Label>
            <Switch id="focus-sound" checked={settings.sound} onCheckedChange={(sound) => change({ sound })} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
