const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  fromString,
  toString,
  indexAt,
  insertText,
  deleteText
} = require("../assets/js/rope-balanced-string.js");

test("rope matches plain JS string slicing across 250 random edits", () => {
  let str = "ARCADEVERSE-ROPE-BUFFER";
  let rope = fromString(str, 4);
  let seed = 1337;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  for (let step = 0; step < 250; step++) {
    if (str.length < 5 || rand() < 0.55) {
      const idx = Math.floor(rand() * (str.length + 1));
      const ch = String.fromCharCode(65 + Math.floor(rand() * 26));
      str = str.slice(0, idx) + ch + str.slice(idx);
      rope = insertText(rope, idx, ch);
    } else {
      const start = Math.floor(rand() * str.length);
      const len = Math.min(3, str.length - start);
      str = str.slice(0, start) + str.slice(start + len);
      rope = deleteText(rope, start, len);
    }
    assert.equal(toString(rope), str, `Mismatch at edit ${step}`);
    if (str.length > 0) {
      const probe = Math.floor(rand() * str.length);
      assert.equal(indexAt(rope, probe), str[probe], `indexAt mismatch at ${probe}`);
    }
  }
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/rope-balanced-string.js"),
    path.join(__dirname, "../assets/css/rope-balanced-string.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
