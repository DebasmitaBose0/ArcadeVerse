(function () {
  "use strict";
  const BELLS = [
    { name: "E4", freq: 329.63 },
    { name: "D4", freq: 293.66 },
    { name: "C4", freq: 261.63 },
    { name: "G3", freq: 196.00 }
  ];
  const CHIMES = [
    { name: "Westminster Quarter", pattern: [0, 2, 1, 3, 3, 1, 0, 2] },
    { name: "Whittington Chime", pattern: [0, 1, 2, 3, 1, 0, 2, 3] },
    { name: "St. Michaels Bell", pattern: [2, 1, 0, 3, 0, 1, 2, 3] },
    { name: "Abbey Peal", pattern: [0, 0, 1, 2, 3, 2, 1, 0] }
  ];

  const gridEl = document.getElementById("grid");
  const hudStage = document.getElementById("hudStage");
  const hudScore = document.getElementById("hudScore");
  const melodyName = document.getElementById("melodyName");
  const statusBar = document.getElementById("statusBar");
  const btnPlay = document.getElementById("btnPlay");
  const btnHint = document.getElementById("btnHint");
  const btnClear = document.getElementById("btnClear");
  const btnNext = document.getElementById("btnNext");
  const btnHelp = document.getElementById("btnHelp");
  const btnCloseHelp = document.getElementById("btnCloseHelp");
  const helpModal = document.getElementById("helpModal");

  let stage = 0;
  let score = 0;
  let userPins = Array(8).fill(-1);
  let audioCtx = null;

  function playBell(freq, delay) {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume();
    const t = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.72);
  }

  function render() {
    gridEl.innerHTML = "";
    const target = CHIMES[stage].pattern;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 8; c++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cell";
        if (target[c] === r) btn.classList.add("target");
        if (userPins[c] === r) btn.classList.add("active");
        btn.textContent = BELLS[r].name;
        btn.addEventListener("click", (function (col, row) {
          return function () {
            userPins[col] = userPins[col] === row ? -1 : row;
            playBell(BELLS[row].freq, 0);
            render();
          };
        })(c, r));
        gridEl.appendChild(btn);
      }
    }
    hudStage.textContent = (stage + 1) + " / " + CHIMES.length;
    hudScore.textContent = String(score);
    melodyName.textContent = CHIMES[stage].name;
  }

  btnPlay.addEventListener("click", function () {
    const target = CHIMES[stage].pattern;
    userPins.forEach(function (r, c) { if (r >= 0) playBell(BELLS[r].freq, c * 0.28); });
    const match = JSON.stringify(userPins) === JSON.stringify(target);
    if (match) {
      score += 150;
      btnNext.disabled = stage >= CHIMES.length - 1;
      statusBar.textContent = "Perfect chime! " + CHIMES[stage].name + " pinned accurately.";
    } else {
      statusBar.textContent = "Melody mismatch. Match every dashed green target cell.";
    }
    hudScore.textContent = String(score);
  });
  btnHint.addEventListener("click", function () {
    CHIMES[stage].pattern.forEach(function (r, c) { playBell(BELLS[r].freq, c * 0.28); });
  });
  btnClear.addEventListener("click", function () { userPins = Array(8).fill(-1); render(); });
  btnNext.addEventListener("click", function () {
    if (stage < CHIMES.length - 1) { stage++; userPins = Array(8).fill(-1); btnNext.disabled = true; render(); }
  });
  btnHelp.addEventListener("click", function () { helpModal.classList.remove("hidden"); });
  btnCloseHelp.addEventListener("click", function () { helpModal.classList.add("hidden"); });
  window.addEventListener("keydown", function (e) { if (e.key === "Escape") helpModal.classList.add("hidden"); });
  window.addEventListener("message", function (e) {
    if (e.data && e.data.type === "ARCADEVERSE_TEARDOWN" && audioCtx) {
      try { audioCtx.close(); } catch (err) {} audioCtx = null;
    }
  });
  render();
})();


/* Dynamic prefers-reduced-motion Observer & Shake/Flash Governor (#5260: clock-chiming) */
(function initMotionSafety_5260_clock_chiming() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const STORAGE_KEY = "av_reduced_motion_5260";
  const mq = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  let override = null;
  let lastFlashAt = 0;
  let btn = null;
  let destroyed = false;

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "true") override = true;
    else if (saved === "false") override = false;
  } catch (_) {}

  function isReduced() { return override !== null ? override : Boolean(mq && mq.matches); }
  function apply() {
    const r = isReduced();
    document.documentElement.classList.toggle("av-reduced-motion", r);
    if (btn) {
      btn.setAttribute("aria-pressed", r ? "true" : "false");
      btn.textContent = r ? "Motion: Reduced" : "Motion: Full";
    }
  }
  function capShake(amp, dur) {
    if (isReduced()) return { amplitude: 0, durationMs: 0 };
    return { amplitude: Math.min(Math.max(0, Number(amp || 0)), 12), durationMs: Math.min(Math.max(0, Number(dur || 0)), 450) };
  }
  function allowFlash() {
    if (isReduced()) return false;
    const now = Date.now();
    if (now - lastFlashAt < 334) return false;
    lastFlashAt = now;
    return true;
  }
  function toggle() {
    override = !isReduced();
    try { window.localStorage.setItem(STORAGE_KEY, override ? "true" : "false"); } catch (_) {}
    apply();
  }
  function onMessage(e) { if (e && e.data && e.data.type === "ARCADEVERSE_TEARDOWN") teardown(); }
  function teardown() {
    destroyed = true;
    if (mq && typeof mq.removeEventListener === "function") mq.removeEventListener("change", apply);
    window.removeEventListener("message", onMessage);
    if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
  }
  function init() {
    if (destroyed) return;
    if (!document.getElementById("av-motion-btn-5260")) {
      btn = document.createElement("button");
      btn.id = "av-motion-btn-5260";
      btn.type = "button";
      btn.className = "av-motion-toggle-btn";
      btn.setAttribute("aria-label", "Toggle reduced motion for clock-chiming");
      btn.addEventListener("click", toggle);
      document.body.appendChild(btn);
      apply();
    }
    if (mq && typeof mq.addEventListener === "function") mq.addEventListener("change", apply);
    window.addEventListener("message", onMessage);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  window.__avMotionGovernor_5260 = { isReduced, capShake, allowFlash, toggle, teardown };
})();
