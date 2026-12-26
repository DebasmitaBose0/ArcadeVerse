(() => {
  const ventIn = document.getElementById('gc-vent');
  const rechIn = document.getElementById('gc-rech');
  const levelEl = document.getElementById('gc-level');
  const pressEl = document.getElementById('gc-press');
  const waterEl = document.getElementById('gc-water');
  const scoreEl = document.getElementById('gc-score');
  const modal = document.getElementById('gc-modal');

  let level = 1;
  let pressure = 45;
  let water = 70;
  let score = 0;

  setInterval(() => {
    const v = Number(ventIn.value);
    const r = Number(rechIn.value);
    document.getElementById('gc-vent-val').textContent = v;
    document.getElementById('gc-rech-val').textContent = r;
    water = Math.max(10, Math.min(100, water + (r - 4) * 1.5));
    pressure = Math.max(10, Math.min(100, pressure + v * 1.4 - 3));
    levelEl.textContent = `${level} / 10`;
    pressEl.textContent = `${Math.round(pressure)}%`;
    waterEl.textContent = `${Math.round(water)}%`;
    scoreEl.textContent = `${score}`;
  }, 400);

  document.getElementById('gc-erupt-btn').addEventListener('click', () => {
    if (pressure >= 80 && water >= 50) {
      score += 100 * level;
      level = level >= 10 ? 1 : level + 1;
    }
    pressure = 25;
  });
  document.getElementById('gc-help-btn').addEventListener('click', () => { modal.hidden = false; });
  document.getElementById('gc-close-modal').addEventListener('click', () => { modal.hidden = true; });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.hidden = true; });
})();


/* ARCADEVERSE_TEARDOWN Loop, Timer & Listener Cleanup (#5249: geyser-conduit) */
(function initDestroyGuard_5249_geyser_conduit() {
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

  globalThis.__avDestroyGuard_5249 = { trackListener, trackTimer, trackRaf, trackAudioContext, destroy, isDestroyed: () => destroyed };
})();
