(() => {
  const canvas = document.getElementById('barge-canvas');
  const ctx = canvas.getContext('2d');

  const LEVELS = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    cargoTons: 45 + i * 8,
    startDepth: 18 + i * 1.5,
  }));

  const state = {
    levelIdx: 0,
    hoisting: false,
    won: false,
    failed: false,
    ballast: 40,
    boomDeg: 45,
    depth: 18,
    trimDeg: 0,
  };

  const els = {
    level: document.getElementById('hud-level'),
    trim: document.getElementById('hud-trim'),
    depth: document.getElementById('hud-depth'),
    ctrlBallast: document.getElementById('ctrl-ballast'),
    ctrlBoom: document.getElementById('ctrl-boom'),
    valBallast: document.getElementById('val-ballast'),
    valBoom: document.getElementById('val-boom'),
    btnHoist: document.getElementById('btn-hoist'),
    btnReset: document.getElementById('btn-reset'),
    btnNext: document.getElementById('btn-next'),
    btnHelp: document.getElementById('btn-help'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    helpModal: document.getElementById('help-modal'),
    targetDesc: document.getElementById('target-desc'),
    status: document.getElementById('status-banner'),
  };

  function loadLevel(idx) {
    state.levelIdx = idx;
    const lv = LEVELS[idx];
    state.hoisting = false;
    state.won = false;
    state.failed = false;
    state.depth = lv.startDepth;
    els.btnNext.disabled = true;
    els.targetDesc.textContent = `Salvage ${lv.cargoTons} t wreck from ${lv.startDepth.toFixed(0)} m depth. Keep trim within +/- 8 deg.`;
    els.status.textContent = 'Adjust stern ballast and boom angle, then hoist.';
  }

  els.ctrlBallast.addEventListener('input', () => {
    state.ballast = parseInt(els.ctrlBallast.value, 10);
    els.valBallast.textContent = `${state.ballast} t`;
  });
  els.ctrlBoom.addEventListener('input', () => {
    state.boomDeg = parseInt(els.ctrlBoom.value, 10);
    els.valBoom.textContent = `${state.boomDeg} deg`;
  });
  els.btnHoist.addEventListener('click', () => {
    if (!state.won && !state.failed) {
      state.hoisting = true;
      els.status.textContent = 'Hoisting salvage — monitor barge trim!';
    }
  });
  els.btnReset.addEventListener('click', () => loadLevel(state.levelIdx));
  els.btnNext.addEventListener('click', () => {
    if (state.levelIdx < LEVELS.length - 1) loadLevel(state.levelIdx + 1);
  });
  els.btnHelp.addEventListener('click', () => els.helpModal.classList.remove('hidden'));
  els.btnCloseHelp.addEventListener('click', () => els.helpModal.classList.add('hidden'));

  let lastTime = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const lv = LEVELS[state.levelIdx];

    const reach = Math.cos((state.boomDeg * Math.PI) / 180);
    const cargoTorque = lv.cargoTons * reach * (state.hoisting ? 1.0 : 0.35);
    const ballastTorque = state.ballast * 0.72;
    state.trimDeg = (cargoTorque - ballastTorque) * 0.16;

    if (state.hoisting && !state.won && !state.failed) {
      if (Math.abs(state.trimDeg) > 8.0) {
        state.failed = true;
        state.hoisting = false;
        els.status.textContent = `Barge capsized (${state.trimDeg.toFixed(1)} deg)! Reset to rebalance.`;
      } else {
        state.depth = Math.max(0, state.depth - 3.6 * dt);
        if (state.depth <= 0) {
          state.won = true;
          state.hoisting = false;
          els.btnNext.disabled = state.levelIdx >= LEVELS.length - 1;
          els.status.textContent = 'Salvage hoisted safely to deck!';
        }
      }
    }

    els.level.textContent = `${lv.id} / ${LEVELS.length}`;
    els.trim.textContent = `${state.trimDeg.toFixed(1)} deg`;
    els.depth.textContent = `${state.depth.toFixed(1)} m`;
    draw();
    requestAnimationFrame(tick);
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#071019';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Waterline
    ctx.fillStyle = 'rgba(14, 116, 144, 0.28)';
    ctx.fillRect(0, 260, canvas.width, 240);

    // Barge hull
    ctx.save();
    ctx.translate(340, 255);
    ctx.rotate((state.trimDeg * Math.PI) / 180);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-140, -18, 280, 36);

    // Boom
    const rad = (state.boomDeg * Math.PI) / 180;
    const bx = 60 + Math.cos(rad) * 180;
    const by = -18 - Math.sin(rad) * 180;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(60, -18);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.restore();

    // Cable + Cargo
    const cx = 400 + Math.cos((state.boomDeg * Math.PI) / 180) * 180;
    const cy = 237 - Math.sin((state.boomDeg * Math.PI) / 180) * 180;
    const cargoY = 250 + state.depth * 9;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cargoY);
    ctx.stroke();

    ctx.fillStyle = state.won ? '#34d399' : '#f59e0b';
    ctx.fillRect(cx - 22, cargoY, 44, 28);
  }

  loadLevel(0);
  requestAnimationFrame(tick);
})();


/* ARCADEVERSE_TEARDOWN Loop, Timer & Listener Cleanup (#5217: derrick-barge) */
(function initDestroyGuard_5217_derrick_barge() {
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

  globalThis.__avDestroyGuard_5217 = { trackListener, trackTimer, trackRaf, trackAudioContext, destroy, isDestroyed: () => destroyed };
})();
