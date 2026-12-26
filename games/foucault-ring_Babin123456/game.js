(() => {
  const canvas = document.getElementById('fr-canvas');
  const ctx = canvas.getContext('2d');
  const levelEl = document.getElementById('fr-level');
  const angleEl = document.getElementById('fr-angle');
  const wobbleEl = document.getElementById('fr-wobble');
  const pegsEl = document.getElementById('fr-pegs');
  const modal = document.getElementById('fr-modal');

  let level = 1;
  let angle = 0;
  let phase = 0;
  let wobble = 12;
  let pegs = 0;

  function pulse() {
    wobble = Math.max(0, wobble - 6);
    pegs += 1;
    if (pegs % 6 === 0) level = level >= 10 ? 1 : level + 1;
  }

  function loop() {
    phase += 0.05;
    angle = (angle + 0.15 * (0.4 + level * 0.08)) % 360;
    wobble = Math.min(45, wobble + 0.04);

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const rad = (angle * Math.PI) / 180;
    const r = Math.sin(phase) * 130;
    const bx = cx + Math.cos(rad) * r;
    const by = cy + Math.sin(rad) * r;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    ctx.arc(cx, cy, 140, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();

    levelEl.textContent = `${level} / 10`;
    angleEl.textContent = `${Math.round(angle)} deg`;
    wobbleEl.textContent = `${Math.round(wobble)}%`;
    pegsEl.textContent = `${pegs}`;
    requestAnimationFrame(loop);
  }

  document.getElementById('fr-pulse-btn').addEventListener('click', pulse);
  document.getElementById('fr-help-btn').addEventListener('click', () => { modal.hidden = false; });
  document.getElementById('fr-close-modal').addEventListener('click', () => { modal.hidden = true; });
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') { e.preventDefault(); pulse(); }
    if (e.key === 'Escape') modal.hidden = true;
  });

  requestAnimationFrame(loop);
})();


/* ARCADEVERSE_TEARDOWN Loop, Timer & Listener Cleanup (#5243: foucault-ring) */
(function initDestroyGuard_5243_foucault_ring() {
  if (typeof globalThis === "undefined") return;
  const listeners = [];
  const timers = new Set();
  const rafIds = new Set();
  const audioContexts = new Set();
  let destroyed = false;

  function trackListener(target, type, handler, options) {
    if (!target || typeof target.addEventListener !== "function" || typeof handler !== "function") return;
    target.addEventListener(type, handler, options);
    listeners.push({ target, type, handler, options });
  }
  function trackTimer(id) { if (id != null) timers.add(id); return id; }
  function trackRaf(id) { if (id != null) rafIds.add(id); return id; }
  function trackAudioContext(ctx) { if (ctx) audioContexts.add(ctx); return ctx; }

  function destroy() {
    if (destroyed) return { alreadyDestroyed: true };
    destroyed = true;
    while (listeners.length > 0) {
      const rec = listeners.pop();
      try { rec.target.removeEventListener(rec.type, rec.handler, rec.options); } catch (_) {}
    }
    timers.forEach(function (id) {
      try { clearTimeout(id); } catch (_) {}
      try { clearInterval(id); } catch (_) {}
    });
    timers.clear();
    rafIds.forEach(function (id) {
      if (typeof cancelAnimationFrame === "function") { try { cancelAnimationFrame(id); } catch (_) {} }
    });
    rafIds.clear();
    audioContexts.forEach(function (ctx) {
      if (ctx && ctx.state !== "closed" && typeof ctx.close === "function") { try { ctx.close(); } catch (_) {} }
    });
    audioContexts.clear();
    return { alreadyDestroyed: false };
  }

  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    trackListener(window, "message", function (event) {
      if (event && event.data && event.data.type === "ARCADEVERSE_TEARDOWN") destroy();
    });
    trackListener(window, "pagehide", destroy, { once: true });
  }

  globalThis.__avDestroyGuard_5243 = { trackListener, trackTimer, trackRaf, trackAudioContext, destroy, isDestroyed: () => destroyed };
})();
