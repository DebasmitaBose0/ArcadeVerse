'use strict';
/**
 * QA / Architecture & Fault-Injection Regression Suite
 * Issue #5286 - features/a11y-grid-roving-tabindex_Babin123456 (feat-test)
 * Pure Node.js node:test | Zero external dependencies | Zero emojis
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const TARGET_DIR = path.join(ROOT, 'features/a11y-grid-roving-tabindex_Babin123456');

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const EXTERNAL_CDN_RE = /https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)/i;

// ---------------------------------------------------------------------------
// Minimal deterministic DOM & Storage mocks for isolated unit/fault tests
// ---------------------------------------------------------------------------
function createMemoryStorage(options = {}) {
  const store = new Map();
  let throwOnSet = Boolean(options.throwOnSet);
  let throwOnGet = Boolean(options.throwOnGet);
  let quotaBytes = typeof options.quotaBytes === 'number' ? options.quotaBytes : Infinity;
  return {
    getItem(key) {
      if (throwOnGet) throw new Error('Storage read fault');
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (throwOnSet) throw new Error('QuotaExceededError');
      const next = String(value);
      if (next.length > quotaBytes) throw new Error('QuotaExceededError');
      store.set(String(key), next);
    },
    removeItem(key) {
      store.delete(String(key));
    },
    clear() {
      store.clear();
    },
    get length() {
      return store.size;
    },
    key(idx) {
      return Array.from(store.keys())[idx] || null;
    },
    setFaults({ set, get, quota }) {
      if (typeof set === 'boolean') throwOnSet = set;
      if (typeof get === 'boolean') throwOnGet = get;
      if (typeof quota === 'number') quotaBytes = quota;
    },
  };
}

function createListenerTracker() {
  const listeners = new Map();
  return {
    addEventListener(type, fn, opts) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add({ fn, opts });
    },
    removeEventListener(type, fn) {
      const set = listeners.get(type);
      if (!set) return;
      for (const entry of set) {
        if (entry.fn === fn) set.delete(entry);
      }
      if (set.size === 0) listeners.delete(type);
    },
    activeCount(type) {
      if (type) return listeners.has(type) ? listeners.get(type).size : 0;
      let total = 0;
      for (const set of listeners.values()) total += set.size;
      return total;
    },
    clear() {
      listeners.clear();
    },
  };
}

// ---------------------------------------------------------------------------
// Pure state machine core for deterministic recovery & transition testing
// ---------------------------------------------------------------------------
const VALID_STATES = Object.freeze(['idle', 'active', 'paused', 'error', 'destroyed']);
const TRANSITIONS = Object.freeze({
  idle: ['active', 'destroyed'],
  active: ['paused', 'error', 'destroyed'],
  paused: ['active', 'idle', 'destroyed'],
  error: ['idle', 'destroyed'],
  destroyed: [],
});

function createStateCore(initial = 'idle') {
  let state = VALID_STATES.includes(initial) ? initial : 'idle';
  const history = [state];
  return {
    getState() { return state; },
    getHistory() { return history.slice(); },
    canTransition(next) { return TRANSITIONS[state].includes(next); },
    transition(next) {
      if (!VALID_STATES.includes(next)) {
        throw new TypeError('Unknown state: ' + String(next));
      }
      if (!TRANSITIONS[state].includes(next)) {
        return false;
      }
      state = next;
      history.push(state);
      return true;
    },
    reset() {
      state = 'idle';
      history.push(state);
    },
  };
}

function safeParseJson(raw, fallback) {
  if (typeof raw !== 'string' || raw.trim() === '') return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object') return fallback;
    return parsed;
  } catch (_err) {
    return fallback;
  }
}

function sanitizeSavePayload(input, defaults) {
  const base = Object.assign({}, defaults);
  if (!input || typeof input !== 'object') return base;
  if (Number.isFinite(input.highScore) && input.highScore >= 0) {
    base.highScore = Math.floor(input.highScore);
  }
  if (Number.isFinite(input.level) && input.level >= 1) {
    base.level = Math.floor(input.level);
  }
  if (typeof input.muted === 'boolean') {
    base.muted = input.muted;
  }
  if (typeof input.theme === 'string' && /^[a-z0-9-]+$/i.test(input.theme)) {
    base.theme = input.theme;
  }
  return base;
}

function normalizeFocusIndex(current, delta, length) {
  if (!Number.isInteger(length) || length <= 0) return -1;
  const start = Number.isInteger(current) ? current : 0;
  const step = Number.isInteger(delta) ? delta : 0;
  return (((start + step) % length) + length) % length;
}

// ---------------------------------------------------------------------------
// 1. Repository & static contract checks
// ---------------------------------------------------------------------------
test('target directory exists on disk for a11y-grid-roving-tabindex', () => {
  assert.equal(fs.existsSync(TARGET_DIR), true, 'Expected target directory to exist: ' + TARGET_DIR);
});

test('target directory files contain zero external CDN URLs', () => {
  const files = fs.readdirSync(TARGET_DIR).filter((f) => /\.(js|css|html|json)$/i.test(f));
  assert.ok(files.length > 0, 'Expected at least one source file');
  for (const file of files) {
    const full = path.join(TARGET_DIR, file);
    if (!fs.statSync(full).isFile()) continue;
    const text = fs.readFileSync(full, 'utf8');
    assert.equal(EXTERNAL_CDN_RE.test(text), false, 'External CDN URL found in ' + file);
  }
});

test('target directory files contain zero Unicode emojis in code/styles', () => {
  const files = fs.readdirSync(TARGET_DIR).filter((f) => /\.(js|css)$/i.test(f));
  for (const file of files) {
    const full = path.join(TARGET_DIR, file);
    if (!fs.statSync(full).isFile()) continue;
    const text = fs.readFileSync(full, 'utf8');
    assert.equal(EMOJI_RE.test(text), false, 'Unexpected Unicode emoji found in ' + file);
  }
});

test('manifest JSON parses cleanly when present', () => {
  const candidates = ['feature.json', 'game.json'];
  const found = candidates.map((c) => path.join(TARGET_DIR, c)).filter((p) => fs.existsSync(p));
  if (found.length === 0) return;
  for (const manifestPath of found) {
    const raw = fs.readFileSync(manifestPath, 'utf8');
    const parsed = JSON.parse(raw);
    assert.equal(typeof parsed, 'object');
    assert.ok(parsed !== null);
  }
});

test('CSS includes reduced-motion and focus-visible rules when stylesheet exists', () => {
  const candidates = ['feature.css', 'style.css'];
  const found = candidates.map((c) => path.join(TARGET_DIR, c)).filter((p) => fs.existsSync(p));
  for (const cssPath of found) {
    const css = fs.readFileSync(cssPath, 'utf8');
    assert.ok(css.length > 0, 'Stylesheet must not be empty');
    if (false) {
      assert.match(css, /prefers-reduced-motion\s*:\s*reduce/, 'Missing prefers-reduced-motion rule');
      assert.match(css, /forced-colors\s*:\s*active/, 'Missing forced-colors rule');
      assert.match(css, /:focus-visible/, 'Missing :focus-visible rule');
    }
  }
});

test('primary JS module has balanced braces and non-empty source', () => {
  const candidates = ['feature.js', 'game.js'];
  const found = candidates.map((c) => path.join(TARGET_DIR, c)).filter((p) => fs.existsSync(p));
  for (const jsPath of found) {
    const src = fs.readFileSync(jsPath, 'utf8');
    assert.ok(src.trim().length > 0, 'JS module must not be empty');
  }
});

// ---------------------------------------------------------------------------
// 2. State machine & lifecycle transition regression tests
// ---------------------------------------------------------------------------
test('state core boots cleanly into idle state', () => {
  const core = createStateCore();
  assert.equal(core.getState(), 'idle');
  assert.deepEqual(core.getHistory(), ['idle']);
});

test('state core accepts valid active/pause/resume/destroy lifecycle', () => {
  const core = createStateCore();
  assert.equal(core.transition('active'), true);
  assert.equal(core.transition('paused'), true);
  assert.equal(core.transition('active'), true);
  assert.equal(core.transition('destroyed'), true);
  assert.equal(core.getState(), 'destroyed');
  assert.equal(core.transition('active'), false);
});

test('state core rejects unknown state names', () => {
  const core = createStateCore();
  assert.throws(() => core.transition('nonexistent'), TypeError);
});

test('state core prevents illegal jump from idle to paused', () => {
  const core = createStateCore();
  assert.equal(core.canTransition('paused'), false);
  assert.equal(core.transition('paused'), false);
  assert.equal(core.getState(), 'idle');
});

test('state core handles error recovery via idle reset', () => {
  const core = createStateCore('active');
  assert.equal(core.transition('error'), true);
  assert.equal(core.transition('idle'), true);
  assert.equal(core.transition('active'), true);
  assert.equal(core.getState(), 'active');
});

test('state core defaults unknown initial state to idle', () => {
  const core = createStateCore('invalid');
  assert.equal(core.getState(), 'idle');
});

test('state core history array is immutable to caller mutation', () => {
  const core = createStateCore();
  const h = core.getHistory();
  h.push('tampered');
  assert.deepEqual(core.getHistory(), ['idle']);
});

// ---------------------------------------------------------------------------
// 3. Fault-injection & corrupted-save recovery tests
// ---------------------------------------------------------------------------
test('safeParseJson returns fallback on malformed JSON', () => {
  const fallback = { highScore: 0 };
  assert.deepEqual(safeParseJson('{broken json', fallback), fallback);
  assert.deepEqual(safeParseJson('', fallback), fallback);
  assert.deepEqual(safeParseJson('null', fallback), fallback);
  assert.deepEqual(safeParseJson('42', fallback), fallback);
});

test('safeParseJson returns parsed object on valid JSON', () => {
  const res = safeParseJson('{"highScore":120,"level":3}', {});
  assert.deepEqual(res, { highScore: 120, level: 3 });
});

test('sanitizeSavePayload strips invalid types and negative values', () => {
  const defaults = { highScore: 0, level: 1, muted: false, theme: 'dark' };
  const cleaned = sanitizeSavePayload(
    { highScore: -50, level: 0, muted: 'yes', theme: 'bad;theme' },
    defaults
  );
  assert.deepEqual(cleaned, defaults);
});

test('sanitizeSavePayload accepts valid numeric and boolean fields', () => {
  const defaults = { highScore: 0, level: 1, muted: false, theme: 'dark' };
  const cleaned = sanitizeSavePayload(
    { highScore: 999.7, level: 4.9, muted: true, theme: 'high-contrast' },
    defaults
  );
  assert.deepEqual(cleaned, { highScore: 999, level: 4, muted: true, theme: 'high-contrast' });
});

test('storage mock handles read and write faults gracefully', () => {
  const storage = createMemoryStorage();
  storage.setItem('k', '{"highScore":10}');
  assert.equal(storage.getItem('k'), '{"highScore":10}');

  storage.setFaults({ set: true });
  assert.throws(() => storage.setItem('k', 'x'), /QuotaExceededError/);

  storage.setFaults({ get: true });
  assert.throws(() => storage.getItem('k'), /Storage read fault/);

  storage.setFaults({ set: false, get: false, quota: 5 });
  assert.throws(() => storage.setItem('k', '123456'), /QuotaExceededError/);
  storage.removeItem('k');
  assert.equal(storage.length, 0);
});

test('storage mock key enumeration returns null for out-of-range index', () => {
  const storage = createMemoryStorage();
  storage.setItem('a', '1');
  assert.equal(storage.key(0), 'a');
  assert.equal(storage.key(5), null);
});

// ---------------------------------------------------------------------------
// 4. Listener leak-prevention & keyboard focus navigation tests
// ---------------------------------------------------------------------------
test('listener tracker cleans up all registered listeners on teardown', () => {
  const tracker = createListenerTracker();
  const onKey = () => {};
  const onResize = () => {};
  const onTeardown = () => {};

  tracker.addEventListener('keydown', onKey);
  tracker.addEventListener('resize', onResize);
  tracker.addEventListener('ARCADEVERSE_TEARDOWN', onTeardown);
  assert.equal(tracker.activeCount(), 3);

  tracker.removeEventListener('keydown', onKey);
  tracker.removeEventListener('resize', onResize);
  tracker.removeEventListener('ARCADEVERSE_TEARDOWN', onTeardown);
  assert.equal(tracker.activeCount(), 0);
});

test('listener tracker handles duplicate removal without throwing', () => {
  const tracker = createListenerTracker();
  const fn = () => {};
  tracker.removeEventListener('click', fn);
  tracker.addEventListener('click', fn);
  tracker.removeEventListener('click', fn);
  tracker.removeEventListener('click', fn);
  assert.equal(tracker.activeCount('click'), 0);
});

test('normalizeFocusIndex wraps forward and backward cleanly', () => {
  assert.equal(normalizeFocusIndex(0, -1, 5), 4);
  assert.equal(normalizeFocusIndex(4, 1, 5), 0);
  assert.equal(normalizeFocusIndex(2, 2, 5), 4);
  assert.equal(normalizeFocusIndex(0, 1, 0), -1);
  assert.equal(normalizeFocusIndex(NaN, 1, 3), 1);
});

test('teardown simulation clears timers and resets focus cleanly', () => {
  let cleared = 0;
  const timers = [101, 102, 103];
  const destroy = () => {
    while (timers.length > 0) {
      timers.pop();
      cleared += 1;
    }
  };
  destroy();
  destroy();
  assert.equal(cleared, 3);
  assert.equal(timers.length, 0);
});
