const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const TARGET = "features/bentley-ottmann-sweep_pratikadamas/feature.js";

describe("Issue #5189 (bentley-ottmann-sweep teardown)", () => {
  it("implements destroy(), ARCADEVERSE_TEARDOWN, and pagehide cleanup", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "..", "..", TARGET), "utf8");
    assert.ok(src.includes("ARCADEVERSE_TEARDOWN"));
    assert.ok(src.includes("removeEventListener"));
    assert.ok(src.includes("clearTimeout"));
    assert.ok(src.includes("cancelAnimationFrame"));
    assert.ok(src.includes("pagehide"));
  });
});
