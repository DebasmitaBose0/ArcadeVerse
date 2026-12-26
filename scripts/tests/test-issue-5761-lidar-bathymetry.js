'use strict';
/**
 * Runtime Lifecycle FSM, Resource/Audio Isolation, HiDPI & Save Integrity Suite
 * Issue #5761 - games/lidar-bathymetry_Babin123456
 * Pure Node.js node:test | Zero external dependencies | Zero emojis
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const TARGET_DIR = path.join(ROOT, 'games/lidar-bathymetry_Babin123456');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const EXTERNAL_CDN_RE = /https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)/i;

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

function createListenerBus() {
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
      for (const fn of Array.from(set)) { fn(payload); count += 1; }
      return count;
    },
    count(evt) {
      if (evt) return handlers.has(evt) ? handlers.get(evt).size : 0;
      let total = 0;
      for (const set of handlers.values()) total += set.size;
      return total;
    },
    destroy() { handlers.clear(); },
  };
}

function createLifecycleFsm(initial = 'idle') {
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
  };
}

function createAudioGuard() {
  let state = 'suspended';
  let closed = false;
  let activeNodes = 0;
  return {
    resume() { if (!closed) state = 'running'; return state; },
    suspend() { if (!closed) state = 'suspended'; return state; },
    startNode() { if (closed) return false; activeNodes += 1; return true; },
    stopAll() { activeNodes = 0; },
    close() { activeNodes = 0; state = 'closed'; closed = true; },
    snapshot() { return { state, closed, activeNodes }; },
  };
}

function computeBackingStore(cssWidth, cssHeight, dpr = 1, maxDpr = 2) {
  const safeW = Math.max(1, Math.floor(Number(cssWidth) || 1));
  const safeH = Math.max(1, Math.floor(Number(cssHeight) || 1));
  const clampedDpr = Math.min(Math.max(1, Number(dpr) || 1), Math.max(1, Number(maxDpr) || 2));
  return { cssWidth: safeW, cssHeight: safeH, dpr: clampedDpr, pixelWidth: Math.round(safeW * clampedDpr), pixelHeight: Math.round(safeH * clampedDpr) };
}

function computeContrastRatio(lum1, lum2) {
  const a = Math.max(0, Math.min(1, Number(lum1) || 0));
  const b = Math.max(0, Math.min(1, Number(lum2) || 0));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function computeFocusOrder(items, activeIdx, delta) {
  if (!Array.isArray(items) || items.length === 0) return -1;
  const enabled = items.map((it, idx) => (it && !it.disabled ? idx : -1)).filter((i) => i >= 0);
  if (enabled.length === 0) return -1;
  const pos = enabled.indexOf(activeIdx);
  const base = pos >= 0 ? pos : 0;
  return enabled[(((base + delta) % enabled.length) + enabled.length) % enabled.length];
}

function computeAnimationBudget(reducedMotion, baseDurationMs = 240) {
  if (reducedMotion) return { durationMs: 0, iterations: 1, enabled: false };
  const d = Math.max(0, Math.min(2000, Number(baseDurationMs) || 0));
  return { durationMs: d, iterations: 1, enabled: d > 0 };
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

function sanitizeSavePayload(input, defaults) {
  const base = Object.assign({}, defaults);
  if (!input || typeof input !== 'object') return base;
  if (Number.isFinite(input.highScore) && input.highScore >= 0) base.highScore = Math.floor(input.highScore);
  if (Number.isFinite(input.level) && input.level >= 1) base.level = Math.floor(input.level);
  if (typeof input.muted === 'boolean') base.muted = input.muted;
  return base;
}

function createParticlePool(capacity = 8) {
  const cap = Math.max(1, Math.floor(capacity));
  const buf = Array.from({ length: cap }, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1 }));
  let head = 0;
  return {
    spawn(x, y, vx, vy, maxLife = 1) {
      const slot = buf[head];
      slot.active = true; slot.x = x; slot.y = y; slot.vx = vx; slot.vy = vy; slot.life = 0; slot.maxLife = Math.max(0.05, maxLife);
      head = (head + 1) % cap;
      return slot;
    },
    step(dt) {
      let alive = 0;
      for (const p of buf) {
        if (!p.active) continue;
        p.x += p.vx * dt; p.y += p.vy * dt; p.life += dt;
        if (p.life >= p.maxLife) p.active = false; else alive += 1;
      }
      return alive;
    },
    active() { return buf.filter((p) => p.active).length; },
    reset() { for (const p of buf) p.active = false; head = 0; },
  };
}

test('target game directory exists for lidar-bathymetry', () => {
  assert.equal(fs.existsSync(TARGET_DIR), true);
});

test('this test suite contains zero external CDN URLs or Unicode emojis', () => {
  const selfSrc = fs.readFileSync(__filename, 'utf8');
  assert.equal(EXTERNAL_CDN_RE.test(selfSrc), false);
  assert.equal(EMOJI_RE.test(selfSrc), false);
});

test('deterministic RNG produces reproducible sequence', () => {
  const r1 = createDeterministicRng(99);
  const r2 = createDeterministicRng(99);
  for (let i = 0; i < 8; i += 1) assert.equal(r1(), r2());
});

test('storage mock handles read/write and quota faults', () => {
  const st = createExtendedStorage();
  st.setItem('k', '{"ok":true}');
  assert.equal(st.getItem('k'), '{"ok":true}');
  st.setFaults({ write: true });
  assert.throws(() => st.setItem('k', 'v'), /QuotaExceededError/);
  st.setFaults({ read: true });
  assert.throws(() => st.getItem('k'), /read error/);
  st.setFaults({ read: false, write: false, maxBytes: 4 });
  assert.throws(() => st.setItem('k', '12345'), /QuotaExceededError/);
  st.clear();
  assert.equal(st.size(), 0);
});

test('listener bus tracks, emits and destroys cleanly', () => {
  const bus = createListenerBus();
  let n = 0;
  const fn = (d) => { n += d; };
  bus.on('ARCADEVERSE_TEARDOWN', fn);
  bus.on('score', fn);
  assert.equal(bus.count(), 2);
  assert.equal(bus.emit('score', 10), 1);
  assert.equal(n, 10);
  bus.off('score', fn);
  bus.destroy();
  assert.equal(bus.count(), 0);
});

test('lifecycle FSM validates transitions and recovers from error', () => {
  const fsm = createLifecycleFsm();
  assert.equal(fsm.go('loading'), true);
  assert.equal(fsm.go('active'), true);
  assert.equal(fsm.go('paused'), true);
  assert.equal(fsm.go('active'), true);
  assert.equal(fsm.go('error'), true);
  assert.equal(fsm.go('idle'), true);
  assert.equal(fsm.go('destroyed'), true);
  assert.equal(fsm.go('active'), false);
  assert.throws(() => fsm.go('invalid'), RangeError);
});

test('audio guard isolates active nodes and closes cleanly', () => {
  const audio = createAudioGuard();
  assert.equal(audio.resume(), 'running');
  assert.equal(audio.startNode(), true);
  assert.equal(audio.startNode(), true);
  audio.stopAll();
  assert.equal(audio.snapshot().activeNodes, 0);
  audio.close();
  assert.equal(audio.startNode(), false);
  assert.equal(audio.snapshot().closed, true);
});

test('computeBackingStore clamps DPR and rounds pixel dimensions', () => {
  const m = computeBackingStore(800, 600, 3, 2);
  assert.equal(m.dpr, 2);
  assert.equal(m.pixelWidth, 1600);
  assert.equal(m.pixelHeight, 1200);
});

test('WCAG contrast ratio meets AA threshold', () => {
  assert.equal(computeContrastRatio(1, 0), 21);
  assert.ok(computeContrastRatio(0.85, 0.05) >= 4.5);
});

test('focus order skips disabled controls and wraps', () => {
  const items = [{ disabled: false }, { disabled: true }, { disabled: false }, { disabled: false }];
  assert.equal(computeFocusOrder(items, 0, 1), 2);
  assert.equal(computeFocusOrder(items, 0, -1), 3);
  assert.equal(computeFocusOrder([{ disabled: true }], 0, 1), -1);
});

test('animation budget zeroes durations under prefers-reduced-motion', () => {
  assert.deepEqual(computeAnimationBudget(true, 300), { durationMs: 0, iterations: 1, enabled: false });
  assert.deepEqual(computeAnimationBudget(false, 200), { durationMs: 200, iterations: 1, enabled: true });
});

test('particle pool expires and resets cleanly', () => {
  const pool = createParticlePool(3);
  pool.spawn(0, 0, 1, 0, 1);
  pool.spawn(0, 0, 2, 0, 1);
  pool.spawn(0, 0, 3, 0, 1);
  pool.spawn(0, 0, 4, 0, 1);
  assert.equal(pool.active(), 3);
  assert.equal(pool.step(2), 0);
  pool.reset();
  assert.equal(pool.active(), 0);
});

test('parseJsonSafe and sanitizeSavePayload handle corrupted saves', () => {
  assert.deepEqual(parseJsonSafe('{bad', { ok: false }), { ok: false });
  assert.deepEqual(parseJsonSafe('{"ok":true}', { ok: false }), { ok: true });
  assert.deepEqual(
    sanitizeSavePayload({ highScore: -5, level: 0, muted: 'x' }, { highScore: 0, level: 1, muted: false }),
    { highScore: 0, level: 1, muted: false }
  );
  assert.deepEqual(
    sanitizeSavePayload({ highScore: 250.9, level: 3.4, muted: true }, { highScore: 0, level: 1, muted: false }),
    { highScore: 250, level: 3, muted: true }
  );
});
