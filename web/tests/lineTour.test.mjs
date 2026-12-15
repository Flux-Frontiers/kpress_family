// The tour through the years: one line's tree grows while the slider plays,
// and the tour reads each recorded birth as the slider reaches it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { orchardArgs } from "./orchard.mjs";
const require = createRequire(import.meta.url);

const build = process.env.FOREST_TEST_BUILD;
const { getForest } = require(`${build}/forest.js`);
const { planLineTour, spokenLife, spokenDate } = require(`${build}/lineTour.js`);

const [family, focal] = orchardArgs();
const forest = getForest(family, focal);
const living = new Set(family.people.filter((p) => p.living).map((p) => p.id));

test("a line tour stops at recorded births only, in order, never at the living", () => {
  const tl = forest.timeline;
  let planned = 0;
  forest.trees.forEach((t, i) => {
    const plan = planLineTour(forest, i);
    if (!plan) return;
    planned++;
    assert.equal(plan.tree, i);
    assert.ok(plan.stops.length > 0, t.line.slug);
    assert.ok(plan.from >= tl.span[0] && plan.from <= plan.to && plan.to <= tl.span[1], t.line.slug);
    plan.stops.forEach((s, k) => {
      const y = tl.years.get(s.id);
      assert.ok(t.people.includes(s.id), `${s.id} is on ${t.line.slug}`);
      assert.ok(!living.has(s.id) && !y.living, `${s.id} is not living`);
      assert.equal(y.estimated, false, `${s.id} has a recorded birth`);
      assert.equal(s.year, y.born);
      assert.ok(s.year >= plan.from && s.year <= plan.to, `${s.id} inside the tour`);
      if (k) assert.ok(s.year >= plan.stops[k - 1].year, "in order");
    });
  });
  assert.ok(planned > 0, "some Kennedy line can be toured");
});

test("a line with no recorded birth has no tour", () => {
  const t = forest.trees.findIndex((s) => s.people.every((id) => {
    const y = forest.timeline.years.get(id);
    return !y || y.living || y.estimated || y.born === null;
  }));
  if (t >= 0) assert.equal(planLineTour(forest, t), null);
  assert.equal(planLineTour({ ...forest, timeline: null }, 0), null);
});

test("GEDCOM dates are read the way a person says them", () => {
  assert.equal(spokenDate("22 FEB 1732"), "22 February 1732");
  assert.equal(spokenDate("ABOUT 1404"), "about 1404");
  assert.equal(spokenDate("ABT SEP 1659"), "about September 1659");
  assert.equal(spokenDate("BET 1650 AND 1655"), "between 1650 and 1655");
  assert.equal(spokenDate("BEF 1700"), "before 1700");
});

test("a life is read as name, birth and death, with the place cut to its ends", () => {
  const page = {
    id: "I1", name: "George WASHINGTON", sex: "M", line: "washington", living: false, summary: null,
    events: [
      { type: "BIRT", label: "Birth 22 FEB 1732 in Wakefield, Popes Creek, Westmoreland, Virginia", date: "1732-02-22", place: null },
      { type: "DEAT", label: "Death 14 DEC 1799 in Mount Vernon, Fairfax, Virginia", date: "1799-12-14", place: null },
      { type: "BURI", label: "Burial 18 DEC 1799 in Mount Vernon, Fairfax, Virginia", date: "1799-12-18", place: null },
    ],
    parents: [], spouses: [], children: [], record: null,
  };
  assert.equal(spokenLife(page),
    "George Washington, born 22 February 1732 in Wakefield, Virginia; died 14 December 1799 in Mount Vernon, Virginia.");
  assert.equal(spokenLife({ ...page, events: [{ type: "BIRT", label: "Birth ABOUT 1404", date: null, place: null }] }),
    "George Washington, born about 1404.");
  assert.equal(spokenLife({ ...page, events: [] }), "George Washington.");
});
