const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { boyerMooreSearch } = require("../assets/js/boyer-moore-horspool.js");

function allIndexOf(text, pat) {
  const out = [];
  let pos = text.indexOf(pat);
  while (pos !== -1) {
    out.push(pos);
    pos = text.indexOf(pat, pos + 1);
  }
  return out;
}

test("Boyer-Moore matches String.prototype.indexOf across overlapping edge patterns", () => {
  const cases = [
    ["AAAAA", "AA"],
    ["ABABABABA", "ABA"],
    ["GCATCGCAGAGAGTATACAGTACG", "GCAGAGAG"],
    ["ABAAABCDABABCABCABCDAB", "ABC"],
    ["HELLO", "WORLD"]
  ];

  for (const [text, pat] of cases) {
    const expected = allIndexOf(text, pat);
    const got = boyerMooreSearch(text, pat).matches;
    assert.deepEqual(got, expected, `Mismatch for "${pat}" in "${text}"`);
  }
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/boyer-moore-horspool.js"),
    path.join(__dirname, "../assets/css/boyer-moore-horspool.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
