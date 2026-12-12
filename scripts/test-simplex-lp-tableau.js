const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { solveSimplexLP } = require("../assets/js/simplex-lp-tableau.js");

test("optimal vertex satisfies primal constraints and detects unbounded/infeasible LPs", () => {
  // max 3x1 + 2x2 s.t. x1 + x2 <= 6, 2x1 + x2 <= 8, x2 <= 4 -> opt at (2, 4), Z = 14
  const opt = solveSimplexLP(
    [3, 2],
    [
      [1, 1],
      [2, 1],
      [0, 1]
    ],
    [6, 8, 4]
  );
  assert.equal(opt.status, "optimal");
  assert.ok(Math.abs(opt.x[0] - 2) < 1e-6);
  assert.ok(Math.abs(opt.x[1] - 4) < 1e-6);
  assert.ok(Math.abs(opt.objective - 14) < 1e-6);

  // Unbounded: max x1 + x2 s.t. -x1 + x2 <= 1
  const unb = solveSimplexLP([1, 1], [[-1, 1]], [1]);
  assert.equal(unb.status, "unbounded");

  // Infeasible: x1 <= 1 and x1 >= 3 (i.e. -x1 <= -3)
  const inf = solveSimplexLP([1], [[1], [-1]], [1, -3]);
  assert.equal(inf.status, "infeasible");
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/simplex-lp-tableau.js"),
    path.join(__dirname, "../assets/css/simplex-lp-tableau.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
