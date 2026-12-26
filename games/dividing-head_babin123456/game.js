(() => {
  const canvas = document.getElementById('gear-canvas');
  const ctx = canvas.getContext('2d');

  const JOBS = [4, 5, 6, 8, 10, 12, 15, 16, 20, 24, 30, 32];
  const state = { jobIdx: 0, cuts: [] };

  const el = {
    jobLabel: document.getElementById('job-label'),
    teethVal: document.getElementById('teeth-val'),
    milledVal: document.getElementById('milled-val'),
    turnsInput: document.getElementById('turns-input'),
    circleSelect: document.getElementById('circle-select'),
    holesInput: document.getElementById('holes-input'),
    btnMill: document.getElementById('btn-mill'),
    btnReset: document.getElementById('btn-reset'),
    btnNext: document.getElementById('btn-next'),
    statusBanner: document.getElementById('status-banner'),
    helpModal: document.getElementById('help-modal'),
    btnHelp: document.getElementById('btn-help'),
    btnCloseHelp: document.getElementById('btn-close-help')
  };

  function loadJob(idx) {
    state.jobIdx = idx;
    state.cuts = [];
    el.btnNext.disabled = true;
    el.statusBanner.className = 'status-banner';
    el.statusBanner.textContent = `Mill ${JOBS[idx]} evenly spaced teeth (40 / ${JOBS[idx]} turns).`;
    updateHUD();
  }

  function updateHUD() {
    const n = JOBS[state.jobIdx];
    el.jobLabel.textContent = `${state.jobIdx + 1} / ${JOBS.length}`;
    el.teethVal.textContent = `${n}`;
    el.milledVal.textContent = `${state.cuts.length} / ${n}`;
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    // Gear blank
    ctx.fillStyle = '#4a5568';
    ctx.beginPath(); ctx.arc(cx, cy, 140, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0a0d12';
    ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.fill();

    // Milled slots
    state.cuts.forEach((a) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = '#0a0d12';
      ctx.fillRect(118, -7, 26, 14);
      ctx.restore();
    });

    requestAnimationFrame(draw);
  }

  el.btnMill.addEventListener('click', () => {
    const n = JOBS[state.jobIdx];
    const t = Number(el.turnsInput.value);
    const c = Number(el.circleSelect.value);
    const h = Number(el.holesInput.value);
    const turns = t + h / c;
    const stepRad = (turns / 40) * Math.PI * 2;
    state.cuts = Array.from({ length: n }, (_, i) => i * stepRad);

    const expected = 40 / n;
    if (Math.abs(turns - expected) < 0.01) {
      el.statusBanner.className = 'status-banner ok';
      el.statusBanner.textContent = `Precision ${n}-tooth gear milled with zero error!`;
      el.btnNext.disabled = state.jobIdx >= JOBS.length - 1;
    } else {
      el.statusBanner.className = 'status-banner bad';
      el.statusBanner.textContent = `Indexing error: ${turns.toFixed(3)} turns != ${expected.toFixed(3)} turns.`;
    }
    updateHUD();
  });

  el.btnReset.addEventListener('click', () => loadJob(state.jobIdx));
  el.btnNext.addEventListener('click', () => { if (state.jobIdx < JOBS.length - 1) loadJob(state.jobIdx + 1); });
  el.btnHelp.addEventListener('click', () => el.helpModal.classList.remove('hidden'));
  el.btnCloseHelp.addEventListener('click', () => el.helpModal.classList.add('hidden'));

  loadJob(0);
  requestAnimationFrame(draw);
})();


/* ARCADEVERSE_TEARDOWN Loop, Timer & Listener Cleanup (#5220: dividing-head) */
(function initDestroyGuard_5220_dividing_head() {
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

  globalThis.__avDestroyGuard_5220 = { trackListener, trackTimer, trackRaf, trackAudioContext, destroy, isDestroyed: () => destroyed };
})();
