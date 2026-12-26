const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const CSS = "features/a11y-reading-measure_pratikadamas/feature.css";
describe("Issue #5312", () => {
  it("adds [data-theme=light] WCAG AA contrast overrides", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "..", "..", CSS), "utf8");
    assert.ok(src.includes('[data-theme="light"]'));
    assert.ok(src.includes("#0f172a"));
  });
});
