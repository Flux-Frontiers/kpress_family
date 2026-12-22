// The year model behind the orchard's year slider. Kennedy is a committed
// fixture with living people. Washington and The Simpsons are bundled
// families under public/families/, which git ignores; their tests skip, and
// say why, on a clone that has not exported them (`make family`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { KENNEDY } from "./orchard.mjs";
const require = createRequire(import.meta.url);

const build = process.env.FOREST_TEST_BUILD;
const { indexCatalog } = require(`${build}/familyCatalog.js`);
const { yearsFor, yearSpan, presentAt, MARRY_AGE, PARENT_AGE, FIRST_CHILD, LIFESPAN } = require(`${build}/familyYears.js`);

function bundled(slug) {
  const url = new URL(`../public/families/${slug}/catalog.json`, import.meta.url);
  return existsSync(url) ? JSON.parse(readFileSync(url)) : null;
}

const person = (id, born = null, extra = {}) => ({
  id, name: id, surname: null, sex: null, born, died: null, birth_place: null, line: "x", living: false, ...extra,
});
const family = (id, spouses, children, married = null) => ({ id, spouses, children, married });
const catalogOf = (people, families) => ({ meta: {}, lines: [], people, families, links: [], places: [] });

test("no living person is given a year, and none shows before the slider's end", () => {
  const living = KENNEDY.people.filter((p) => p.living);
  assert.ok(living.length > 0, "the Kennedy fixture has living people");
  const years = yearsFor(indexCatalog(KENNEDY));
  const [first, end] = yearSpan(years, 2026);
  assert.equal(end, 2026);
  for (const p of living) {
    const y = years.get(p.id);
    assert.deepEqual(y, { born: null, died: null, estimated: false, living: true }, p.id);
    for (let year = first; year < end; year++) assert.equal(presentAt(y, year, end), false, `${p.id} at ${year}`);
    assert.equal(presentAt(y, end, end), true, p.id);
  }
});

for (const [slug, catalog] of [["kennedy", KENNEDY], ...["washington", "tudors", "lotr", "simpsons"].map((s) => [s, bundled(s)])]) {
  test(`${slug}: the model is deterministic`, (t) => {
    if (!catalog) return t.skip(`public/families/${slug} is not exported here`);
    const a = [...yearsFor(indexCatalog(catalog))];
    const b = [...yearsFor(indexCatalog(catalog))];
    assert.deepEqual(a, b);
    assert.equal(a.length, catalog.people.length);
  });
}

test("recorded years are kept and are not estimated", () => {
  const years = yearsFor(indexCatalog(KENNEDY));
  for (const p of KENNEDY.people.filter((x) => !x.living && x.born)) {
    const y = years.get(p.id);
    assert.equal(y.born, Number(p.born.slice(0, 4)), p.id);
    assert.equal(y.estimated, false, p.id);
  }
});

test("each rule estimates in order, and pass two uses pass one's estimates", () => {
  const people = [
    person("wed"), person("wedKid", "1900"), // rule 1 wins over rule 2
    person("parent"), person("kid", "1950"), // rule 2
    person("child"), // rule 3: parents married 1920
    person("sib"), person("sibDated", "1933"), // rule 4
    person("grand"), person("mid"), // pass two: mid from its marriage, grand from mid
    person("alone"),
    person("dead", "1800", { died: "1850" }),
    person("slip", "1608", { died: "0074" }), // a death before the birth is dropped
    person("deathOnly", null, { died: "1700" }), // last resort: death minus LIFESPAN
    person("sibOverDeath", null, { died: "1990" }), person("sibOverDeathDated", "1940"), // rule 4 wins
  ];
  const families = [
    family("F1", ["wed"], ["wedKid"], "1890"),
    family("F2", ["parent"], ["kid"]),
    family("F3", [], ["child"], "1920"),
    family("F4", [], ["sib", "sibDated"]),
    family("F5", ["grand"], ["mid"]),
    family("F6", ["mid"], [], "1960"),
    family("F7", [], ["sibOverDeath", "sibOverDeathDated"]),
  ];
  const years = yearsFor(indexCatalog(catalogOf(people, families)));
  const born = (id) => years.get(id).born;
  assert.equal(born("wed"), 1890 - MARRY_AGE);
  assert.equal(born("parent"), 1950 - PARENT_AGE);
  assert.equal(born("child"), 1920 + FIRST_CHILD);
  assert.equal(born("sib"), 1933);
  assert.equal(born("mid"), 1960 - MARRY_AGE);
  assert.equal(born("grand"), 1960 - MARRY_AGE - PARENT_AGE);
  assert.deepEqual(years.get("deathOnly"), { born: 1700 - LIFESPAN, died: 1700, estimated: true, living: false });
  assert.equal(born("sibOverDeath"), 1940);
  assert.deepEqual(years.get("alone"), { born: null, died: null, estimated: false, living: false });
  assert.deepEqual(years.get("wed"), { born: 1865, died: null, estimated: true, living: false });
  assert.deepEqual(years.get("dead"), { born: 1800, died: 1850, estimated: false, living: false });
  assert.deepEqual(years.get("slip"), { born: 1608, died: null, estimated: false, living: false });
});

test("a person shows from birth to death, or for LIFESPAN years", () => {
  const end = 2026;
  const dead = { born: 1800, died: 1850, estimated: false, living: false };
  assert.deepEqual([1799, 1800, 1849, 1850].map((y) => presentAt(dead, y, end)), [false, true, true, false]);
  const undated = { born: 1865, died: null, estimated: true, living: false };
  assert.deepEqual([1864, 1865, 1865 + LIFESPAN - 1, 1865 + LIFESPAN].map((y) => presentAt(undated, y, end)), [false, true, true, false]);
  assert.equal(presentAt({ born: null, died: null, estimated: false, living: false }, 1500, end), true);
  assert.equal(presentAt(dead, end, end), true);
});

test("a living child or sibling gives no year to anyone", () => {
  const people = [person("parent"), person("kid", null, { living: true }), person("sib")];
  const families = [family("F1", ["parent"], ["kid", "sib"])];
  const years = yearsFor(indexCatalog(catalogOf(people, families)));
  assert.equal(years.get("parent").born, null);
  assert.equal(years.get("sib").born, null);
});

test("Washington: at least 98% of people have a birth year", (t) => {
  const catalog = bundled("washington");
  if (!catalog) return t.skip("public/families/washington is not exported here");
  const years = yearsFor(indexCatalog(catalog));
  const dead = catalog.people.filter((p) => !p.living);
  const dated = dead.filter((p) => years.get(p.id).born !== null).length;
  assert.ok(dated / dead.length >= 0.98, `${dated} of ${dead.length}`);
});

test("The Simpsons: nobody has a year", (t) => {
  const catalog = bundled("simpsons");
  if (!catalog) return t.skip("public/families/simpsons is not exported here");
  const years = yearsFor(indexCatalog(catalog));
  for (const p of catalog.people) assert.equal(years.get(p.id).born, null, p.id);
  assert.equal(yearSpan(years, 2026), null);
  for (const year of [1000, 1900, 2025]) {
    for (const y of years.values()) assert.equal(presentAt(y, year, 2026), true);
  }
});
