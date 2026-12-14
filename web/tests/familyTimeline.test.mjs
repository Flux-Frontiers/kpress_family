// Which leaves show at a slider year, over the real Kennedy orchard.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { orchardArgs } from "./orchard.mjs";
const require = createRequire(import.meta.url);

const build = process.env.FOREST_TEST_BUILD;
const { getForest } = require(`${build}/forest.js`);
const { indexCatalog } = require(`${build}/familyCatalog.js`);
const { LEAVES_PER_PERSON, SPRAYS_PER_PERSON } = require(`${build}/familyForest.js`);
const { yearsFor, yearSpan, LIFESPAN } = require(`${build}/familyYears.js`);
const {
  personWindow, shownAt, treeFoundings, leafWindows, sprayWindows, yearFromSearch, TIMELINE_OFF,
} = require(`${build}/familyTimeline.js`);

const [family, focal] = orchardArgs();
const index = indexCatalog(family);
const forest = getForest(family, focal);
const years = yearsFor(index);
const [first, end] = yearSpan(years, 2026);
const foundings = treeFoundings(forest, index);
const leaves = leafWindows(forest, years, foundings);
const sprays = sprayWindows(forest.corpusTree, years);
const windowAt = (arr, i) => [arr[i * 2], arr[i * 2 + 1]];

test("every tree knows a person for each of its leaves", () => {
  for (const t of forest.trees) assert.equal(t.leafCount, t.people.length * LEAVES_PER_PERSON, t.line.slug);
  assert.ok(forest.corpusTree.people.includes(focal));
});

test("with the slider off, every leaf and spray shows, as today", () => {
  for (let i = 0; i < forest.leaves.count; i++) assert.ok(shownAt(windowAt(leaves, i), null), `leaf ${i}`);
  for (let i = 0; i < forest.corpusTree.foliage.count; i++) assert.ok(shownAt(windowAt(sprays, i), null), `spray ${i}`);
});

test("no leaf or spray of a living person shows before the slider's end", () => {
  const living = new Set(family.people.filter((p) => p.living).map((p) => p.id));
  let checked = 0;
  forest.trees.forEach((t) => {
    for (let k = 0; k < t.leafCount; k++) {
      if (!living.has(t.people[Math.floor(k / LEAVES_PER_PERSON)])) continue;
      checked++;
      const w = windowAt(leaves, t.leafStart + k);
      for (let year = first; year < end; year++) assert.equal(shownAt(w, year), false, `${t.line.slug} leaf ${k} at ${year}`);
    }
  });
  const sprayPeople = forest.corpusTree.people;
  for (let k = 0; k < forest.corpusTree.foliage.count; k++) {
    if (!living.has(sprayPeople[Math.floor(k / SPRAYS_PER_PERSON)])) continue;
    checked++;
    for (let year = first; year < end; year++) assert.equal(shownAt(windowAt(sprays, k), year), false, `spray ${k} at ${year}`);
  }
  assert.ok(checked > 0, "the Kennedy orchard has living people's leaves to check");
});

test("a leaf waits for its tree's founding", () => {
  let checked = 0;
  forest.trees.forEach((t, ti) => {
    if (foundings[ti] === null) return;
    for (let k = 0; k < t.leafCount; k++) {
      const [from] = windowAt(leaves, t.leafStart + k);
      assert.ok(from >= foundings[ti], `${t.line.slug} leaf ${k}`);
      checked++;
    }
  });
  assert.ok(checked > 0);
});

test("a person's window runs from birth to death, or for LIFESPAN years", () => {
  const y = (born, died, living = false) => ({ born, died, estimated: false, living });
  assert.deepEqual(personWindow(y(1800, 1850), null), [1800, 1850]);
  assert.deepEqual(personWindow(y(1800, null), null), [1800, 1800 + LIFESPAN]);
  assert.deepEqual(personWindow(y(1800, 1850), 1820), [1820, 1850]);
  assert.deepEqual(personWindow(y(null, null, true), null), [TIMELINE_OFF, TIMELINE_OFF]);
  const undated = personWindow(y(null, null), null);
  assert.ok(shownAt(undated, -5000) && shownAt(undated, 5000));
  assert.deepEqual([1799, 1800, 1849, 1850].map((yr) => shownAt([1800, 1850], yr)), [false, true, true, false]);
});

test("?year= opens on a year inside the span, and nothing else", () => {
  const span = [1700, 2026];
  assert.equal(yearFromSearch("?year=1750", span), 1750);
  assert.equal(yearFromSearch("?tree=x&year= 1800 ", span), 1800);
  assert.equal(yearFromSearch("?year=1600", span), null);
  assert.equal(yearFromSearch("?year=2026", span), null);
  assert.equal(yearFromSearch("?year=17x0", span), null);
  assert.equal(yearFromSearch("", span), null);
  assert.equal(yearFromSearch("?year=1750", null), null);
});
