(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeCdclSatSolver = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function parseDIMACS(text) {
    var lines = String(text || "").split(/\r?\n/);
    var numVars = 0;
    var clauses = [];
    var cur = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line[0] === "c") continue;
      if (line[0] === "p") {
        var parts = line.split(/\s+/);
        numVars = parseInt(parts[2], 10) || 0;
        continue;
      }
      var toks = line.split(/\s+/);
      for (var t = 0; t < toks.length; t++) {
        var lit = parseInt(toks[t], 10);
        if (isNaN(lit)) continue;
        if (lit === 0) {
          if (cur.length > 0) {
            clauses.push(cur);
            cur = [];
          }
        } else {
          if (Math.abs(lit) > numVars) numVars = Math.abs(lit);
          cur.push(lit);
        }
      }
    }
    if (cur.length > 0) clauses.push(cur);
    return { numVars: numVars, clauses: clauses };
  }

  function litVal(assign, lit) {
    var v = assign[Math.abs(lit)];
    if (v === 0) return 0;
    return (lit > 0 ? v : -v);
  }

  function solveCDCL(numVars, inputClauses) {
    var clauses = inputClauses.map(function (c) {
      return c.slice();
    });
    var assign = new Int8Array(numVars + 1);
    var level = new Int32Array(numVars + 1);
    var reason = new Array(numVars + 1).fill(null);
    var trail = [];
    var learnedClauses = [];
    var curLevel = 0;
    var steps = 0;

    function assignLit(lit, ante) {
      var v = Math.abs(lit);
      assign[v] = lit > 0 ? 1 : -1;
      level[v] = curLevel;
      reason[v] = ante;
      trail.push(lit);
    }

    function backtrackTo(targetLevel) {
      while (trail.length > 0) {
        var lit = trail[trail.length - 1];
        var v = Math.abs(lit);
        if (level[v] <= targetLevel) break;
        trail.pop();
        assign[v] = 0;
        level[v] = 0;
        reason[v] = null;
      }
      curLevel = targetLevel;
    }

    function unitPropagate() {
      var changed = true;
      while (changed) {
        changed = false;
        for (var i = 0; i < clauses.length; i++) {
          var c = clauses[i];
          var sat = false;
          var unassignedLit = 0;
          var unassignedCount = 0;
          for (var j = 0; j < c.length; j++) {
            var val = litVal(assign, c[j]);
            if (val === 1) {
              sat = true;
              break;
            }
            if (val === 0) {
              unassignedLit = c[j];
              unassignedCount++;
            }
          }
          if (sat) continue;
          if (unassignedCount === 0) return c;
          if (unassignedCount === 1) {
            assignLit(unassignedLit, c);
            changed = true;
          }
        }
      }
      return null;
    }

    function analyzeConflict(conflictClause) {
      var seen = new Uint8Array(numVars + 1);
      var learned = [];
      var countAtCur = 0;
      var p = 0;
      var c = conflictClause;
      var trailIdx = trail.length - 1;

      do {
        for (var i = 0; i < c.length; i++) {
          var lit = c[i];
          var v = Math.abs(lit);
          if (v === Math.abs(p) || seen[v]) continue;
          seen[v] = 1;
          if (level[v] === curLevel) {
            countAtCur++;
          } else if (level[v] > 0) {
            learned.push(lit);
          }
        }
        while (trailIdx >= 0 && !seen[Math.abs(trail[trailIdx])]) {
          trailIdx--;
        }
        p = trail[trailIdx--];
        c = reason[Math.abs(p)];
        seen[Math.abs(p)] = 0;
        countAtCur--;
      } while (countAtCur > 0 && c);

      learned.unshift(-p);
      var backLevel = 0;
      for (var j = 1; j < learned.length; j++) {
        var lv = level[Math.abs(learned[j])];
        if (lv > backLevel) backLevel = lv;
      }
      return { learned: learned, backLevel: backLevel };
    }

    while (steps < 50000) {
      steps++;
      var conflict = unitPropagate();
      if (conflict) {
        if (curLevel === 0) {
          return { sat: false, assignment: null, learnedClauses: learnedClauses, steps: steps };
        }
        var res = analyzeConflict(conflict);
        clauses.push(res.learned);
        learnedClauses.push(res.learned);
        backtrackTo(res.backLevel);
        assignLit(res.learned[0], res.learned);
      } else {
        var nextVar = 0;
        for (var v = 1; v <= numVars; v++) {
          if (assign[v] === 0) {
            nextVar = v;
            break;
          }
        }
        if (nextVar === 0) {
          var out = {};
          for (var k = 1; k <= numVars; k++) out[k] = assign[k] === 1;
          return { sat: true, assignment: out, learnedClauses: learnedClauses, steps: steps };
        }
        curLevel++;
        assignLit(nextVar, null);
      }
    }
    return { sat: false, assignment: null, learnedClauses: learnedClauses, steps: steps };
  }

  function verifyAssignment(clauses, assignment) {
    if (!assignment) return false;
    for (var i = 0; i < clauses.length; i++) {
      var c = clauses[i];
      var ok = false;
      for (var j = 0; j < c.length; j++) {
        var lit = c[j];
        var val = assignment[Math.abs(lit)];
        if ((lit > 0 && val) || (lit < 0 && !val)) {
          ok = true;
          break;
        }
      }
      if (!ok) return false;
    }
    return true;
  }

  // --- Browser UI ---
  var state = { modalEl: null };

  var SAMPLE_DIMACS = [
    "c 3-SAT Example",
    "p cnf 4 5",
    "1 2 0",
    "-1 3 0",
    "-2 4 0",
    "-3 -4 0",
    "1 4 0"
  ].join("\n");

  function runSolve() {
    if (typeof document === "undefined") return;
    var parsed = parseDIMACS(document.getElementById("cdcl-editor").value);
    var res = solveCDCL(parsed.numVars, parsed.clauses);
    var out = document.getElementById("cdcl-out");
    if (res.sat) {
      out.textContent =
        "SAT (" +
        res.steps +
        " steps, " +
        res.learnedClauses.length +
        " learned)\nAssignment: " +
        JSON.stringify(res.assignment);
    } else {
      out.textContent =
        "UNSAT (" + res.steps + " steps, " + res.learnedClauses.length + " learned clauses)";
    }
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    var modal = document.createElement("div");
    modal.className = "cdcl-modal";
    modal.innerHTML =
      '<div class="cdcl-panel">' +
      '  <div class="cdcl-header">' +
      '    <h2 class="cdcl-title">CDCL SAT Solver &amp; 1-UIP Clause Learner</h2>' +
      '    <button class="cdcl-close-btn" id="cdcl-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="cdcl-body">' +
      '    <textarea class="cdcl-editor" id="cdcl-editor"></textarea>' +
      '    <button class="cdcl-btn" id="cdcl-solve-btn">Solve DIMACS CNF</button>' +
      '    <pre class="cdcl-out" id="cdcl-out"></pre>' +
      "  </div>" +
      '  <div class="cdcl-stats"><span>Unit Propagation + 1-UIP</span><span>Non-Chronological Backjumping</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;
    document.getElementById("cdcl-editor").value = SAMPLE_DIMACS;
    document.getElementById("cdcl-solve-btn").addEventListener("click", runSolve);
    document.getElementById("cdcl-close-btn").addEventListener("click", closeModal);
    runSolve();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    parseDIMACS: parseDIMACS,
    solveCDCL: solveCDCL,
    verifyAssignment: verifyAssignment,
    openModal: openModal,
    closeModal: closeModal
  };
});
