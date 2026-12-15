import { Pause, Play, X } from "lucide-react";
import { useEffect } from "react";
import type { Forest } from "./forest";
import { loadPersonPage } from "./familyCatalog";
import { spokenLife } from "./lineTour";
import { hush, speak, speaking } from "./speech";
import { useGame } from "./store";

/** How long the slider rests on each step while it plays, ms. */
export const STEP_MS = 120;
/** About how many steps a full play takes, whatever the family's span. */
const PLAY_STEPS = 250;

/** Years per step while playing: one, or more for a family spanning centuries. */
export function playStride(span: [number, number]): number {
  return Math.max(1, Math.round((span[1] - span[0]) / PLAY_STEPS));
}

/** Steps the playing slider forward. In the HUD, which stays mounted when the bar is hidden. */
export function useTimelinePlayback(forest: Forest) {
  const playing = useGame((s) => s.timelinePlaying);
  useEffect(() => {
    const span = forest.timeline?.span;
    if (!playing || !span) return;
    const stride = playStride(span);
    const id = window.setInterval(() => {
      const s = useGame.getState();
      const next = Math.min(span[1], (s.timelineYear ?? span[0]) + stride);
      s.setTimeline(next, next < span[1]);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [playing, forest]);
}

/** Hands focus back to the orchard, so Space and the arrows drive rather than press or scrub. */
const release = () => (document.activeElement as HTMLElement | null)?.blur();

/**
 * The year slider's bar: a slider from the family's first year to today, play
 * and pause, and how many lines stand at that year. It sits where the search
 * does. At the slider's end the orchard is as it draws today.
 */
export function TimelineBar({ forest }: { forest: Forest }) {
  const year = useGame((s) => s.timelineYear);
  const playing = useGame((s) => s.timelinePlaying);
  const setTimeline = useGame((s) => s.setTimeline);
  const timeline = forest.timeline;
  if (!timeline || year === null) return null;
  const [first, last] = timeline.span;
  const atEnd = year >= last;
  let standing = 0;
  for (const founded of timeline.tree) if (atEnd || year >= founded) standing++;
  return (
    <div className="rounded-md border border-border bg-surface/90 px-3 py-2">
      <div className="flex items-center gap-2">
        <button type="button"
          onClick={() => { release(); if (playing) setTimeline(year, false); else setTimeline(atEnd ? first : year, true); }}
          className="-my-1 -ml-1 grid size-9 shrink-0 place-items-center rounded-md text-fg"
          aria-label={playing ? "Pause the years" : atEnd ? "Play the years from the start" : "Play the years"}>
          {playing ? <Pause className="size-4" strokeWidth={1.75} /> : <Play className="size-4" strokeWidth={1.75} />}
        </button>
        <p className="font-display text-xl leading-none tabular-nums">{atEnd ? "Today" : year}</p>
        <p className="ml-auto min-w-0 truncate text-right text-xs text-muted tabular-nums">
          {standing} of {forest.trees.length} lines
        </p>
        <button type="button" onClick={() => { release(); setTimeline(null); }}
          className="-my-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-md text-muted"
          aria-label="Close the year slider: the orchard as it is today">
          <X className="size-4" strokeWidth={1.75} />
        </button>
      </div>
      <input type="range" min={first} max={last} step={1} value={Math.min(year, last)}
        onChange={(e) => setTimeline(Number(e.target.value))}
        onPointerUp={release}
        aria-label="Year" aria-valuetext={atEnd ? "Today" : String(year)}
        className="mt-1 w-full" />
    </div>
  );
}

/** At least this long on each birth, ms, spoken or not. */
const STOP_MS = 2500;
/** Cart speed, m/s, that means the driver has taken over and the tour ends. */
const DRIVE_OFF = 1;

/**
 * Plays the tour through the years (lineTour.ts): steps the slider from the
 * line's first year to its last, and at each recorded birth holds while the
 * person's life is shown and, with narration on, read. Moving the slider,
 * closing it or driving off ends the tour. In the HUD.
 */
export function useLineTour(forest: Forest) {
  const plan = useGame((s) => s.lineTour);
  useEffect(() => {
    if (!plan) return;
    let k = 0;
    let set = plan.from;
    let holdUntil = 0;
    let loading = false;
    const started = Date.now();
    const stride = playStride([plan.from, plan.to]);
    const end = () => {
      if (useGame.getState().lineTour === plan) useGame.getState().setLineTour(null);
      hush();
    };
    const id = window.setInterval(() => {
      const s = useGame.getState();
      const takenOver = s.timelineYear !== set || s.timelinePlaying || (Date.now() - started > 1500 && Math.abs(s.speed) > DRIVE_OFF);
      if (takenOver) return end();
      if (loading || Date.now() < holdUntil || speaking()) return;
      const stop = plan.stops[k];
      if (stop && stop.year <= set) {
        k++;
        loading = true;
        loadPersonPage(s.familyBase, stop.id)
          .then(spokenLife)
          .catch(() => null)
          .then((text) => {
            loading = false;
            const now = useGame.getState();
            if (now.lineTour !== plan || !text) return;
            now.setTourNote(text);
            holdUntil = Date.now() + Math.max(STOP_MS, now.preferences.narrate ? 0 : text.split(/\s+/).length * 300);
            if (now.preferences.narrate && !now.preferences.silent) speak(text);
          });
        return;
      }
      if (set >= plan.to) return end();
      set = Math.min(plan.to, set + stride, stop ? Math.max(stop.year, set + 1) : Infinity);
      s.setTimeline(set, false);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [plan, forest]);
}
