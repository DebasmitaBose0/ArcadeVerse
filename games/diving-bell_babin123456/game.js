(function () {
  'use strict';

  const DIVES = [
    { name: 'Harbor Brig', targetDepth: 15 },
    { name: 'Shoal Schooner', targetDepth: 20 },
    { name: 'Kelp Cutter', targetDepth: 25 },
    { name: 'Coral Galleon', targetDepth: 30 },
    { name: 'Sunken Frigate', targetDepth: 35 },
    { name: 'Basalt Trench', targetDepth: 38 },
    { name: 'Ironclad Hull', targetDepth: 42 },
    { name: 'Abyssal Mailship', targetDepth: 45 },
    { name: 'Treasure Vault', targetDepth: 48 },
    { name: 'Deepest Wreck', targetDepth: 50 }
  ];

  const canvas = document.getElementById('bell-canvas');
  const ctx = canvas.getContext('2d');
  const depthSlider = document.getElementById('depth-slider');
  const compSlider = document.getElementById('comp-slider');
  const diveLabel = document.getElementById('dive-label');
  const depthLabel = document.getElementById('depth-label');
  const airLabel = document.getElementById('air-label');
  const feedbackMsg = document.getElementById('feedback-msg');
  const helpModal = document.getElementById('help-modal');

  let diveIdx = 0;
  let t = 0;

  function computeAirPocket(depth, compAtm) {
    const ambientAtm = 1 + depth / 10;
    const ratio = Math.min(1.0, compAtm / ambientAtm);
    return Math.round(ratio * 100);
  }

  function loadDive(idx) {
    diveIdx = (idx + DIVES.length) % DIVES.length;
    const d = DIVES[diveIdx];
    diveLabel.textContent = 'Dive ' + (diveIdx + 1) + ' / ' + DIVES.length + ' (' + d.name + ')';
    feedbackMsg.textContent = 'Descend to ' + d.targetDepth + ' m and equalize compressor pressure.';
  }

  function draw() {
    t += 0.03;
    const d = DIVES[diveIdx];
    const depth = parseFloat(depthSlider.value);
    const comp = parseFloat(compSlider.value);
    const airPct = computeAirPocket(depth, comp);

    depthLabel.textContent = 'Depth: ' + depth.toFixed(0) + ' m (Target: ' + d.targetDepth + ' m)';
    airLabel.textContent = 'Air Pocket: ' + airPct + '%';

    ctx.fillStyle = '#050f1c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const bellX = canvas.width * 0.5 + Math.sin(t * 1.4) * 28;
    const bellY = 50 + depth * 5.2;

    // Tether cable
    ctx.strokeStyle = '#8b949e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(canvas.width * 0.5, 0);
    ctx.lineTo(bellX, bellY - 24);
    ctx.stroke();

    // Brass diving bell
    ctx.fillStyle = '#b5892b';
    ctx.beginPath();
    ctx.arc(bellX, bellY, 26, Math.PI, 0);
    ctx.lineTo(bellX + 26, bellY + 22);
    ctx.lineTo(bellX - 26, bellY + 22);
    ctx.closePath();
    ctx.fill();

    // Target wreck crate
    const wreckY = 50 + d.targetDepth * 5.2 + 30;
    ctx.fillStyle = '#d29922';
    ctx.fillRect(canvas.width * 0.5 - 20, wreckY, 40, 22);

    requestAnimationFrame(draw);
  }

  document.getElementById('grapple-btn').addEventListener('click', function () {
    const d = DIVES[diveIdx];
    const depth = parseFloat(depthSlider.value);
    const comp = parseFloat(compSlider.value);
    const airPct = computeAirPocket(depth, comp);
    if (Math.abs(depth - d.targetDepth) <= 3 && airPct >= 75) {
      feedbackMsg.textContent = 'Salvage secured! Advancing to next dive.';
      loadDive(diveIdx + 1);
    } else {
      feedbackMsg.textContent = 'Adjust depth near ' + d.targetDepth + ' m and keep Air Pocket >= 75%.';
    }
  });

  document.getElementById('next-btn').addEventListener('click', function () {
    loadDive(diveIdx + 1);
  });

  document.getElementById('help-btn').addEventListener('click', function () {
    helpModal.classList.remove('hidden');
  });

  document.getElementById('close-help').addEventListener('click', function () {
    helpModal.classList.add('hidden');
  });

  loadDive(0);
  draw();
})();


/* ARCADEVERSE_TEARDOWN Loop, Timer & Listener Cleanup (#5221: diving-bell) */
(function initDestroyGuard_5221_diving_bell() {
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

  globalThis.__avDestroyGuard_5221 = { trackListener, trackTimer, trackRaf, trackAudioContext, destroy, isDestroyed: () => destroyed };
})();
