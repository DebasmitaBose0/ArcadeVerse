(() => {
  const pileIn = document.getElementById('cd-pile');
  const pumpIn = document.getElementById('cd-pump');
  const nextBtn = document.getElementById('cd-next-btn');
  const modal = document.getElementById('cd-modal');

  let level = 1;

  function render() {
    const pile = Number(pileIn.value);
    const pump = Number(pumpIn.value);
    document.getElementById('cd-pile-val').textContent = pile;
    document.getElementById('cd-pump-val').textContent = pump;

    const grad = Math.max(0.1, (4.2 + level * 0.4) / pile);
    const water = Math.max(0, Math.min(100, Math.round(50 + level * 4 - pump * 7 - pile * 1.2)));
    const safe = grad <= 0.35 && water <= 15;

    document.getElementById('cd-level').textContent = `${level} / 10`;
    document.getElementById('cd-grad').textContent = grad.toFixed(2);
    document.getElementById('cd-water').textContent = `${water}%`;
    document.getElementById('cd-safe').textContent = grad > 0.6 ? 'Piping!' : safe ? 'Dry & Safe' : 'Seeping';
    nextBtn.disabled = !safe;
  }

  pileIn.addEventListener('input', render);
  pumpIn.addEventListener('input', render);
  nextBtn.addEventListener('click', () => { level = level >= 10 ? 1 : level + 1; render(); });
  document.getElementById('cd-help-btn').addEventListener('click', () => { modal.hidden = false; });
  document.getElementById('cd-close-modal').addEventListener('click', () => { modal.hidden = true; });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.hidden = true; });

  render();
})();


/* Dynamic prefers-reduced-motion Observer & Shake/Flash Governor (#5262: coffer-dam) */
(function initMotionSafety_5262_coffer_dam() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const STORAGE_KEY = "av_reduced_motion_5262";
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
    if (!document.getElementById("av-motion-btn-5262")) {
      btn = document.createElement("button");
      btn.id = "av-motion-btn-5262";
      btn.type = "button";
      btn.className = "av-motion-toggle-btn";
      btn.setAttribute("aria-label", "Toggle reduced motion for coffer-dam");
      btn.addEventListener("click", toggle);
      document.body.appendChild(btn);
      apply();
    }
    if (mq && typeof mq.addEventListener === "function") mq.addEventListener("change", apply);
    window.addEventListener("message", onMessage);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  window.__avMotionGovernor_5262 = { isReduced, capShake, allowFlash, toggle, teardown };
})();
