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
  forestTimeline, activeYear, treeShown, linkShown, standing, personShown, yearNote,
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

test("the forest carries its timeline, and at the slider's end the orchard is as today", () => {
  const tl = forest.timeline;
  assert.ok(tl, "Kennedy has years");
  assert.equal(tl.span[0], first);
  assert.equal(tl.span[1], new Date().getFullYear());
  assert.equal(tl.leaf.length, forest.leaves.count * 2);
  assert.equal(tl.spray.length, forest.corpusTree.foliage.count * 2);
  assert.equal(activeYear(tl, null), null);
  assert.equal(activeYear(tl, tl.span[1]), null);
  assert.equal(activeYear(tl, tl.span[1] + 5), null);
  assert.equal(activeYear(tl, tl.span[0]), tl.span[0]);
  assert.equal(activeYear(null, 1900), null);
  for (let i = 0; i < forest.trees.length; i++) {
    assert.ok(treeShown(tl, i, null) && treeShown(tl, i, tl.span[1]), `tree ${i}`);
    assert.equal(standing(forest, forest.trees[i], tl.span[1]), true);
  }
  for (let i = 0; i < forest.links.length; i++) assert.ok(linkShown(tl, i, tl.span[1]), `link ${i}`);
});

test("a tree stands from its founding, and a marriage arc not before both its trees", () => {
  const tl = forest.timeline;
  let hidden = 0;
  forest.trees.forEach((t, i) => {
    if (tl.tree[i] <= tl.span[0]) return;
    hidden++;
    assert.equal(treeShown(tl, i, tl.tree[i] - 1), false, t.line.slug);
    assert.equal(standing(forest, t, tl.tree[i] - 1), false, t.line.slug);
    assert.equal(treeShown(tl, i, tl.tree[i]), true, t.line.slug);
  });
  assert.ok(hidden > 0, "some Kennedy line is founded after the slider's first year");
  forest.links.forEach((l, i) => {
    assert.ok(tl.link[i] >= tl.tree[l.a] && tl.link[i] >= tl.tree[l.b], `link ${i}`);
    if (tl.link[i] > tl.span[0]) assert.equal(linkShown(tl, i, tl.link[i] - 1), false, `link ${i}`);
  });
});

test("a family with no years has no timeline", () => {
  const people = [{ id: "a", name: "a", surname: null, sex: null, born: null, died: null, birth_place: null, line: "unknown", living: false }];
  const catalog = { meta: {}, lines: [], people, families: [], links: [], places: [] };
  const idx = indexCatalog(catalog);
  assert.equal(forestTimeline(forest, idx, yearsFor(idx), 2026), null);
});

test("no living person's name plate shows before the slider's end, and estimates are flagged", () => {
  const tl = forest.timeline;
  const living = family.people.filter((p) => p.living);
  for (const p of living) {
    for (let year = first; year < end; year++) assert.equal(personShown(tl, p.id, -1, year), false, `${p.id} at ${year}`);
    assert.equal(personShown(tl, p.id, -1, end), true, p.id);
    assert.equal(personShown(tl, p.id, -1, null), true, p.id);
  }
  forest.trees.forEach((t) => {
    for (let k = 0; k < t.leafCount; k++) {
      const id = t.people[Math.floor(k / LEAVES_PER_PERSON)];
      assert.equal(tl.leafEstimated[t.leafStart + k], years.get(id)?.estimated ? 1 : 0, `${t.line.slug} leaf ${k}`);
    }
  });
  assert.ok(tl.leafEstimated.some((e) => e === 1), "Kennedy has estimated people");
});

test("the reader states only recorded years, and nothing for the living", () => {
  const y = (born, died, estimated = false, living = false) => ({ born, died, estimated, living });
  assert.equal(yearNote(y(1800, 1850), null), null);
  assert.equal(yearNote(y(1800, 1850), 1790), "1790: not yet born");
  assert.equal(yearNote(y(1800, 1850, true), 1790), "1790: probably not yet born");
  assert.equal(yearNote(y(1800, 1850), 1820), null);
  assert.equal(yearNote(y(1800, 1850), 1860), "1860: died 1850");
  // No recorded death: the leaves go after LIFESPAN years, but the page states no death.
  assert.equal(yearNote(y(1800, null), 1900), null);
  assert.equal(yearNote(y(null, null, false, true), 1700), null);
  assert.equal(yearNote(undefined, 1700), null);
});

// Phase 2: wood grows in. Each bark vertex belongs to the person whose kinship
// edge it sweeps, and a person's wood stands from the latest year on the path
// down to the trunk, so no limb or leaf floats.
test("every line-tree bark vertex knows its person", () => {
  forest.trees.forEach((t) => {
    const person = forest.chunks[t.chunk].bark.person;
    assert.equal(person.length, forest.chunks[t.chunk].bark.count);
    let owned = 0;
    for (let v = t.woodStart; v < t.woodStart + t.woodCount; v++) {
      assert.ok(person[v] >= -1 && person[v] < t.people.length, `${t.line.slug} vertex ${v}`);
      if (person[v] >= 0) owned++;
    }
    assert.ok(owned > 0, t.line.slug);
    assert.equal(t.parentPerson.length, t.people.length);
    t.parentPerson.forEach((p, q) => assert.ok(p >= -1 && p < t.people.length && p !== q, `${t.line.slug} person ${q}`));
  });
});

test("wood never stands before the wood it grows from, and no leaf before its wood", () => {
  const tl = forest.timeline;
  assert.equal(tl.wood.length, forest.chunks.length);
  forest.trees.forEach((t, ti) => {
    const wood = tl.personWood[ti];
    assert.equal(wood.length, t.people.length);
    t.parentPerson.forEach((p, q) => { if (p >= 0) assert.ok(wood[q] >= wood[p], `${t.line.slug} person ${q}`); });
    for (let k = 0; k < t.leafCount; k++) {
      const q = Math.floor(k / LEAVES_PER_PERSON);
      assert.ok(tl.leaf[(t.leafStart + k) * 2] >= wood[q], `${t.line.slug} leaf ${k}`);
    }
    const bark = tl.wood[t.chunk];
    for (let v = t.woodStart; v < t.woodStart + t.woodCount; v++) {
      assert.ok(bark[v] >= tl.span[0] && bark[v] <= tl.span[1], `${t.line.slug} vertex ${v}`);
    }
  });
});

test("a living person's wood waits for the slider's end", () => {
  const tl = forest.timeline;
  const living = new Set(family.people.filter((p) => p.living).map((p) => p.id));
  let checked = 0;
  forest.trees.forEach((t, ti) => {
    const person = forest.chunks[t.chunk].bark.person;
    for (let v = t.woodStart; v < t.woodStart + t.woodCount; v++) {
      if (person[v] >= 0 && living.has(t.people[person[v]])) {
        assert.equal(tl.wood[t.chunk][v], tl.span[1], `${t.line.slug} vertex ${v}`);
        checked++;
      }
    }
  });
  assert.ok(checked > 0, "Kennedy has living people on its line trees");
});

test("a tree's wood grows in over the years", () => {
  const tl = forest.timeline;
  const grows = forest.trees.some((t) => {
    const bark = tl.wood[t.chunk];
    const ys = new Set();
    for (let v = t.woodStart; v < t.woodStart + t.woodCount; v++) if (bark[v] > tl.span[0] && bark[v] < tl.span[1]) ys.add(bark[v]);
    return ys.size >= 3;
  });
  assert.ok(grows, "some Kennedy tree's wood stands at three or more different years");
});
