const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const CSS = "games/cyber-circuit-scramble_babin/style.css";
describe("Issue #5267", () => {
  it("adds :focus-visible & forced-colors outlines", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "..", "..", CSS), "utf8");
    assert.ok(src.includes(":focus-visible"));
    assert.ok(src.includes("forced-colors: active"));
  });
});
