const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const TARGET = "games/escapement-watch_babin123456/game.js";
describe("Issue #5231", () => {
  it("implements ARCADEVERSE_TEARDOWN cleanup", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "..", "..", TARGET), "utf8");
    assert.ok(src.includes("ARCADEVERSE_TEARDOWN"));
    assert.ok(src.includes("pagehide"));
    assert.ok(src.includes("removeEventListener"));
  });
});
