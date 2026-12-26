const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
describe("Issue #5265", () => {
  it("adds prefers-reduced-motion guard", () => {
    assert.ok(fs.readFileSync(path.resolve(__dirname, "..", "..", "games/coral-lagoon_Babin123456/style.css"), "utf8").includes("prefers-reduced-motion: reduce"));
  });
});
