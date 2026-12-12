(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeSimplexLpTableau = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var EPS = 1e-8;

  function pivot(tab, row, col) {
    var m = tab.length;
    var n = tab[0].length;
    var piv = tab[row][col];
    for (var j = 0; j < n; j++) tab[row][j] /= piv;
    for (var i = 0; i < m; i++) {
      if (i === row) continue;
      var factor = tab[i][col];
      if (Math.abs(factor) < EPS) continue;
      for (var j2 = 0; j2 < n; j2++) {
        tab[i][j2] -= factor * tab[row][j2];
      }
    }
  }

  function runSimplexPhase(tab, basis, numVars) {
    var m = tab.length - 1;
    var rhsCol = tab[0].length - 1;

    while (true) {
      var enter = -1;
      // Bland's rule: first column with positive objective coefficient
      for (var j = 0; j < numVars; j++) {
        if (tab[m][j] > EPS) {
          enter = j;
          break;
        }
      }
      if (enter === -1) return "optimal";

      var leave = -1;
      var minRatio = Infinity;
      for (var i = 0; i < m; i++) {
        if (tab[i][enter] > EPS) {
          var ratio = tab[i][rhsCol] / tab[i][enter];
          if (ratio < minRatio - EPS) {
            minRatio = ratio;
            leave = i;
          }
        }
      }
      if (leave === -1) return "unbounded";

      pivot(tab, leave, enter);
      basis[leave] = enter;
    }
  }

  /**
   * Solve max c^T x s.t. A x <= b, x >= 0 via Two-Phase Simplex.
   */
  function solveSimplexLP(c, A, b) {
    var n = c.length;
    var m = A.length;
    var hasNegB = b.some(function (val) {
      return val < -EPS;
    });

    if (!hasNegB) {
      var totalCols = n + m + 1;
      var tab = [];
      var basis = [];
      for (var i = 0; i < m; i++) {
        var row = new Array(totalCols).fill(0);
        for (var j = 0; j < n; j++) row[j] = A[i][j];
        row[n + i] = 1;
        row[totalCols - 1] = b[i];
        tab.push(row);
        basis.push(n + i);
      }
      var obj = new Array(totalCols).fill(0);
      for (var j2 = 0; j2 < n; j2++) obj[j2] = c[j2];
      tab.push(obj);

      var st = runSimplexPhase(tab, basis, n + m);
      if (st === "unbounded") return { status: "unbounded" };

      var x = new Array(n).fill(0);
      for (var r = 0; r < m; r++) {
        if (basis[r] < n) x[basis[r]] = tab[r][totalCols - 1];
      }
      return {
        status: "optimal",
        x: x,
        objective: -tab[m][totalCols - 1]
      };
    }

    // Two-Phase Simplex for negative b_i
    var artCount = 0;
    var artCols = [];
    for (var i2 = 0; i2 < m; i2++) {
      if (b[i2] < -EPS) artCols.push(n + m + artCount++);
      else artCols.push(-1);
    }

    var cols1 = n + m + artCount + 1;
    var tab1 = [];
    var basis1 = [];
    for (var i3 = 0; i3 < m; i3++) {
      var row1 = new Array(cols1).fill(0);
      if (b[i3] >= -EPS) {
        for (var j3 = 0; j3 < n; j3++) row1[j3] = A[i3][j3];
        row1[n + i3] = 1;
        row1[cols1 - 1] = b[i3];
        basis1.push(n + i3);
      } else {
        for (var j4 = 0; j4 < n; j4++) row1[j4] = -A[i3][j4];
        row1[n + i3] = -1;
        row1[artCols[i3]] = 1;
        row1[cols1 - 1] = -b[i3];
        basis1.push(artCols[i3]);
      }
      tab1.push(row1);
    }

    var obj1 = new Array(cols1).fill(0);
    for (var i4 = 0; i4 < m; i4++) {
      if (artCols[i4] !== -1) {
        for (var j5 = 0; j5 < cols1; j5++) {
          if (j5 !== artCols[i4]) obj1[j5] += tab1[i4][j5];
        }
      }
    }
    tab1.push(obj1);

    runSimplexPhase(tab1, basis1, n + m + artCount);
    if (tab1[m][cols1 - 1] > EPS) {
      return { status: "infeasible" };
    }

    // Phase II: drop artificial columns
    var cols2 = n + m + 1;
    var tab2 = [];
    for (var i5 = 0; i5 < m; i5++) {
      var row2 = new Array(cols2).fill(0);
      for (var j6 = 0; j6 < n + m; j6++) row2[j6] = tab1[i5][j6];
      row2[cols2 - 1] = tab1[i5][cols1 - 1];
      tab2.push(row2);
    }
    var obj2 = new Array(cols2).fill(0);
    for (var j7 = 0; j7 < n; j7++) obj2[j7] = c[j7];
    tab2.push(obj2);

    for (var r2 = 0; r2 < m; r2++) {
      var bVar = basis1[r2];
      if (bVar < n + m && Math.abs(tab2[m][bVar]) > EPS) {
        var f2 = tab2[m][bVar];
        for (var j8 = 0; j8 < cols2; j8++) tab2[m][j8] -= f2 * tab2[r2][j8];
      }
    }

    var st2 = runSimplexPhase(tab2, basis1, n + m);
    if (st2 === "unbounded") return { status: "unbounded" };

    var x2 = new Array(n).fill(0);
    for (var r3 = 0; r3 < m; r3++) {
      if (basis1[r3] < n) x2[basis1[r3]] = tab2[r3][cols2 - 1];
    }
    return {
      status: "optimal",
      x: x2,
      objective: -tab2[m][cols2 - 1]
    };
  }

  // --- Browser UI ---
  var state = {
    modalEl: null,
    c1: 3,
    c2: 2
  };

  function renderPolytope() {
    if (typeof document === "undefined") return;
    var canvas = document.getElementById("slt-canvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    var A = [
      [1, 1],
      [2, 1],
      [0, 1]
    ];
    var b = [6, 8, 4];
    var res = solveSimplexLP([state.c1, state.c2], A, b);

    var scale = 36;
    var ox = 30;
    var oy = h - 30;
    function toPx(x, y) {
      return [ox + x * scale, oy - y * scale];
    }

    // Feasible polygon: (0,0), (4,0), (2,4), (0,4)
    var poly = [[0, 0], [4, 0], [2, 4], [0, 4]];
    ctx.fillStyle = "rgba(56, 189, 248, 0.2)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    poly.forEach(function (pt, idx) {
      var p = toPx(pt[0], pt[1]);
      if (idx === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (res.status === "optimal") {
      var opt = toPx(res.x[0], res.x[1]);
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(opt[0], opt[1], 6, 0, Math.PI * 2);
      ctx.fill();
    }

    var statsEl = document.getElementById("slt-stats-text");
    if (statsEl && res.status === "optimal") {
      statsEl.textContent =
        "Optimal x=(" +
        res.x[0].toFixed(2) +
        ", " +
        res.x[1].toFixed(2) +
        ") | Z=" +
        res.objective.toFixed(2);
    }
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    var modal = document.createElement("div");
    modal.className = "slt-modal";
    modal.innerHTML =
      '<div class="slt-panel">' +
      '  <div class="slt-header">' +
      '    <h2 class="slt-title">Two-Phase Simplex LP &amp; Feasible Polytope</h2>' +
      '    <button class="slt-close-btn" id="slt-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="slt-body">' +
      '    <canvas id="slt-canvas" width="320" height="240"></canvas>' +
      '    <div class="slt-controls">' +
      '      <div class="slt-group">' +
      '        <div class="slt-row"><span>c1 (x1 weight)</span><span class="slt-val" id="slt-c1-val">3</span></div>' +
      '        <input class="slt-slider" id="slt-c1" type="range" min="0" max="6" step="0.5" value="3">' +
      '        <div class="slt-row"><span>c2 (x2 weight)</span><span class="slt-val" id="slt-c2-val">2</span></div>' +
      '        <input class="slt-slider" id="slt-c2" type="range" min="0" max="6" step="0.5" value="2">' +
      "      </div>" +
      "    </div>" +
      "  </div>" +
      '  <div class="slt-stats"><span id="slt-stats-text">Ready</span><span>Bland-Rule Pivot</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;

    document.getElementById("slt-c1").addEventListener("input", function (e) {
      state.c1 = parseFloat(e.target.value);
      document.getElementById("slt-c1-val").textContent = String(state.c1);
      renderPolytope();
    });
    document.getElementById("slt-c2").addEventListener("input", function (e) {
      state.c2 = parseFloat(e.target.value);
      document.getElementById("slt-c2-val").textContent = String(state.c2);
      renderPolytope();
    });
    document.getElementById("slt-close-btn").addEventListener("click", closeModal);
    renderPolytope();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    solveSimplexLP: solveSimplexLP,
    openModal: openModal,
    closeModal: closeModal
  };
});
