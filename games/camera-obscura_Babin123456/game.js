(() => {
  const canvas = document.getElementById('co-canvas');
  const ctx = canvas.getContext('2d');
  const apInput = document.getElementById('co-aperture');
  const distInput = document.getElementById('co-distance');
  const apVal = document.getElementById('co-ap-val');
  const distVal = document.getElementById('co-dist-val');
  const levelEl = document.getElementById('co-level');
  const sharpEl = document.getElementById('co-sharp');
  const brightEl = document.getElementById('co-bright');
  const scaleEl = document.getElementById('co-scale');
  const nextBtn = document.getElementById('co-next-btn');
  const modal = document.getElementById('co-modal');

  const plates = [
    { objDist: 220, targetDist: 170, idealAp: 4 },
    { objDist: 260, targetDist: 210, idealAp: 5 },
    { objDist: 190, targetDist: 240, idealAp: 4 },
    { objDist: 300, targetDist: 150, idealAp: 6 },
    { objDist: 240, targetDist: 280, idealAp: 5 },
    { objDist: 210, targetDist: 130, idealAp: 3 },
    { objDist: 280, targetDist: 260, idealAp: 6 },
    { objDist: 175, targetDist: 300, idealAp: 4 },
    { objDist: 310, targetDist: 195, idealAp: 5 },
    { objDist: 250, targetDist: 320, idealAp: 4 }
  ];

  let plateIdx = 0;

  function update() {
    const p = plates[plateIdx];
    const ap = Number(apInput.value);
    const dist = Number(distInput.value);
    apVal.textContent = `${ap} mm`;
    distVal.textContent = `${dist} mm`;

    const sharpness = Math.max(0, Math.min(100, Math.round(100 - Math.abs(ap - p.idealAp) * 9)));
    const brightness = Math.max(10, Math.min(100, Math.round((ap / 14) * 100 * (220 / Math.max(120, dist)))));
    const scaleMatch = Math.max(0, Math.min(100, Math.round(100 - Math.abs(dist - p.targetDist) * 0.7)));

    levelEl.textContent = `${plateIdx + 1} / 10`;
    sharpEl.textContent = `${sharpness}%`;
    brightEl.textContent = `${brightness}%`;
    scaleEl.textContent = `${scaleMatch}%`;

    const solved = sharpness >= 85 && brightness >= 55 && scaleMatch >= 85;
    nextBtn.disabled = !solved;

    drawBench(p, ap, dist, sharpness, brightness, solved);
  }

  function drawBench(p, ap, dist, sharpness, brightness, solved) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const wallX = 430;
    const screenX = wallX + dist;
    const objX = wallX - p.objDist;

    // Darkroom chamber
    ctx.fillStyle = '#14111c';
    ctx.fillRect(wallX, 30, 440, 360);

    // Pinhole baffle
    ctx.fillStyle = '#4c4466';
    ctx.fillRect(wallX - 4, 30, 8, 180 - ap * 1.4);
    ctx.fillRect(wallX - 4, 210 + ap * 1.4, 8, 180 - ap * 1.4);

    // Illuminated subject outside (upright)
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(objX, 130);
    ctx.lineTo(objX - 24, 280);
    ctx.lineTo(objX + 24, 280);
    ctx.closePath();
    ctx.fill();

    // Light rays crossing through pinhole
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 1.5;
    const mag = dist / p.objDist;
    const projH = 150 * mag;
    ctx.beginPath();
    ctx.moveTo(objX, 130);
    ctx.lineTo(screenX, 210 + projH * 0.5);
    ctx.moveTo(objX, 280);
    ctx.lineTo(screenX, 210 - projH * 0.5);
    ctx.stroke();

    // Ground glass screen
    ctx.fillStyle = solved ? '#fde68a' : '#94a3b8';
    ctx.fillRect(screenX - 3, 50, 6, 320);

    // Inverted projected silhouette
    const alpha = Math.max(0.2, brightness / 100);
    ctx.fillStyle = `rgba(245, 158, 11, ${alpha})`;
    ctx.filter = `blur(${Math.max(0, (100 - sharpness) / 14)}px)`;
    ctx.beginPath();
    ctx.moveTo(screenX + 18, 210 + projH * 0.5);
    ctx.lineTo(screenX + 4, 210 - projH * 0.5);
    ctx.lineTo(screenX + 32, 210 - projH * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.filter = 'none';
  }

  apInput.addEventListener('input', update);
  distInput.addEventListener('input', update);
  nextBtn.addEventListener('click', () => {
    plateIdx = (plateIdx + 1) % plates.length;
    update();
  });
  document.getElementById('co-help-btn').addEventListener('click', () => { modal.hidden = false; });
  document.getElementById('co-close-modal').addEventListener('click', () => { modal.hidden = true; });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.hidden = true; });

  update();
})();


/* Dynamic prefers-reduced-motion Observer & Shake/Flash Governor (#5255: camera-obscura) */
(function initMotionSafety_5255_camera_obscura() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const STORAGE_KEY = "av_reduced_motion_5255";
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
    if (!document.getElementById("av-motion-btn-5255")) {
      btn = document.createElement("button");
      btn.id = "av-motion-btn-5255";
      btn.type = "button";
      btn.className = "av-motion-toggle-btn";
      btn.setAttribute("aria-label", "Toggle reduced motion for camera-obscura");
      btn.addEventListener("click", toggle);
      document.body.appendChild(btn);
      apply();
    }
    if (mq && typeof mq.addEventListener === "function") mq.addEventListener("change", apply);
    window.addEventListener("message", onMessage);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  window.__avMotionGovernor_5255 = { isReduced, capShake, allowFlash, toggle, teardown };
})();
