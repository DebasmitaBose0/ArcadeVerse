(() => {
  const canvas = document.getElementById('cooperCanvas');
  const ctx = canvas.getContext('2d');
  const levelEl = document.getElementById('levelDisplay');
  const targetEl = document.getElementById('targetDisplay');
  const sealEl = document.getElementById('sealDisplay');
  const scoreEl = document.getElementById('scoreDisplay');
  const bevelSlider = document.getElementById('bevelSlider');
  const hoopSlider = document.getElementById('hoopSlider');
  const bevelVal = document.getElementById('bevelVal');
  const hoopVal = document.getElementById('hoopVal');
  const testBtn = document.getElementById('testBtn');
  const resetBtn = document.getElementById('resetBtn');
  const helpBtn = document.getElementById('helpBtn');
  const closeHelpBtn = document.getElementById('closeHelpBtn');
  const helpModal = document.getElementById('helpModal');

  const W = canvas.width;
  const H = canvas.height;
  let level = 1;
  let score = 0;
  let targetBevel = 11.2;

  function setupLevel(lvl) {
    const staves = 14 + (lvl % 6) * 2;
    targetBevel = +(180 / staves).toFixed(1);
    updateHud();
    draw();
  }

  function isSealed() {
    const b = parseFloat(bevelSlider.value);
    const h = parseInt(hoopSlider.value, 10);
    return Math.abs(b - targetBevel) <= 0.4 && h >= 75 && h <= 95;
  }

  function updateHud() {
    const ok = isSealed();
    levelEl.textContent = `${level} / 10`;
    targetEl.textContent = `${targetBevel.toFixed(1)} deg`;
    sealEl.textContent = ok ? 'Watertight' : 'Weeping';
    sealEl.style.color = ok ? '#4ade80' : '#f87171';
    scoreEl.textContent = `${score}`;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2;
    const cy = H / 2;
    const hoop = parseInt(hoopSlider.value, 10);

    // Oak barrel body
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 130, 165, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Iron hoops
    [-95, -35, 35, 95].forEach((dy) => {
      ctx.fillStyle = hoop >= 75 && hoop <= 95 ? '#94a3b8' : '#475569';
      ctx.fillRect(cx - 122, cy + dy - 6, 244, 12);
    });
  }

  function testCask() {
    if (isSealed()) {
      score += 120 + level * 15;
      level = level >= 10 ? 1 : level + 1;
      setupLevel(level);
    } else {
      score = Math.max(0, score - 25);
      updateHud();
    }
  }

  bevelSlider.addEventListener('input', () => { bevelVal.textContent = parseFloat(bevelSlider.value).toFixed(1); updateHud(); draw(); });
  hoopSlider.addEventListener('input', () => { hoopVal.textContent = hoopSlider.value; updateHud(); draw(); });
  testBtn.addEventListener('click', testCask);
  resetBtn.addEventListener('click', () => { level = 1; score = 0; setupLevel(1); });
  helpBtn.addEventListener('click', () => helpModal.classList.remove('hidden'));
  closeHelpBtn.addEventListener('click', () => helpModal.classList.add('hidden'));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); testCask(); }
    if (e.key === 'Escape') helpModal.classList.add('hidden');
  });

  setupLevel(1);
})();


/* Dynamic prefers-reduced-motion Observer & Shake/Flash Governor (#5257: cask-cooper) */
(function initMotionSafety_5257_cask_cooper() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const STORAGE_KEY = "av_reduced_motion_5257";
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
    if (!document.getElementById("av-motion-btn-5257")) {
      btn = document.createElement("button");
      btn.id = "av-motion-btn-5257";
      btn.type = "button";
      btn.className = "av-motion-toggle-btn";
      btn.setAttribute("aria-label", "Toggle reduced motion for cask-cooper");
      btn.addEventListener("click", toggle);
      document.body.appendChild(btn);
      apply();
    }
    if (mq && typeof mq.addEventListener === "function") mq.addEventListener("change", apply);
    window.addEventListener("message", onMessage);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  window.__avMotionGovernor_5257 = { isReduced, capShake, allowFlash, toggle, teardown };
})();
