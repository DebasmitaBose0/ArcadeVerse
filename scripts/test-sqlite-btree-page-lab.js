const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  SQLITE_MAGIC,
  readVarint64,
  encodeVarint64,
  serialTypeByteLength,
  generateSampleSqlitePage,
  parseSqlitePage
} = require("../assets/js/sqlite-btree-page-lab.js");

test("SQLite magic header, 64-bit varint parsing, and serial-type record lengths", () => {
  const buf = generateSampleSqlitePage();
  const parsed = parseSqlitePage(buf);
  assert.equal(parsed.magic, SQLITE_MAGIC);
  assert.equal(parsed.validMagic, true);
  assert.equal(parsed.cells.length, 2);
  assert.deepEqual(parsed.cells[0].values, [42, "OK"]);
  assert.deepEqual(parsed.cells[1].values, [99, "DB"]);

  for (const v of [0n, 127n, 128n, 16384n, (1n << 50n) + 77n]) {
    const enc = encodeVarint64(v);
    const dec = readVarint64(enc, 0);
    assert.equal(dec.value, v);
    assert.equal(dec.length, enc.length);
  }

  assert.equal(serialTypeByteLength(0), 0);
  assert.equal(serialTypeByteLength(1), 1);
  assert.equal(serialTypeByteLength(7), 8);
  assert.equal(serialTypeByteLength(17), 2);
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/sqlite-btree-page-lab.js"),
    path.join(__dirname, "../assets/css/sqlite-btree-page-lab.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
