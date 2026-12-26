(() => {
  const crownIn = document.getElementById('cc-crown');
  const apronIn = document.getElementById('cc-apron');
  const nextBtn = document.getElementById('cc-next-btn');
  const modal = document.getElementById('cc-modal');

  let level = 1;

  function render() {
    const c = Number(crownIn.value);
    const a = Number(apronIn.value);
    document.getElementById('cc-crown-val').textContent = c;
    document.getElementById('cc-apron-val').textContent = a;

    const temp = 300 + c * 22 + a * 18;
    const ok = temp >= 400 && temp <= 480 && c <= 4 && a >= 5;
    const yld = ok ? 92 : Math.max(20, 100 - Math.abs(temp - 440));

    document.getElementById('cc-level').textContent = `${level} / 10`;
    document.getElementById('cc-temp').textContent = `${temp} C`;
    document.getElementById('cc-yield').textContent = `${yld}%`;
    document.getElementById('cc-smoke').textContent = temp > 480 ? 'Ash Runaway' : ok ? 'Blue-Grey' : 'White Steam';
    nextBtn.disabled = !ok;
  }

  crownIn.addEventListener('input', render);
  apronIn.addEventListener('input', render);
  nextBtn.addEventListener('click', () => { level = level >= 10 ? 1 : level + 1; render(); });
  document.getElementById('cc-help-btn').addEventListener('click', () => { modal.hidden = false; });
  document.getElementById('cc-close-modal').addEventListener('click', () => { modal.hidden = true; });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.hidden = true; });

  render();
})();


/* Dynamic prefers-reduced-motion Observer & Shake/Flash Governor (#5259: charcoal-clamp) */
(function initMotionSafety_5259_charcoal_clamp() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const STORAGE_KEY = "av_reduced_motion_5259";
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
    if (!document.getElementById("av-motion-btn-5259")) {
      btn = document.createElement("button");
      btn.id = "av-motion-btn-5259";
      btn.type = "button";
      btn.className = "av-motion-toggle-btn";
      btn.setAttribute("aria-label", "Toggle reduced motion for charcoal-clamp");
      btn.addEventListener("click", toggle);
      document.body.appendChild(btn);
      apply();
    }
    if (mq && typeof mq.addEventListener === "function") mq.addEventListener("change", apply);
    window.addEventListener("message", onMessage);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  window.__avMotionGovernor_5259 = { isReduced, capShake, allowFlash, toggle, teardown };
})();
