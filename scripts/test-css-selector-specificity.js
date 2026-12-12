const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  calculateSpecificity,
  compareSpecificity
} = require("../assets/js/css-selector-specificity.js");

test("W3C Selectors Level 4 specificity for :where(), :is(), :not(), attributes, classes, IDs, and pseudo-elements", () => {
  assert.deepEqual(calculateSpecificity("*"), [0, 0, 0]);
  assert.deepEqual(calculateSpecificity("div > p"), [0, 0, 2]);
  assert.deepEqual(calculateSpecificity(".btn[disabled]:hover"), [0, 3, 0]);
  assert.deepEqual(calculateSpecificity("#main .card::before"), [1, 1, 1]);
  assert.deepEqual(calculateSpecificity(":where(#main, .card, div)"), [0, 0, 0]);
  assert.deepEqual(calculateSpecificity(":is(div, #hero, .btn)"), [1, 0, 0]);
  assert.deepEqual(calculateSpecificity("a:not(.active)"), [0, 1, 1]);

  assert.equal(compareSpecificity("#id", ".cls.cls2"), 1);
  assert.equal(compareSpecificity(":where(#id)", "div"), -1);
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/css-selector-specificity.js"),
    path.join(__dirname, "../assets/css/css-selector-specificity.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
