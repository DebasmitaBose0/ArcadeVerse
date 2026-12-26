const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const CSS = "games/binnacle-spheres_Babin123456/style.css";
const JS = "games/binnacle-spheres_Babin123456/game.js";
describe("Issue #5254", () => {
  it("supports prefers-reduced-motion in CSS and JS", () => {
    const root = path.resolve(__dirname, "..", "..");
    assert.ok(fs.readFileSync(path.join(root, CSS), "utf8").includes("prefers-reduced-motion: reduce"));
    assert.ok(fs.readFileSync(path.join(root, JS), "utf8").includes("ARCADEVERSE_TEARDOWN"));
  });
});
