// The orchard through time: which leaves show at a slider year. The layout
// never changes; a leaf shows from its person's birth (and not before its
// tree's founding) until their death, and the renderer collapses the rest in
// the vertex shader from these windows and one year uniform, as
// knowledge_press's literary timeline does. With the slider off, or at its
// end, everyone shows, as the orchard draws today.

import type { FamilyIndex } from "./familyCatalog";
import { foundingYear, LEAVES_PER_PERSON, SPRAYS_PER_PERSON, type HomeTree } from "./familyForest";
import type { Forest } from "./forest";
import { LIFESPAN, type PersonYears } from "./familyYears";

/** The shader's year while the slider is off or at its end: later than any window. */
export const TIMELINE_OFF = 1e6;
/** A window bound for "no bound": earlier or later than any year. */
const OPEN = 1e7;

/**
 * The years a person's leaves show, [from, to), before the slider's end. A
 * living person never shows before the end, and a person with no year always
 * does.
 *
 * :param y: The person's years; undefined counts as no year.
 * :param founded: Their tree's founding year, or null; their leaves wait for it.
 * :returns: [from, to].
 */
export function personWindow(y: PersonYears | undefined, founded: number | null): [number, number] {
  if (y?.living) return [TIMELINE_OFF, TIMELINE_OFF];
  const born = y?.born ?? null;
  const from = Math.max(born ?? -OPEN, founded ?? -OPEN);
  const to = y?.died ?? (born === null ? OPEN : born + LIFESPAN);
  return [from, to];
}

/**
 * Whether a window shows at a slider year.
 *
 * :param w: [from, to] from `personWindow`.
 * :param year: The slider year, or null when the slider is off or at its end.
 */
export function shownAt(w: readonly [number, number], year: number | null): boolean {
  return year === null || (year >= w[0] && year < w[1]);
}

/**
 * Each line tree's founding year, by index into forest.trees.
 *
 * :param forest: The orchard.
 * :param index: Its family.
 */
export function treeFoundings(forest: Forest, index: FamilyIndex): (number | null)[] {
  return forest.trees.map((t) => {
    const line = index.line.get(t.line.slug);
    return line ? foundingYear(index, line) : null;
  });
}

/**
 * Every line-tree leaf's window, as [from, to] pairs in forest.leaves order.
 *
 * :param forest: The orchard.
 * :param years: From `yearsFor`.
 * :param foundings: From `treeFoundings`.
 */
export function leafWindows(forest: Forest, years: Map<string, PersonYears>, foundings: (number | null)[]): Float32Array {
  const out = new Float32Array(forest.leaves.count * 2);
  forest.trees.forEach((t, ti) => {
    for (let k = 0; k < t.leafCount; k++) {
      const w = personWindow(years.get(t.people[Math.floor(k / LEAVES_PER_PERSON)]!), foundings[ti] ?? null);
      out.set(w, (t.leafStart + k) * 2);
    }
  });
  return out;
}

/**
 * Every home-tree spray's window, as [from, to] pairs in foliage order. The
 * home tree itself always stands.
 *
 * :param home: The home tree.
 * :param years: From `yearsFor`.
 */
export function sprayWindows(home: HomeTree, years: Map<string, PersonYears>): Float32Array {
  const out = new Float32Array(home.foliage.count * 2);
  for (let k = 0; k < home.foliage.count; k++) {
    out.set(personWindow(years.get(home.people[Math.floor(k / SPRAYS_PER_PERSON)]!), null), k * 2);
  }
  return out;
}

/**
 * The year a `?year=` address names, or null, e.g. `?year=1750`. A year
 * outside the slider's span is ignored, so the orchard opens as today.
 *
 * :param search: location.search.
 * :param span: The slider's [first, last], or null when there is no slider.
 */
export function yearFromSearch(search: string, span: [number, number] | null): number | null {
  const raw = new URLSearchParams(search).get("year")?.trim();
  if (!span || !raw || !/^-?\d+$/.test(raw)) return null;
  const year = Number(raw);
  return year >= span[0] && year < span[1] ? year : null;
}
