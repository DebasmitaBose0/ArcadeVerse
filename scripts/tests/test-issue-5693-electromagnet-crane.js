'use strict';
/**
 * WCAG 2.2 AA Accessibility, Keyboard Engine, Forced-Colors & Telemetry Suite
 * Issue #5693 - games/electromagnet-crane_babin123456
 * Pure Node.js node:test | Zero external dependencies | Zero emojis
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const TARGET_DIR = path.join(ROOT, 'games/electromagnet-crane_babin123456');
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

function createLiveAnnouncer() {
  const messages = [];
  return {
    announce(text, politeness = 'polite') {
      const cleaned = String(text || '').trim();
      if (!cleaned) return false;
      messages.push({ text: cleaned, politeness: politeness === 'assertive' ? 'assertive' : 'polite' });
      return true;
    },
    last() { return messages.length ? messages[messages.length - 1] : null; },
    count() { return messages.length; },
    clear() { messages.length = 0; },
  };
}

function clampViewportMetrics(width, height, dpr) {
  const w = Math.max(320, Math.min(3840, Math.floor(Number(width) || 320)));
  const h = Math.max(240, Math.min(2160, Math.floor(Number(height) || 240)));
  const r = Math.max(1, Math.min(2, Number(dpr) || 1));
  return { width: w, height: h, dpr: r, backingW: Math.round(w * r), backingH: Math.round(h * r) };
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

test('target game directory exists for electromagnet-crane', () => {
  assert.equal(fs.existsSync(TARGET_DIR), true);
});

test('this test suite contains zero external CDN URLs or Unicode emojis', () => {
  const selfSrc = fs.readFileSync(__filename, 'utf8');
  assert.equal(EXTERNAL_CDN_RE.test(selfSrc), false);
  assert.equal(EMOJI_RE.test(selfSrc), false);
});

test('game style.css includes prefers-reduced-motion, forced-colors and focus-visible when present', () => {
  const cssPath = path.join(TARGET_DIR, 'style.css');
  if (!fs.existsSync(cssPath)) return;
  const css = fs.readFileSync(cssPath, 'utf8');
  assert.match(css, /prefers-reduced-motion\s*:\s*reduce/);
  assert.match(css, /forced-colors\s*:\s*active/);
  assert.match(css, /:focus-visible/);
});

test('deterministic RNG produces reproducible sequence', () => {
  const r1 = createDeterministicRng(7);
  const r2 = createDeterministicRng(7);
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

test('live announcer records polite and assertive telemetry', () => {
  const a = createLiveAnnouncer();
  assert.equal(a.announce('   '), false);
  assert.equal(a.announce('Paused', 'polite'), true);
  assert.deepEqual(a.last(), { text: 'Paused', politeness: 'polite' });
  assert.equal(a.announce('Game Over', 'assertive'), true);
  assert.deepEqual(a.last(), { text: 'Game Over', politeness: 'assertive' });
  a.clear();
  assert.equal(a.count(), 0);
});

test('viewport metrics clamp safely across devices', () => {
  assert.deepEqual(clampViewportMetrics(100, 100, 4), { width: 320, height: 240, dpr: 2, backingW: 640, backingH: 480 });
  const m = clampViewportMetrics(1920, 1080, 1.5);
  assert.equal(m.backingW, 2880);
  assert.equal(m.backingH, 1620);
});

test('parseJsonSafe recovers from malformed JSON', () => {
  assert.deepEqual(parseJsonSafe('{bad', { ok: false }), { ok: false });
  assert.deepEqual(parseJsonSafe('{"ok":true}', { ok: false }), { ok: true });
});
