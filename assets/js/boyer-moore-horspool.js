(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeBoyerMooreHorspool = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function buildBadCharTable(pattern) {
    var map = Object.create(null);
    for (var i = 0; i < pattern.length; i++) {
      map[pattern[i]] = i;
    }
    return map;
  }

  function buildGoodSuffixTable(pattern) {
    var m = pattern.length;
    var shift = new Int32Array(m + 1);
    var bpos = new Int32Array(m + 1);
    var i = m;
    var j = m + 1;
    bpos[i] = j;

    while (i > 0) {
      while (j <= m && pattern[i - 1] !== pattern[j - 1]) {
        if (shift[j] === 0) shift[j] = j - i;
        j = bpos[j];
      }
      i--;
      j--;
      bpos[i] = j;
    }

    j = bpos[0];
    for (i = 0; i <= m; i++) {
      if (shift[i] === 0) shift[i] = j;
      if (i === j) j = bpos[j];
    }
    return shift;
  }

  function boyerMooreSearch(text, pattern) {
    var n = text.length;
    var m = pattern.length;
    if (m === 0) return { matches: [], comparisons: 0 };
    if (m > n) return { matches: [], comparisons: 0 };

    var badChar = buildBadCharTable(pattern);
    var goodSuffix = buildGoodSuffixTable(pattern);
    var matches = [];
    var comparisons = 0;
    var s = 0;

    while (s <= n - m) {
      var j = m - 1;
      while (j >= 0) {
        comparisons++;
        if (pattern[j] !== text[s + j]) break;
        j--;
      }
      if (j < 0) {
        matches.push(s);
        s += goodSuffix[0];
      } else {
        var bcIdx = badChar[text[s + j]];
        var bcShift = j - (typeof bcIdx === "number" ? bcIdx : -1);
        var gsShift = goodSuffix[j + 1];
        s += Math.max(1, Math.max(bcShift, gsShift));
      }
    }
    return { matches: matches, comparisons: comparisons };
  }

  function naiveSearchCount(text, pattern) {
    var n = text.length;
    var m = pattern.length;
    var comps = 0;
    for (var i = 0; i <= n - m; i++) {
      for (var j = 0; j < m; j++) {
        comps++;
        if (text[i + j] !== pattern[j]) break;
      }
    }
    return comps;
  }

  // --- Browser UI ---
  var state = { modalEl: null };

  function runRace() {
    if (typeof document === "undefined") return;
    var text = document.getElementById("bmh-text").value;
    var pat = document.getElementById("bmh-pat").value;
    var bm = boyerMooreSearch(text, pat);
    var naive = naiveSearchCount(text, pat);

    var canvas = document.getElementById("bmh-canvas");
    if (canvas) {
      var ctx = canvas.getContext("2d");
      var w = canvas.width;
      var h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      var maxC = Math.max(1, naive, bm.comparisons);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(110, 30, ((w - 140) * naive) / maxC, 26);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(110, 76, ((w - 140) * bm.comparisons) / maxC, 26);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "12px sans-serif";
      ctx.fillText("Naive (" + naive + ")", 12, 48);
      ctx.fillText("Boyer-Moore (" + bm.comparisons + ")", 12, 94);
    }

    document.getElementById("bmh-out").textContent =
      "Matches (" + bm.matches.length + "): [" + bm.matches.join(", ") + "]";
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    var modal = document.createElement("div");
    modal.className = "bmh-modal";
    modal.innerHTML =
      '<div class="bmh-panel">' +
      '  <div class="bmh-header">' +
      '    <h2 class="bmh-title">Boyer-Moore Bad-Char &amp; Good-Suffix Lab</h2>' +
      '    <button class="bmh-close-btn" id="bmh-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="bmh-body">' +
      '    <input class="bmh-input" id="bmh-text" value="ABAAABCDABABCABCABCDAB">' +
      '    <input class="bmh-input" id="bmh-pat" value="ABC">' +
      '    <canvas id="bmh-canvas" width="460" height="120"></canvas>' +
      '    <div class="bmh-out" id="bmh-out"></div>' +
      "  </div>" +
      '  <div class="bmh-stats"><span>Right-to-Left Skip Jumps</span><span>Sublinear Average Time</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;

    document.getElementById("bmh-text").addEventListener("input", runRace);
    document.getElementById("bmh-pat").addEventListener("input", runRace);
    document.getElementById("bmh-close-btn").addEventListener("click", closeModal);
    runRace();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    buildBadCharTable: buildBadCharTable,
    buildGoodSuffixTable: buildGoodSuffixTable,
    boyerMooreSearch: boyerMooreSearch,
    naiveSearchCount: naiveSearchCount,
    openModal: openModal,
    closeModal: closeModal
  };
});
