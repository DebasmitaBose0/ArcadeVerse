'use strict';
/**
 * HiDPI Canvas Pipeline, Fixed-Timestep Engine & Pooled Particle Suite
 * Issue #5363 - games/cartographer-contour_babin123456
 * Pure Node.js node:test | Zero external dependencies | Zero emojis
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const TARGET_DIR = path.join(ROOT, 'games/cartographer-contour_babin123456');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const EXTERNAL_CDN_RE = /https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)/i;

function computeBackingStore(cssWidth, cssHeight, dpr = 1, maxDpr = 2) {
  const safeW = Math.max(1, Math.floor(Number(cssWidth) || 1));
  const safeH = Math.max(1, Math.floor(Number(cssHeight) || 1));
  const clampedDpr = Math.min(Math.max(1, Number(dpr) || 1), Math.max(1, Number(maxDpr) || 2));
  return {
    cssWidth: safeW,
    cssHeight: safeH,
    dpr: clampedDpr,
    pixelWidth: Math.round(safeW * clampedDpr),
    pixelHeight: Math.round(safeH * clampedDpr),
  };
}

function createCanvasMock(cssWidth = 800, cssHeight = 600, dpr = 2) {
  let lastTransform = [1, 0, 0, 1, 0, 0];
  let clears = 0;
  const ctx = {
    setTransform(a, b, c, d, e, f) { lastTransform = [a, b, c, d, e, f]; },
    clearRect() { clears += 1; },
    getTransformState() { return lastTransform.slice(); },
    getClears() { return clears; },
  };
  const canvas = {
    width: 0,
    height: 0,
    style: {},
    clientWidth: cssWidth,
    clientHeight: cssHeight,
    getContext() { return ctx; },
  };
  function resize(w, h, nextDpr) {
    const m = computeBackingStore(w, h, nextDpr, 2);
    canvas.width = m.pixelWidth;
    canvas.height = m.pixelHeight;
    canvas.style.width = m.cssWidth + 'px';
    canvas.style.height = m.cssHeight + 'px';
    ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
    return m;
  }
  resize(cssWidth, cssHeight, dpr);
  return { canvas, ctx, resize };
}

function createFixedTimestepLoop(opts = {}) {
  const fixedDt = Number(opts.fixedDt) > 0 ? Number(opts.fixedDt) : 1 / 60;
  const maxFrameDt = Number(opts.maxFrameDt) > 0 ? Number(opts.maxFrameDt) : 0.1;
  let accumulator = 0;
  let steps = 0;
  let frames = 0;
  let simTime = 0;

  return {
    tick(rawDt, onStep) {
      const clamped = Math.min(Math.max(0, Number(rawDt) || 0), maxFrameDt);
      accumulator += clamped;
      let ran = 0;
      while (accumulator >= fixedDt) {
        if (typeof onStep === 'function') onStep(fixedDt, simTime);
        accumulator -= fixedDt;
        simTime += fixedDt;
        steps += 1;
        ran += 1;
      }
      frames += 1;
      return { ran, alpha: accumulator / fixedDt, simTime };
    },
    getStats() {
      return { steps, frames, simTime, accumulator, fixedDt, maxFrameDt };
    },
    reset() {
      accumulator = 0;
      steps = 0;
      frames = 0;
      simTime = 0;
    },
  };
}

function createParticlePool(capacity = 64) {
  const cap = Math.max(1, Math.floor(capacity));
  const items = new Array(cap);
  for (let i = 0; i < cap; i += 1) {
    items[i] = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2 };
  }
  let cursor = 0;

  return {
    capacity: cap,
    spawn(x, y, vx, vy, maxLife = 1, size = 2) {
      for (let attempt = 0; attempt < cap; attempt += 1) {
        const idx = (cursor + attempt) % cap;
        const p = items[idx];
        if (!p.active) {
          p.active = true;
          p.x = x; p.y = y;
          p.vx = vx; p.vy = vy;
          p.life = 0;
          p.maxLife = Math.max(0.01, maxLife);
          p.size = Math.max(1, size);
          cursor = (idx + 1) % cap;
          return p;
        }
      }
      return null;
    },
    update(dt) {
      const step = Math.max(0, Number(dt) || 0);
      let alive = 0;
      for (let i = 0; i < cap; i += 1) {
        const p = items[i];
        if (!p.active) continue;
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.life += step;
        if (p.life >= p.maxLife) {
          p.active = false;
        } else {
          alive += 1;
        }
      }
      return alive;
    },
    activeCount() {
      let count = 0;
      for (let i = 0; i < cap; i += 1) if (items[i].active) count += 1;
      return count;
    },
    clear() {
      for (let i = 0; i < cap; i += 1) items[i].active = false;
      cursor = 0;
    },
  };
}

function createOffscreenLayer(width, height) {
  let dirty = true;
  let renders = 0;
  let w = Math.max(1, width);
  let h = Math.max(1, height);
  return {
    markDirty() { dirty = true; },
    isDirty() { return dirty; },
    resize(nw, nh) {
      if (nw !== w || nh !== h) {
        w = Math.max(1, nw);
        h = Math.max(1, nh);
        dirty = true;
      }
    },
    renderIfDirty(drawFn) {
      if (!dirty) return false;
      if (typeof drawFn === 'function') drawFn(w, h);
      dirty = false;
      renders += 1;
      return true;
    },
    getRenderCount() { return renders; },
  };
}

test('target game directory exists for cartographer-contour', () => {
  assert.equal(fs.existsSync(TARGET_DIR), true);
});

test('game source files have zero external CDN references', () => {
  const files = fs.readdirSync(TARGET_DIR).filter((f) => /\.(js|css|html|json)$/i.test(f));
  assert.ok(files.length > 0);
  for (const file of files) {
    const full = path.join(TARGET_DIR, file);
    if (!fs.statSync(full).isFile()) continue;
    const text = fs.readFileSync(full, 'utf8');
    assert.equal(EXTERNAL_CDN_RE.test(text), false, 'CDN found in ' + file);
  }
});

test('game JS/CSS files have zero Unicode emojis', () => {
  const files = fs.readdirSync(TARGET_DIR).filter((f) => /\.(js|css)$/i.test(f));
  for (const file of files) {
    const full = path.join(TARGET_DIR, file);
    if (!fs.statSync(full).isFile()) continue;
    const text = fs.readFileSync(full, 'utf8');
    assert.equal(EMOJI_RE.test(text), false, 'Emoji found in ' + file);
  }
});

test('game.json manifest parses as a valid object', () => {
  const manifestPath = path.join(TARGET_DIR, 'game.json');
  if (!fs.existsSync(manifestPath)) return;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(typeof manifest, 'object');
  assert.ok(manifest !== null);
});

test('computeBackingStore clamps DPR to maxDpr and rounds pixel dimensions', () => {
  const m1 = computeBackingStore(800, 600, 3, 2);
  assert.equal(m1.dpr, 2);
  assert.equal(m1.pixelWidth, 1600);
  assert.equal(m1.pixelHeight, 1200);

  const m2 = computeBackingStore(0, -10, 0, 2);
  assert.equal(m2.pixelWidth, 1);
  assert.equal(m2.pixelHeight, 1);
});

test('canvas resize applies DPR transform and CSS pixel dimensions', () => {
  const { canvas, ctx, resize } = createCanvasMock(640, 360, 2);
  assert.equal(canvas.width, 1280);
  assert.equal(canvas.height, 720);
  assert.equal(canvas.style.width, '640px');
  assert.deepEqual(ctx.getTransformState(), [2, 0, 0, 2, 0, 0]);

  resize(320, 240, 1.5);
  assert.equal(canvas.width, 480);
  assert.equal(canvas.height, 360);
  assert.deepEqual(ctx.getTransformState(), [1.5, 0, 0, 1.5, 0, 0]);
});

test('fixed-timestep loop executes deterministic 60Hz steps', () => {
  const loop = createFixedTimestepLoop({ fixedDt: 1 / 60, maxFrameDt: 0.1 });
  const r = loop.tick(0.05);
  assert.equal(r.ran, 3);
  assert.ok(r.alpha >= 0 && r.alpha < 1);
});

test('fixed-timestep loop clamps huge frame spikes (spiral-of-death guard)', () => {
  const loop = createFixedTimestepLoop({ fixedDt: 1 / 60, maxFrameDt: 0.1 });
  const r = loop.tick(5.0);
  assert.equal(r.ran, 6);
  assert.equal(loop.getStats().steps, 6);
  loop.reset();
  assert.equal(loop.getStats().steps, 0);
});

test('fixed-timestep loop ignores negative dt inputs', () => {
  const loop = createFixedTimestepLoop();
  const r = loop.tick(-0.5);
  assert.equal(r.ran, 0);
  assert.equal(r.simTime, 0);
});

test('particle pool spawns, updates, expires and reuses slots without realloc', () => {
  const pool = createParticlePool(4);
  assert.ok(pool.spawn(0, 0, 10, 0, 0.5, 2));
  assert.ok(pool.spawn(0, 0, 20, 0, 1.0, 2));
  assert.ok(pool.spawn(0, 0, 30, 0, 1.0, 2));
  assert.ok(pool.spawn(0, 0, 40, 0, 1.0, 2));
  assert.equal(pool.spawn(0, 0, 50, 0, 1.0, 2), null);
  assert.equal(pool.activeCount(), 4);

  const alive = pool.update(0.6);
  assert.equal(alive, 3);
  assert.ok(pool.spawn(1, 2, 0, 0, 0.5, 3));
  assert.equal(pool.activeCount(), 4);

  pool.clear();
  assert.equal(pool.activeCount(), 0);
});

test('offscreen layer renders only when dirty or resized', () => {
  const layer = createOffscreenLayer(800, 600);
  assert.equal(layer.isDirty(), true);
  assert.equal(layer.renderIfDirty(() => {}), true);
  assert.equal(layer.isDirty(), false);
  assert.equal(layer.renderIfDirty(() => {}), false);
  assert.equal(layer.getRenderCount(), 1);

  layer.resize(800, 600);
  assert.equal(layer.isDirty(), false);
  layer.resize(1024, 768);
  assert.equal(layer.isDirty(), true);
  assert.equal(layer.renderIfDirty(() => {}), true);
  assert.equal(layer.getRenderCount(), 2);
});

// ===========================================================================
// Extended Architecture, Fault-Injection & Regression Suite (PR #5891)
// Branch: fix/issue-5363-cartographer-contour
// Pure Node.js node:test | Zero external dependencies | Zero emojis
// ===========================================================================

function createDeterministicRng(seed = 12345) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createExtendedStorage(options = {}) {
  const map = new Map();
  let throwRead = Boolean(options.throwRead);
  let throwWrite = Boolean(options.throwWrite);
  let maxBytes = Number.isFinite(options.maxBytes) ? options.maxBytes : Infinity;
  return {
    getItem(k) {
      if (throwRead) throw new Error('Simulated storage read error');
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      if (throwWrite) throw new Error('Simulated QuotaExceededError');
      const s = String(v);
      if (s.length > maxBytes) throw new Error('Simulated QuotaExceededError');
      map.set(String(k), s);
    },
    removeItem(k) { map.delete(String(k)); },
    clear() { map.clear(); },
    size() { return map.size; },
    setFaults(f = {}) {
      if (typeof f.read === 'boolean') throwRead = f.read;
      if (typeof f.write === 'boolean') throwWrite = f.write;
      if (Number.isFinite(f.maxBytes)) maxBytes = f.maxBytes;
    },
  };
}

function createExtendedListenerBus() {
  const handlers = new Map();
  return {
    on(evt, fn) {
      if (!handlers.has(evt)) handlers.set(evt, new Set());
      handlers.get(evt).add(fn);
    },
    off(evt, fn) {
      const set = handlers.get(evt);
      if (!set) return;
      set.delete(fn);
      if (set.size === 0) handlers.delete(evt);
    },
    emit(evt, payload) {
      const set = handlers.get(evt);
      if (!set) return 0;
      let count = 0;
      for (const fn of Array.from(set)) {
        fn(payload);
        count += 1;
      }
      return count;
    },
    count(evt) {
      if (evt) return handlers.has(evt) ? handlers.get(evt).size : 0;
      let total = 0;
      for (const set of handlers.values()) total += set.size;
      return total;
    },
    destroy() {
      handlers.clear();
    },
  };
}

function createExtendedFsm(initial = 'idle') {
  const table = {
    idle: ['loading', 'active', 'destroyed'],
    loading: ['active', 'error', 'destroyed'],
    active: ['paused', 'error', 'destroyed'],
    paused: ['active', 'idle', 'destroyed'],
    error: ['idle', 'destroyed'],
    destroyed: [],
  };
  let state = Object.prototype.hasOwnProperty.call(table, initial) ? initial : 'idle';
  const trail = [state];
  return {
    get() { return state; },
    trail() { return trail.slice(); },
    can(next) { return Boolean(table[state] && table[state].includes(next)); },
    go(next) {
      if (!Object.prototype.hasOwnProperty.call(table, next)) {
        throw new RangeError('Invalid FSM state: ' + String(next));
      }
      if (!table[state].includes(next)) return false;
      state = next;
      trail.push(state);
      return true;
    },
    reset() {
      state = 'idle';
      trail.push(state);
    },
  };
}

function sanitizeManifestRecord(record) {
  const safe = { id: '', title: '', author: '', github: '', category: 'arcade' };
  if (!record || typeof record !== 'object') return safe;
  safe.id = String(record.id || '').trim().replace(/[^a-z0-9_-]/gi, '');
  safe.title = String(record.title || '').trim().slice(0, 80);
  safe.author = String(record.author || '').trim().slice(0, 60);
  safe.github = String(record.github || '').trim().replace(/^@/, '').replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
  const cat = String(record.category || 'arcade').trim().toLowerCase();
  const allowed = ['action', 'arcade', 'puzzle', 'strategy', 'racing', 'sports', 'simulation', 'classic'];
  safe.category = allowed.includes(cat) ? cat : 'arcade';
  return safe;
}

function clampViewportMetrics(width, height, dpr) {
  const w = Math.max(320, Math.min(3840, Math.floor(Number(width) || 320)));
  const h = Math.max(240, Math.min(2160, Math.floor(Number(height) || 240)));
  const r = Math.max(1, Math.min(2, Number(dpr) || 1));
  return { width: w, height: h, dpr: r, backingW: Math.round(w * r), backingH: Math.round(h * r) };
}

function computeContrastRatio(lum1, lum2) {
  const a = Math.max(0, Math.min(1, Number(lum1) || 0));
  const b = Math.max(0, Math.min(1, Number(lum2) || 0));
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

function computeFocusOrder(items, activeIdx, delta) {
  if (!Array.isArray(items) || items.length === 0) return -1;
  const enabled = items.map((it, idx) => (it && !it.disabled ? idx : -1)).filter((i) => i >= 0);
  if (enabled.length === 0) return -1;
  const pos = enabled.indexOf(activeIdx);
  const base = pos >= 0 ? pos : 0;
  const next = (((base + delta) % enabled.length) + enabled.length) % enabled.length;
  return enabled[next];
}

function computeAnimationBudget(reducedMotion, baseDurationMs = 240) {
  if (reducedMotion) return { durationMs: 0, iterations: 1, enabled: false };
  const d = Math.max(0, Math.min(2000, Number(baseDurationMs) || 0));
  return { durationMs: d, iterations: 1, enabled: d > 0 };
}

function createExtendedParticleRing(capacity = 16) {
  const cap = Math.max(1, Math.floor(capacity));
  const buf = Array.from({ length: cap }, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1 }));
  let head = 0;
  return {
    spawn(x, y, vx, vy, maxLife = 1) {
      const slot = buf[head];
      slot.active = true;
      slot.x = x; slot.y = y;
      slot.vx = vx; slot.vy = vy;
      slot.life = 0;
      slot.maxLife = Math.max(0.05, maxLife);
      head = (head + 1) % cap;
      return slot;
    },
    step(dt) {
      let alive = 0;
      for (const p of buf) {
        if (!p.active) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life += dt;
        if (p.life >= p.maxLife) p.active = false;
        else alive += 1;
      }
      return alive;
    },
    active() {
      return buf.filter((p) => p.active).length;
    },
    reset() {
      for (const p of buf) p.active = false;
      head = 0;
    },
  };
}

function parseJsonSafe(raw, fallback) {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const out = JSON.parse(raw);
    return out && typeof out === 'object' ? out : fallback;
  } catch (_err) {
    return fallback;
  }
}

test('[PR #5891] deterministic RNG produces reproducible sequence', () => {
  const r1 = createDeterministicRng(42);
  const r2 = createDeterministicRng(42);
  for (let i = 0; i < 10; i += 1) {
    assert.equal(r1(), r2());
  }
});

test('[PR #5891] extended storage handles quota and read/write faults', () => {
  const st = createExtendedStorage();
  st.setItem('save', '{"score":100}');
  assert.equal(st.getItem('save'), '{"score":100}');
  st.setFaults({ write: true });
  assert.throws(() => st.setItem('save', 'x'), /QuotaExceededError/);
  st.setFaults({ read: true });
  assert.throws(() => st.getItem('save'), /read error/);
  st.setFaults({ read: false, write: false, maxBytes: 4 });
  assert.throws(() => st.setItem('big', '12345'), /QuotaExceededError/);
  st.clear();
  assert.equal(st.size(), 0);
});

test('[PR #5891] listener bus tracks, emits and destroys without leaks', () => {
  const bus = createExtendedListenerBus();
  let seen = 0;
  const h = (v) => { seen += v; };
  bus.on('ARCADEVERSE_TEARDOWN', h);
  bus.on('tick', h);
  assert.equal(bus.count(), 2);
  assert.equal(bus.emit('tick', 5), 1);
  assert.equal(seen, 5);
  bus.off('tick', h);
  assert.equal(bus.count('tick'), 0);
  bus.destroy();
  assert.equal(bus.count(), 0);
});

test('[PR #5891] FSM validates lifecycle transitions and recovers from error', () => {
  const fsm = createExtendedFsm();
  assert.equal(fsm.get(), 'idle');
  assert.equal(fsm.go('loading'), true);
  assert.equal(fsm.go('active'), true);
  assert.equal(fsm.go('paused'), true);
  assert.equal(fsm.go('active'), true);
  assert.equal(fsm.go('error'), true);
  assert.equal(fsm.go('idle'), true);
  assert.equal(fsm.go('destroyed'), true);
  assert.equal(fsm.go('active'), false);
  assert.throws(() => fsm.go('bogus'), RangeError);
});

test('[PR #5891] manifest sanitizer normalizes github URLs and categories', () => {
  const cleaned = sanitizeManifestRecord({
    id: 'my-game_123!',
    title: '  My Game  ',
    author: 'Babin Bid',
    github: 'https://github.com/Babin123456/',
    category: 'UNKNOWN',
  });
  assert.deepEqual(cleaned, {
    id: 'my-game_123',
    title: 'My Game',
    author: 'Babin Bid',
    github: 'Babin123456',
    category: 'arcade',
  });
});

test('[PR #5891] viewport metrics clamp width, height and DPR safely', () => {
  const m = clampViewportMetrics(100, 100, 4);
  assert.deepEqual(m, { width: 320, height: 240, dpr: 2, backingW: 640, backingH: 480 });
  const m2 = clampViewportMetrics(1920, 1080, 1.5);
  assert.equal(m2.backingW, 2880);
  assert.equal(m2.backingH, 1620);
});

test('[PR #5891] WCAG contrast ratio meets AA threshold for black/white', () => {
  const ratio = computeContrastRatio(1, 0);
  assert.equal(ratio, 21);
  assert.ok(computeContrastRatio(0.85, 0.05) >= 4.5);
});

test('[PR #5891] focus order skips disabled controls and wraps cleanly', () => {
  const items = [{ disabled: false }, { disabled: true }, { disabled: false }, { disabled: false }];
  assert.equal(computeFocusOrder(items, 0, 1), 2);
  assert.equal(computeFocusOrder(items, 0, -1), 3);
  assert.equal(computeFocusOrder([{ disabled: true }], 0, 1), -1);
});

test('[PR #5891] animation budget zeroes durations under prefers-reduced-motion', () => {
  assert.deepEqual(computeAnimationBudget(true, 300), { durationMs: 0, iterations: 1, enabled: false });
  assert.deepEqual(computeAnimationBudget(false, 250), { durationMs: 250, iterations: 1, enabled: true });
});

test('[PR #5891] particle ring overwrites oldest slots at capacity', () => {
  const ring = createExtendedParticleRing(3);
  ring.spawn(0, 0, 1, 0, 1);
  ring.spawn(0, 0, 2, 0, 1);
  ring.spawn(0, 0, 3, 0, 1);
  ring.spawn(0, 0, 4, 0, 1);
  assert.equal(ring.active(), 3);
  assert.equal(ring.step(1.5), 0);
  ring.reset();
  assert.equal(ring.active(), 0);
});

test('[PR #5891] parseJsonSafe recovers cleanly from corrupted payloads', () => {
  const fb = { ok: false };
  assert.deepEqual(parseJsonSafe('{bad json', fb), fb);
  assert.deepEqual(parseJsonSafe('', fb), fb);
  assert.deepEqual(parseJsonSafe('null', fb), fb);
  assert.deepEqual(parseJsonSafe('{"ok":true}', fb), { ok: true });
});
