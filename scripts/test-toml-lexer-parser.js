const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { parseTOMLv1 } = require("../assets/js/toml-lexer-parser.js");

test("nested dotted keys, [[array]] accumulation, and table redefinition rejection", () => {
  const valid = parseTOMLv1(`
a.b.c = 42
[[items]]
name = "one"
[[items]]
name = "two"
`);
  assert.equal(valid.ok, true);
  assert.equal(valid.data.a.b.c, 42);
  assert.deepEqual(valid.data.items, [{ name: "one" }, { name: "two" }]);

  const redef = parseTOMLv1(`
[server]
port = 80
[server]
host = "localhost"
`);
  assert.equal(redef.ok, false);
  assert.ok(redef.errors[0].message.includes("Table redefinition"));
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/toml-lexer-parser.js"),
    path.join(__dirname, "../assets/css/toml-lexer-parser.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
