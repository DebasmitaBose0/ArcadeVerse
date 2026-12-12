const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  parseDIMACS,
  solveCDCL,
  verifyAssignment
} = require("../assets/js/cdcl-sat-solver.js");

test("CDCL solves satisfiable 3-SAT and proves pigeonhole PHP(3,2) UNSAT", () => {
  const satDimacs = `
p cnf 4 5
1 2 0
-1 3 0
-2 4 0
-3 -4 0
1 4 0
`;
  const parsedSat = parseDIMACS(satDimacs);
  const resSat = solveCDCL(parsedSat.numVars, parsedSat.clauses);
  assert.equal(resSat.sat, true);
  assert.equal(verifyAssignment(parsedSat.clauses, resSat.assignment), true);

  // Pigeonhole PHP(3, 2): 3 pigeons, 2 holes -> 6 vars (p_i_h), UNSAT
  const phpDimacs = `
p cnf 6 9
1 2 0
3 4 0
5 6 0
-1 -3 0
-1 -5 0
-3 -5 0
-2 -4 0
-2 -6 0
-4 -6 0
`;
  const parsedPhp = parseDIMACS(phpDimacs);
  const resPhp = solveCDCL(parsedPhp.numVars, parsedPhp.clauses);
  assert.equal(resPhp.sat, false);
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/cdcl-sat-solver.js"),
    path.join(__dirname, "../assets/css/cdcl-sat-solver.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
