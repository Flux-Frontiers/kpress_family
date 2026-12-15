// The tour through the years: the cart parks at one line's tree, the year
// slider plays from the line's first recorded birth, and the tour stops at
// each recorded birth to read that person's life: name, birth and death,
// from their record page. Estimated and undated people grow in without a
// word, and a living person is never read (familyTimeline.ts keeps them
// hidden until Today).

import type { PersonPage } from "./familyCatalog";
import { LIFESPAN } from "./familyYears";
import type { Forest } from "./forest";
import { THIN_YEARS } from "./timelineGate";

/** One line's tour: the years it plays and the births it stops at. */
export type LineTourPlan = {
  /** Index into forest.trees. */
  tree: number;
  from: number;
  to: number;
  /** Recorded births, earliest first. */
  stops: { id: string; year: number }[];
};

/**
 * Plan the tour of one line's tree, or null when nobody on it has a recorded
 * birth year (or the family has no years at all).
 *
 * :param forest: The orchard.
 * :param tree: Index into forest.trees.
 */
export function planLineTour(forest: Pick<Forest, "trees" | "timeline">, tree: number): LineTourPlan | null {
  const tl = forest.timeline;
  const site = forest.trees[tree];
  if (!tl || !site) return null;
  const stops: { id: string; year: number }[] = [];
  let last = -Infinity;
  for (const id of site.people) {
    const y = tl.years.get(id);
    if (!y || y.living || y.born === null) continue;
    last = Math.max(last, (y.died ?? y.born + LIFESPAN) + THIN_YEARS);
    if (!y.estimated) stops.push({ id, year: y.born });
  }
  if (!stops.length) return null;
  stops.sort((a, b) => a.year - b.year);
  const from = Math.max(tl.span[0], stops[0]!.year);
  return { tree, from, to: Math.min(tl.span[1], Math.max(last, stops[stops.length - 1]!.year)), stops };
}

const MONTHS: Record<string, string> = {
  JAN: "January", FEB: "February", MAR: "March", APR: "April", MAY: "May", JUN: "June",
  JUL: "July", AUG: "August", SEP: "September", OCT: "October", NOV: "November", DEC: "December",
};
const WORDS: Record<string, string> = {
  ABT: "about", ABOUT: "about", CA: "about", CIRCA: "about", EST: "about", CAL: "about",
  BEF: "before", AFT: "after", BET: "between", AND: "and", FROM: "from", TO: "to",
};

/**
 * A GEDCOM date as a person says it: "ABT SEP 1659" is "about September 1659".
 *
 * :param raw: The date as the record writes it.
 */
export function spokenDate(raw: string): string {
  return raw.trim().split(/\s+/).map((w) => {
    const u = w.replace(/\.$/, "").toUpperCase();
    return MONTHS[u] ?? WORDS[u] ?? w;
  }).join(" ");
}

/** "WASHINGTON" is "Washington"; a name already in mixed case stays. */
const spokenName = (name: string) =>
  name.split(/\s+/).map((w) => (/^[A-Z][A-Z'-]+$/.test(w) ? w[0] + w.slice(1).toLowerCase() : w)).join(" ");

/** "Birth 22 FEB 1732 in Wakefield, Popes Creek, Westmoreland, Virginia" as "22 February 1732 in Wakefield, Virginia". */
function spokenEvent(label: string): string {
  const body = label.replace(/^\S+\s*/, "");
  const at = body.indexOf(" in ");
  const date = spokenDate(at >= 0 ? body.slice(0, at) : body);
  if (at < 0) return date;
  const parts = body.slice(at + 4).split(",").map((p) => p.trim()).filter(Boolean);
  const place = parts.length > 2 ? `${parts[0]}, ${parts[parts.length - 1]}` : parts.join(", ");
  return date ? `${date} in ${place}` : `in ${place}`;
}

/**
 * What the tour reads of a person: name, birth and death.
 *
 * :param page: The person's record page.
 */
export function spokenLife(page: PersonPage): string {
  const birth = page.events.find((e) => e.type === "BIRT");
  const death = page.events.find((e) => e.type === "DEAT");
  const said = [birth ? `born ${spokenEvent(birth.label)}` : null, death ? `died ${spokenEvent(death.label)}` : null]
    .filter((s): s is string => s !== null && !/^(born|died)\s*$/.test(s));
  return `${spokenName(page.name)}${said.length ? `, ${said.join("; ")}` : ""}.`;
}
