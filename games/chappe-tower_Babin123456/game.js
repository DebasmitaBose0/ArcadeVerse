(() => {
  const regIn = document.getElementById('ct-reg');
  const leftIn = document.getElementById('ct-left');
  const rightIn = document.getElementById('ct-right');
  const modal = document.getElementById('ct-modal');

  const dispatches = [
    [45, 90, 0], [90, 45, 135], [0, 135, 45], [135, 0, 90], [45, 45, 90],
    [90, 135, 0], [0, 45, 135], [135, 90, 45], [45, 135, 90], [90, 0, 45]
  ];
  let idx = 0;
  let score = 0;

  function render() {
    const t = dispatches[idx];
    document.getElementById('ct-level').textContent = `${idx + 1} / 10`;
    document.getElementById('ct-target').textContent = `${t[0]} / ${t[1]} / ${t[2]}`;
    document.getElementById('ct-cur').textContent = `${regIn.value} / ${leftIn.value} / ${rightIn.value}`;
    document.getElementById('ct-score').textContent = `${score}`;
  }

  [regIn, leftIn, rightIn].forEach((el) => el.addEventListener('input', render));
  document.getElementById('ct-send-btn').addEventListener('click', () => {
    const t = dispatches[idx];
    if (Number(regIn.value) === t[0] && Number(leftIn.value) === t[1] && Number(rightIn.value) === t[2]) {
      score += 100 * (idx + 1);
      idx = (idx + 1) % dispatches.length;
    }
    render();
  });
  document.getElementById('ct-help-btn').addEventListener('click', () => { modal.hidden = false; });
  document.getElementById('ct-close-modal').addEventListener('click', () => { modal.hidden = true; });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.hidden = true; });

  render();
})();


/* Dynamic prefers-reduced-motion Observer & Shake/Flash Governor (#5258: chappe-tower) */
(function initMotionSafety_5258_chappe_tower() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const STORAGE_KEY = "av_reduced_motion_5258";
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
    if (!document.getElementById("av-motion-btn-5258")) {
      btn = document.createElement("button");
      btn.id = "av-motion-btn-5258";
      btn.type = "button";
      btn.className = "av-motion-toggle-btn";
      btn.setAttribute("aria-label", "Toggle reduced motion for chappe-tower");
      btn.addEventListener("click", toggle);
      document.body.appendChild(btn);
      apply();
    }
    if (mq && typeof mq.addEventListener === "function") mq.addEventListener("change", apply);
    window.addEventListener("message", onMessage);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  window.__avMotionGovernor_5258 = { isReduced, capShake, allowFlash, toggle, teardown };
})();
