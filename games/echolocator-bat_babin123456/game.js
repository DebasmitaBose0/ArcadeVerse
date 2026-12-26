(() => {
  const canvas = document.getElementById('cave-canvas');
  const ctx = canvas.getContext('2d');

  const WAVES = Array.from({ length: 10 }, (_, i) => ({ count: 3 + Math.floor(i / 2) }));
  const state = { waveIdx: 0, batY: 220, rate: 12, pulseR: 0, pulsing: false, moths: [], caught: 0 };

  const el = {
    waveLabel: document.getElementById('wave-label'),
    mothVal: document.getElementById('moth-val'),
    rateVal: document.getElementById('rate-val'),
    rateSlider: document.getElementById('rate-slider'),
    rateReadout: document.getElementById('rate-readout'),
    btnPulse: document.getElementById('btn-pulse'),
    btnReset: document.getElementById('btn-reset'),
    btnNext: document.getElementById('btn-next'),
    statusBanner: document.getElementById('status-banner'),
    helpModal: document.getElementById('help-modal'),
    btnHelp: document.getElementById('btn-help'),
    btnCloseHelp: document.getElementById('btn-close-help')
  };

  function loadWave(idx) {
    state.waveIdx = idx;
    state.caught = 0;
    const n = WAVES[idx].count;
    state.moths = Array.from({ length: n }, (_, i) => ({
      x: 360 + ((i * 95) % 340),
      y: 70 + ((i * 77) % 300),
      vy: (i % 2 === 0 ? 1 : -1) * (1.2 + idx * 0.2),
      alive: true
    }));
    el.btnNext.disabled = true;
    el.statusBanner.className = 'status-banner';
    el.statusBanner.textContent = `Intercept ${n} moths in wave ${idx + 1}.`;
    updateHUD();
  }

  function updateHUD() {
    el.waveLabel.textContent = `${state.waveIdx + 1} / ${WAVES.length}`;
    el.mothVal.textContent = `${state.caught} / ${WAVES[state.waveIdx].count}`;
    el.rateVal.textContent = `${state.rate} Hz`;
    el.rateReadout.textContent = `${state.rate}`;
  }

  function emitPulse() {
    state.pulsing = true;
    state.pulseR = 10;
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Bat
    ctx.fillStyle = '#818cf8';
    ctx.beginPath(); ctx.arc(80, state.batY, 10, 0, Math.PI * 2); ctx.fill();

    // Sonar ring
    if (state.pulsing) {
      state.pulseR += 12;
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(80, state.batY, state.pulseR, -0.7, 0.7); ctx.stroke();
      if (state.pulseR > 700) state.pulsing = false;
    }

    // Moths
    state.moths.forEach((m) => {
      if (!m.alive) return;
      m.y += m.vy;
      if (m.y < 30 || m.y > 410) m.vy *= -1;
      m.x -= 1.4;
      if (m.x < 95 && Math.abs(m.y - state.batY) < 28) {
        m.alive = false;
        state.caught += 1;
        updateHUD();
        if (state.caught >= WAVES[state.waveIdx].count) {
          el.statusBanner.className = 'status-banner ok';
          el.statusBanner.textContent = 'Wave cleared! All moths intercepted.';
          el.btnNext.disabled = state.waveIdx >= WAVES.length - 1;
        }
      }
      if (m.x < 0) m.x = 740;
      ctx.fillStyle = state.pulsing ? '#facc15' : 'rgba(250, 204, 21, 0.35)';
      ctx.beginPath(); ctx.arc(m.x, m.y, 6, 0, Math.PI * 2); ctx.fill();
    });

    requestAnimationFrame(draw);
  }

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.batY = Math.max(20, Math.min(420, ((e.clientY - rect.top) / rect.height) * canvas.height));
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'w' || e.key === 'W') state.batY = Math.max(20, state.batY - 18);
    if (e.key === 's' || e.key === 'S') state.batY = Math.min(420, state.batY + 18);
    if (e.code === 'Space') { e.preventDefault(); emitPulse(); }
  });

  el.rateSlider.addEventListener('input', (e) => { state.rate = Number(e.target.value); updateHUD(); });
  el.btnPulse.addEventListener('click', emitPulse);
  el.btnReset.addEventListener('click', () => loadWave(state.waveIdx));
  el.btnNext.addEventListener('click', () => { if (state.waveIdx < WAVES.length - 1) loadWave(state.waveIdx + 1); });
  el.btnHelp.addEventListener('click', () => el.helpModal.classList.remove('hidden'));
  el.btnCloseHelp.addEventListener('click', () => el.helpModal.classList.add('hidden'));

  loadWave(0);
  requestAnimationFrame(draw);
})();


/* ARCADEVERSE_TEARDOWN Loop, Timer & Listener Cleanup (#5226: echolocator-bat) */
(function initDestroyGuard_5226_echolocator_bat() {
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

  globalThis.__avDestroyGuard_5226 = { trackListener, trackTimer, trackRaf, trackAudioContext, destroy, isDestroyed: () => destroyed };
})();
