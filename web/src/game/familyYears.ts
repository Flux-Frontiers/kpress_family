// A year for each person in the family, for the orchard's year slider. The
// export carries four-digit years only, and many people have none, so a
// missing birth year is estimated from the dated people around it. No year is
// ever given to a living person: their kin's years would place them within a
// generation, which is what the export's redaction hides.

import type { FamilyIndex } from "./familyCatalog";
import { yearOf } from "./familyForest";

/** Age at a person's first marriage. */
export const MARRY_AGE = 25;
/** A parent's age at the birth of their eldest child. */
export const PARENT_AGE = 27;
/** Years from a marriage to its first child. */
export const FIRST_CHILD = 2;
/** Years a person with a birth year and no death year is present; also a
 * birth year's last resort, the recorded death year minus this. */
export const LIFESPAN = 70;

/**
 * A person's years. `born` may be estimated, and `estimated` says so; `died`
 * is only ever the recorded year, dropped when it comes before the birth (a
 * slip such as 0074 for 1674). A living person has neither.
 */
export type PersonYears = { born: number | null; died: number | null; estimated: boolean; living: boolean };

const earliest = (years: (number | null)[]) => {
  const dated = years.filter((y): y is number => y !== null);
  return dated.length ? Math.min(...dated) : null;
};

/**
 * Estimate one birth year from the years already known, by the first rule
 * that gives one: own marriage, eldest child, parents' marriage, a sibling,
 * and last their own recorded death minus LIFESPAN.
 *
 * :param index: The family.
 * :param id: A person who is not living and has no birth year.
 * :param born: Birth years known so far, by person.
 * :returns: The estimate, or null when no rule gives one.
 */
function estimate(index: FamilyIndex, id: string, born: Map<string, number>): number | null {
  const own = index.familiesOf.get(id) ?? [];
  const married = earliest(own.map((f) => yearOf(index.family.get(f)!.married)));
  if (married !== null) return married - MARRY_AGE;
  const child = earliest(own.flatMap((f) => index.family.get(f)!.children.map((c) => born.get(c) ?? null)));
  if (child !== null) return child - PARENT_AGE;
  const birth = index.birthFamilies.get(id) ?? [];
  const parents = earliest(birth.map((f) => yearOf(index.family.get(f)!.married)));
  if (parents !== null) return parents + FIRST_CHILD;
  const sibling = earliest(birth.flatMap((f) => index.family.get(f)!.children.filter((c) => c !== id).map((c) => born.get(c) ?? null)));
  if (sibling !== null) return sibling;
  const died = yearOf(index.person.get(id)!.died);
  return died === null ? null : died - LIFESPAN;
}

/**
 * Every person's birth and death year, with missing birth years estimated.
 * Pass one estimates from recorded years only; pass two retries the rest
 * using pass one's estimates too. A living person gets no year, and a person
 * with nothing to estimate from gets none.
 *
 * :param index: The family.
 * :returns: Years by person id, for every person in the catalog.
 */
export function yearsFor(index: FamilyIndex): Map<string, PersonYears> {
  const recorded = new Map<string, number>();
  for (const p of index.catalog.people) {
    const y = p.living ? null : yearOf(p.born);
    if (y !== null) recorded.set(p.id, y);
  }
  const missing = index.catalog.people.filter((p) => !p.living && !recorded.has(p.id)).map((p) => p.id);

  const known = new Map(recorded);
  for (const pass of [recorded, null]) {
    const from = pass ?? new Map(known);
    for (const id of missing) {
      if (known.has(id)) continue;
      const y = estimate(index, id, from);
      if (y !== null) known.set(id, y);
    }
  }

  const out = new Map<string, PersonYears>();
  for (const p of index.catalog.people) {
    if (p.living) {
      out.set(p.id, { born: null, died: null, estimated: false, living: true });
      continue;
    }
    const born = known.get(p.id) ?? null;
    const recordedDeath = yearOf(p.died);
    const died = recordedDeath !== null && born !== null && recordedDeath < born ? null : recordedDeath;
    out.set(p.id, { born, died, estimated: born !== null && !recorded.has(p.id), living: false });
  }
  return out;
}

/**
 * The slider's range: the earliest year in the model to the latest, or to
 * `now` when anyone is living.
 *
 * :param years: From `yearsFor`.
 * :param now: The current year.
 * :returns: [first, last], or null when nobody has a year.
 */
export function yearSpan(years: Map<string, PersonYears>, now: number): [number, number] | null {
  const all = [...years.values()].flatMap((y) => [y.born, y.died]).filter((y): y is number => y !== null);
  if (!all.length) return null;
  const living = [...years.values()].some((y) => y.living);
  return [Math.min(...all), living ? now : Math.max(...all)];
}

/**
 * Whether a person's leaves show at a slider year. At the slider's end
 * everyone shows, as the orchard draws today. Before it, a living person
 * never shows, a person with no year always shows, and anyone else shows
 * from their birth year until their death year, or for LIFESPAN years when
 * no death is recorded.
 *
 * :param y: The person's years.
 * :param year: The slider year.
 * :param end: The slider's last year.
 * :returns: True when the person is present.
 */
export function presentAt(y: PersonYears, year: number, end: number): boolean {
  if (year >= end) return true;
  if (y.living) return false;
  if (y.born === null) return true;
  return year >= y.born && year < (y.died ?? y.born + LIFESPAN);
}
