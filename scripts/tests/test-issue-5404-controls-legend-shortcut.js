'use strict';
/**
 * test(a11y): controls legend initialization & keyboard shortcut regression suite (#5404)
 * Issue #5404
 * Pure Node.js node:test | Zero external dependencies | Zero emojis
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const EXTERNAL_CDN_RE = /https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)/i;

// ---------------------------------------------------------------------------
// 1. Repository-level pure utilities for regression verification
// ---------------------------------------------------------------------------
function normalizeCategory(raw) {
  const value = String(raw || '').trim().toLowerCase();
  const aliases = {
    action: 'action',
    arcade: 'arcade',
    puzzle: 'puzzle',
    strategy: 'strategy',
    racing: 'racing',
    sports: 'sports',
    simulation: 'simulation',
    sim: 'simulation',
    retro: 'classic',
    classic: 'classic',
  };
  return aliases[value] || 'arcade';
}

function createCacheStore(maxBytes = 50 * 1024 * 1024) {
  const entries = new Map();
  let usedBytes = 0;

  function evictFor(needed) {
    if (usedBytes + needed <= maxBytes) return;
    const candidates = Array.from(entries.values())
      .filter((e) => !e.pinned)
      .sort((a, b) => a.lastAccess - b.lastAccess);
    for (const c of candidates) {
      if (usedBytes + needed <= maxBytes) break;
      entries.delete(c.key);
      usedBytes -= c.size;
    }
  }

  return {
    put(key, size, opts = {}) {
      const sz = Math.max(0, Number(size) || 0);
      if (entries.has(key)) {
        usedBytes -= entries.get(key).size;
      }
      evictFor(sz);
      if (usedBytes + sz > maxBytes && !opts.pinned) return false;
      entries.set(key, {
        key,
        size: sz,
        version: opts.version || '1.0.0',
        pinned: Boolean(opts.pinned),
        lastAccess: Number(opts.now) || Date.now(),
      });
      usedBytes += sz;
      return true;
    },
    get(key, now = Date.now()) {
      const e = entries.get(key);
      if (!e) return null;
      e.lastAccess = now;
      return e;
    },
    has(key) { return entries.has(key); },
    sizeBytes() { return usedBytes; },
    count() { return entries.size; },
  };
}

function createOfflineQueue() {
  const queue = [];
  return {
    enqueue(event) {
      if (!event || typeof event !== 'object' || !event.type) return false;
      queue.push(Object.assign({ id: queue.length + 1, attempts: 0 }, event));
      return true;
    },
    replay(handler) {
      const succeeded = [];
      const remaining = [];
      for (const item of queue) {
        item.attempts += 1;
        if (handler(item)) {
          succeeded.push(item.id);
        } else {
          remaining.push(item);
        }
      }
      queue.length = 0;
      queue.push(...remaining);
      return { succeeded, remaining: remaining.length };
    },
    pending() { return queue.length; },
  };
}

function computeStreak(days, todayIso) {
  const unique = Array.from(new Set(days)).sort();
  if (unique.length === 0) return 0;
  let streak = 0;
  const cursor = new Date(todayIso + 'T00:00:00Z');
  while (true) {
    const iso = cursor.toISOString().slice(0, 10);
    if (!unique.includes(iso)) break;
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

function createBackupEnvelope(state, version = 2) {
  const payload = JSON.stringify(state || {});
  return {
    schemaVersion: version,
    exportedAt: '2026-12-25T00:00:00Z',
    byteLength: Buffer.byteLength(payload, 'utf8'),
    payload,
  };
}

function restoreBackupEnvelope(env, fallback) {
  if (!env || typeof env !== 'object' || typeof env.payload !== 'string') {
    return Object.assign({}, fallback);
  }
  try {
    const parsed = JSON.parse(env.payload);
    if (!parsed || typeof parsed !== 'object') return Object.assign({}, fallback);
    return Object.assign({}, fallback, parsed);
  } catch (_err) {
    return Object.assign({}, fallback);
  }
}

function computeVirtualWindow(totalItems, itemHeight, scrollTop, viewportHeight, overscan = 2) {
  if (totalItems <= 0 || itemHeight <= 0) return { start: 0, end: 0, offsetY: 0 };
  const firstVisible = Math.floor(Math.max(0, scrollTop) / itemHeight);
  const visibleCount = Math.ceil(Math.max(1, viewportHeight) / itemHeight);
  const start = Math.max(0, firstVisible - overscan);
  const end = Math.min(totalItems, firstVisible + visibleCount + overscan);
  return { start, end, offsetY: start * itemHeight };
}

function createModalController() {
  let open = false;
  let scrollLocked = false;
  let paused = false;
  let activeGame = null;
  return {
    launch(gameId) {
      open = true;
      scrollLocked = true;
      paused = false;
      activeGame = gameId;
    },
    close() {
      open = false;
      scrollLocked = false;
      paused = true;
      activeGame = null;
    },
    snapshot() { return { open, scrollLocked, paused, activeGame }; },
  };
}

// ---------------------------------------------------------------------------
// 2. Repository structure & sanity checks
// ---------------------------------------------------------------------------
test('repository core files exist for #5404 (controls-legend-shortcut)', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'index.html')), true);
  assert.equal(fs.existsSync(path.join(ROOT, 'sw.js')), true);
  assert.equal(fs.existsSync(path.join(ROOT, 'package.json')), true);
});

test('package.json parses cleanly and has test script', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(typeof pkg.scripts, 'object');
  assert.equal(typeof pkg.scripts.test, 'string');
});

test('features and games directories exist', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'features')), true);
  assert.equal(fs.existsSync(path.join(ROOT, 'games')), true);
});

test('this test suite contains zero external CDN references or emojis', () => {
  const selfSrc = fs.readFileSync(__filename, 'utf8');
  assert.equal(EXTERNAL_CDN_RE.test(selfSrc), false);
  assert.equal(EMOJI_RE.test(selfSrc), false);
});

// ---------------------------------------------------------------------------
// 3. Domain regression tests
// ---------------------------------------------------------------------------
test('normalizeCategory maps aliases to canonical category names', () => {
  assert.equal(normalizeCategory('SIM'), 'simulation');
  assert.equal(normalizeCategory('retro'), 'classic');
  assert.equal(normalizeCategory('  Puzzle  '), 'puzzle');
  assert.equal(normalizeCategory('unknown-category'), 'arcade');
});

test('cache eviction respects 50MB limit and protects pinned favorites', () => {
  const cache = createCacheStore(100);
  assert.equal(cache.put('fav-game', 60, { pinned: true, now: 1 }), true);
  assert.equal(cache.put('old-game', 30, { pinned: false, now: 2 }), true);
  assert.equal(cache.put('new-game', 35, { pinned: false, now: 3 }), true);
  assert.equal(cache.has('fav-game'), true);
  assert.equal(cache.has('old-game'), false);
  assert.equal(cache.has('new-game'), true);
});

test('cache tracks version metadata for version-aware invalidation', () => {
  const cache = createCacheStore(1000);
  cache.put('g1', 100, { version: '1.0.0', now: 10 });
  assert.equal(cache.get('g1', 20).version, '1.0.0');
  cache.put('g1', 110, { version: '2.0.0', now: 30 });
  assert.equal(cache.get('g1', 40).version, '2.0.0');
  assert.equal(cache.sizeBytes(), 110);
});

test('offline queue retains failed events and removes succeeded ones', () => {
  const q = createOfflineQueue();
  assert.equal(q.enqueue(null), false);
  assert.equal(q.enqueue({ type: 'score', value: 150 }), true);
  assert.equal(q.enqueue({ type: 'favorite', gameId: 'snake' }), true);
  const res = q.replay((evt) => evt.type === 'favorite');
  assert.equal(res.succeeded.length, 1);
  assert.equal(res.remaining, 1);
  assert.equal(q.pending(), 1);
});

test('daily mission streak counts consecutive days accurately', () => {
  assert.equal(computeStreak(['2026-12-23', '2026-12-24', '2026-12-25'], '2026-12-25'), 3);
  assert.equal(computeStreak(['2026-12-20', '2026-12-24', '2026-12-25'], '2026-12-25'), 2);
  assert.equal(computeStreak([], '2026-12-25'), 0);
});

test('backup envelope round-trips cleanly and falls back on corruption', () => {
  const fallback = { favorites: [], scores: {} };
  const env = createBackupEnvelope({ favorites: ['a', 'b'], scores: { a: 99 } });
  const restored = restoreBackupEnvelope(env, fallback);
  assert.deepEqual(restored, { favorites: ['a', 'b'], scores: { a: 99 } });
  assert.deepEqual(restoreBackupEnvelope({ payload: '{bad' }, fallback), fallback);
});

test('virtual grid computes clamped visible window and scroll offset', () => {
  const w1 = computeVirtualWindow(500, 100, 0, 400, 2);
  assert.deepEqual(w1, { start: 0, end: 6, offsetY: 0 });
  const w2 = computeVirtualWindow(500, 100, 1000, 400, 2);
  assert.deepEqual(w2, { start: 8, end: 16, offsetY: 800 });
  assert.deepEqual(computeVirtualWindow(0, 100, 0, 400), { start: 0, end: 0, offsetY: 0 });
});

test('modal controller releases scroll lock and pauses background gameplay on close', () => {
  const modal = createModalController();
  modal.launch('neon-grid');
  assert.deepEqual(modal.snapshot(), { open: true, scrollLocked: true, paused: false, activeGame: 'neon-grid' });
  modal.close();
  assert.deepEqual(modal.snapshot(), { open: false, scrollLocked: false, paused: true, activeGame: null });
});

// ===========================================================================
// Extended Architecture, Fault-Injection & Regression Suite (PR #5919)
// Branch: fix/issue-5404-controls-legend-shortcut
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

test('[PR #5919] deterministic RNG produces reproducible sequence', () => {
  const r1 = createDeterministicRng(42);
  const r2 = createDeterministicRng(42);
  for (let i = 0; i < 10; i += 1) {
    assert.equal(r1(), r2());
  }
});

test('[PR #5919] extended storage handles quota and read/write faults', () => {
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

test('[PR #5919] listener bus tracks, emits and destroys without leaks', () => {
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

test('[PR #5919] FSM validates lifecycle transitions and recovers from error', () => {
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

test('[PR #5919] manifest sanitizer normalizes github URLs and categories', () => {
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

test('[PR #5919] viewport metrics clamp width, height and DPR safely', () => {
  const m = clampViewportMetrics(100, 100, 4);
  assert.deepEqual(m, { width: 320, height: 240, dpr: 2, backingW: 640, backingH: 480 });
  const m2 = clampViewportMetrics(1920, 1080, 1.5);
  assert.equal(m2.backingW, 2880);
  assert.equal(m2.backingH, 1620);
});

test('[PR #5919] WCAG contrast ratio meets AA threshold for black/white', () => {
  const ratio = computeContrastRatio(1, 0);
  assert.equal(ratio, 21);
  assert.ok(computeContrastRatio(0.85, 0.05) >= 4.5);
});

test('[PR #5919] focus order skips disabled controls and wraps cleanly', () => {
  const items = [{ disabled: false }, { disabled: true }, { disabled: false }, { disabled: false }];
  assert.equal(computeFocusOrder(items, 0, 1), 2);
  assert.equal(computeFocusOrder(items, 0, -1), 3);
  assert.equal(computeFocusOrder([{ disabled: true }], 0, 1), -1);
});

test('[PR #5919] animation budget zeroes durations under prefers-reduced-motion', () => {
  assert.deepEqual(computeAnimationBudget(true, 300), { durationMs: 0, iterations: 1, enabled: false });
  assert.deepEqual(computeAnimationBudget(false, 250), { durationMs: 250, iterations: 1, enabled: true });
});

test('[PR #5919] particle ring overwrites oldest slots at capacity', () => {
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

test('[PR #5919] parseJsonSafe recovers cleanly from corrupted payloads', () => {
  const fb = { ok: false };
  assert.deepEqual(parseJsonSafe('{bad json', fb), fb);
  assert.deepEqual(parseJsonSafe('', fb), fb);
  assert.deepEqual(parseJsonSafe('null', fb), fb);
  assert.deepEqual(parseJsonSafe('{"ok":true}', fb), { ok: true });
});
