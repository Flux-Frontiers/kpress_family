import { Pause, Play, X } from "lucide-react";
import { useEffect } from "react";
import type { Forest } from "./forest";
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
