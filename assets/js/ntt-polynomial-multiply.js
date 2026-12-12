(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeNttPolynomialMultiply = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var MOD = 998244353;
  var PRIMITIVE_ROOT = 3;

  function modMul(a, b) {
    return Number((BigInt(a) * BigInt(b)) % BigInt(MOD));
  }

  function modPow(base, exp) {
    var res = 1n;
    var b = BigInt(base % MOD);
    var e = BigInt(exp);
    var m = BigInt(MOD);
    while (e > 0n) {
      if (e & 1n) res = (res * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return Number(res);
  }

  function ntt(arr, invert) {
    var a = arr.slice();
    var n = a.length;
    for (var i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        var tmp = a[i];
        a[i] = a[j];
        a[j] = tmp;
      }
    }

    for (var len = 2; len <= n; len <<= 1) {
      var wlen = modPow(PRIMITIVE_ROOT, (MOD - 1) / len);
      if (invert) wlen = modPow(wlen, MOD - 2);
      for (var i2 = 0; i2 < n; i2 += len) {
        var w = 1;
        var half = len >> 1;
        for (var j2 = 0; j2 < half; j2++) {
          var u = a[i2 + j2];
          var v = modMul(a[i2 + j2 + half], w);
          var sum = u + v;
          if (sum >= MOD) sum -= MOD;
          var diff = u - v;
          if (diff < 0) diff += MOD;
          a[i2 + j2] = sum;
          a[i2 + j2 + half] = diff;
          w = modMul(w, wlen);
        }
      }
    }

    if (invert) {
      var nInv = modPow(n, MOD - 2);
      for (var k = 0; k < n; k++) {
        a[k] = modMul(a[k], nInv);
      }
    }
    return a;
  }

  function multiplyPolynomials(a, b) {
    if (!a.length || !b.length) return [];
    var outLen = a.length + b.length - 1;
    var n = 1;
    while (n < outLen) n <<= 1;

    var fa = new Array(n).fill(0);
    var fb = new Array(n).fill(0);
    for (var i = 0; i < a.length; i++) fa[i] = ((a[i] % MOD) + MOD) % MOD;
    for (var j = 0; j < b.length; j++) fb[j] = ((b[j] % MOD) + MOD) % MOD;

    var ta = ntt(fa, false);
    var tb = ntt(fb, false);
    var tc = new Array(n);
    for (var k = 0; k < n; k++) {
      tc[k] = modMul(ta[k], tb[k]);
    }
    return ntt(tc, true).slice(0, outLen);
  }

  // --- Browser UI ---
  var state = {
    modalEl: null
  };

  function drawButterfly(n) {
    if (typeof document === "undefined") return;
    var canvas = document.getElementById("ntt-canvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    var stages = Math.round(Math.log2(n));
    var colW = (w - 60) / Math.max(1, stages);
    var rowH = (h - 40) / Math.max(1, n - 1);

    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1.5;
    for (var s = 0; s < stages; s++) {
      var half = 1 << s;
      var step = half << 1;
      var x0 = 30 + s * colW;
      var x1 = 30 + (s + 1) * colW;
      for (var i = 0; i < n; i += step) {
        for (var j = 0; j < half; j++) {
          var yA = 20 + (i + j) * rowH;
          var yB = 20 + (i + j + half) * rowH;
          ctx.beginPath();
          ctx.moveTo(x0, yA);
          ctx.lineTo(x1, yB);
          ctx.moveTo(x0, yB);
          ctx.lineTo(x1, yA);
          ctx.stroke();
        }
      }
    }
  }

  function runMultiply() {
    if (typeof document === "undefined") return;
    var aStr = document.getElementById("ntt-a").value;
    var bStr = document.getElementById("ntt-b").value;
    var a = aStr.split(",").map(function (s) { return parseInt(s.trim(), 10) || 0; });
    var b = bStr.split(",").map(function (s) { return parseInt(s.trim(), 10) || 0; });
    var prod = multiplyPolynomials(a, b);
    var n = 1;
    while (n < prod.length) n <<= 1;
    drawButterfly(Math.min(16, Math.max(4, n)));
    document.getElementById("ntt-out").textContent = "[" + prod.join(", ") + "]";
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    var modal = document.createElement("div");
    modal.className = "ntt-modal";
    modal.innerHTML =
      '<div class="ntt-panel">' +
      '  <div class="ntt-header">' +
      '    <h2 class="ntt-title">Cooley-Tukey NTT Polynomial Multiplier (mod 998244353)</h2>' +
      '    <button class="ntt-close-btn" id="ntt-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="ntt-body">' +
      '    <canvas id="ntt-canvas" width="480" height="200"></canvas>' +
      '    <div class="ntt-controls">' +
      '      <input class="ntt-input" id="ntt-a" value="1, 2, 3, 4">' +
      '      <input class="ntt-input" id="ntt-b" value="5, 6, 7, 8">' +
      '      <button class="ntt-btn" id="ntt-run-btn">Multiply via NTT</button>' +
      '      <div class="ntt-out" id="ntt-out"></div>' +
      "    </div>" +
      "  </div>" +
      '  <div class="ntt-stats"><span>p = 998244353, g = 3</span><span>O(n log n) Exact Convolution</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;

    document.getElementById("ntt-run-btn").addEventListener("click", runMultiply);
    document.getElementById("ntt-close-btn").addEventListener("click", closeModal);
    runMultiply();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    MOD: MOD,
    PRIMITIVE_ROOT: PRIMITIVE_ROOT,
    ntt: ntt,
    multiplyPolynomials: multiplyPolynomials,
    openModal: openModal,
    closeModal: closeModal
  };
});
