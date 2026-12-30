import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { recordText } = require(`${process.env.FOREST_TEST_BUILD}/familyCatalog.js`);

const whole = { file: "f.ged", start: 9, end: 11, lines: ["0 @I1@ INDI", "1 SEX M", "1 OCCU Smith"] };

test("a whole record is numbered from its first line", () => {
  assert.equal(recordText(whole), "    9  0 @I1@ INDI\n   10  1 SEX M\n   11  1 OCCU Smith");
});

test("lines after one left out keep their own numbers", () => {
  const clipped = { ...whole, end: 12, numbers: [9, 10, 12] };
  assert.equal(recordText(clipped), "    9  0 @I1@ INDI\n   10  1 SEX M\n   12  1 OCCU Smith");
});

test("an older export with a line left out shows no numbers", () => {
  assert.equal(recordText({ ...whole, end: 12 }), "0 @I1@ INDI\n1 SEX M\n1 OCCU Smith");
});
