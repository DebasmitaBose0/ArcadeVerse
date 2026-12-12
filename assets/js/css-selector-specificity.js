(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeCssSelectorSpecificity = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function compareTuples(t1, t2) {
    if (t1[0] !== t2[0]) return t1[0] > t2[0] ? 1 : -1;
    if (t1[1] !== t2[1]) return t1[1] > t2[1] ? 1 : -1;
    if (t1[2] !== t2[2]) return t1[2] > t2[2] ? 1 : -1;
    return 0;
  }

  function splitTopLevelCommas(str) {
    var out = [];
    var cur = "";
    var depth = 0;
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (ch === "(" || ch === "[") depth++;
      else if (ch === ")" || ch === "]") depth--;
      if (ch === "," && depth === 0) {
        if (cur.trim()) out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function calculateSpecificity(selector) {
    var s = String(selector || "").trim();
    var a = 0;
    var b = 0;
    var c = 0;
    var i = 0;

    while (i < s.length) {
      var ch = s[i];
      if (ch === " " || ch === "\t" || ch === ">" || ch === "+" || ch === "~" || ch === "*") {
        i++;
        continue;
      }
      if (ch === "#") {
        a++;
        i++;
        while (i < s.length && /[a-zA-Z0-9_-]/.test(s[i])) i++;
      } else if (ch === ".") {
        b++;
        i++;
        while (i < s.length && /[a-zA-Z0-9_-]/.test(s[i])) i++;
      } else if (ch === "[") {
        b++;
        while (i < s.length && s[i] !== "]") i++;
        i++;
      } else if (ch === ":") {
        if (s[i + 1] === ":") {
          c++;
          i += 2;
          while (i < s.length && /[a-zA-Z0-9_-]/.test(s[i])) i++;
        } else {
          i++;
          var start = i;
          while (i < s.length && /[a-zA-Z0-9_-]/.test(s[i])) i++;
          var name = s.slice(start, i).toLowerCase();
          if (s[i] === "(") {
            var depth = 1;
            var argStart = i + 1;
            i++;
            while (i < s.length && depth > 0) {
              if (s[i] === "(") depth++;
              else if (s[i] === ")") depth--;
              i++;
            }
            var inner = s.slice(argStart, i - 1);
            if (name === "where") {
              // :where() has zero specificity
            } else if (name === "is" || name === "not" || name === "has") {
              var parts = splitTopLevelCommas(inner);
              var best = [0, 0, 0];
              for (var p = 0; p < parts.length; p++) {
                var sub = calculateSpecificity(parts[p]);
                if (compareTuples(sub, best) > 0) best = sub;
              }
              a += best[0];
              b += best[1];
              c += best[2];
            } else {
              b++;
            }
          } else if (name === "before" || name === "after" || name === "first-line" || name === "first-letter") {
            c++;
          } else {
            b++;
          }
        }
      } else if (/[a-zA-Z_]/.test(ch)) {
        c++;
        while (i < s.length && /[a-zA-Z0-9_-]/.test(s[i])) i++;
      } else {
        i++;
      }
    }
    return [a, b, c];
  }

  function compareSpecificity(sel1, sel2) {
    return compareTuples(calculateSpecificity(sel1), calculateSpecificity(sel2));
  }

  // --- Browser UI ---
  var state = { modalEl: null };

  function updateCompare() {
    if (typeof document === "undefined") return;
    var s1 = document.getElementById("css-s1").value;
    var s2 = document.getElementById("css-s2").value;
    var t1 = calculateSpecificity(s1);
    var t2 = calculateSpecificity(s2);
    var cmp = compareTuples(t1, t2);

    document.getElementById("css-b1").textContent = "(" + t1.join(", ") + ")";
    document.getElementById("css-b2").textContent = "(" + t2.join(", ") + ")";
    document.getElementById("css-win").textContent =
      cmp > 0 ? "Winner: Selector A" : cmp < 0 ? "Winner: Selector B" : "Tie (Source Order Wins)";
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    var modal = document.createElement("div");
    modal.className = "css-modal";
    modal.innerHTML =
      '<div class="css-panel">' +
      '  <div class="css-header">' +
      '    <h2 class="css-title">CSS Selector Specificity (A, B, C) Lab</h2>' +
      '    <button class="css-close-btn" id="css-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="css-body">' +
      '    <div class="css-row">' +
      '      <input class="css-input" id="css-s1" value="#nav .item:is(a, button)::before">' +
      '      <span class="css-badge" id="css-b1">(1, 2, 1)</span>' +
      "    </div>" +
      '    <div class="css-row">' +
      '      <input class="css-input" id="css-s2" value=":where(#nav .item) a[href]::before">' +
      '      <span class="css-badge" id="css-b2">(0, 1, 2)</span>' +
      "    </div>" +
      '    <div class="css-win" id="css-win">Winner: Selector A</div>' +
      "  </div>" +
      '  <div class="css-stats"><span>W3C Selectors Level 4</span><span>:where() = (0,0,0)</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;

    document.getElementById("css-s1").addEventListener("input", updateCompare);
    document.getElementById("css-s2").addEventListener("input", updateCompare);
    document.getElementById("css-close-btn").addEventListener("click", closeModal);
    updateCompare();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    calculateSpecificity: calculateSpecificity,
    compareSpecificity: compareSpecificity,
    openModal: openModal,
    closeModal: closeModal
  };
});
