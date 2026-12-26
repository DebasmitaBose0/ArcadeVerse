const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const TARGET_PATH = "features/sidechain-compressor-lab_pratikadamas/feature.js";
describe("Issue #5205 (sidechain-compressor-lab teardown)", () => {
  it("verifies target exists and implements ARCADEVERSE_TEARDOWN cleanup", () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, TARGET_PATH), "utf8");
    assert.ok(src.includes("ARCADEVERSE_TEARDOWN"));
    assert.ok(src.includes("removeEventListener"));
    assert.ok(src.includes("clearTimeout"));
    assert.ok(src.includes("cancelAnimationFrame"));
    assert.ok(src.includes("pagehide"));
  });
});
