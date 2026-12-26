'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const preloader = require('./feature.js');

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function flush() {
  return new Promise(resolve => setImmediate(resolve));
}

test('progress counts settled resources and distinguishes a failed resource', async () => {
  const logo = deferred();
  const font = deferred();
  const progress = [];
  const outcomes = [];
  const timeline = preloader.createTimeline([() => logo.promise, () => font.promise], {
    onProgress: state => progress.push(state),
    onStop: state => outcomes.push(state)
  });
  assert.equal(timeline.start(), true);
  assert.equal(timeline.start(), false);
  font.reject(new Error('network unavailable'));
  await flush();
  assert.deepEqual(progress.map(item => item.settled), [0, 1]);
  assert.equal(timeline.getState().unavailable, 1);
  logo.resolve();
  await flush();
  assert.deepEqual(outcomes, [{ phase: 'finished', settled: 2, total: 2, unavailable: 1, reason: 'complete' }]);
});

test('Skip aborts pending work and ignores its late completion', async () => {
  const pending = deferred();
  let signal;
  let stopped = 0;
  const timeline = preloader.createTimeline([abortSignal => {
    signal = abortSignal;
    return pending.promise;
  }], { onStop: () => stopped++ });
  timeline.start();
  await flush();
  timeline.stop('skipped');
  assert.equal(signal.aborted, true);
  pending.resolve();
  await flush();
  timeline.stop();
  assert.equal(stopped, 1);
  assert.equal(timeline.getState().settled, 0);
  assert.equal(timeline.getState().reason, 'skipped');
});

test('the deadline releases the intro even when a request never settles', async () => {
  const stopped = deferred();
  const timeline = preloader.createTimeline([() => new Promise(() => {})], {
    timeout: 10,
    onStop: stopped.resolve
  });
  timeline.start();
  assert.equal((await stopped.promise).reason, 'timeout');
});

test('an empty timeline completes immediately', () => {
  const timeline = preloader.createTimeline([]);
  timeline.start();
  assert.equal(timeline.getState().reason, 'complete');
});

test('a synchronous loader failure still advances the timeline', async () => {
  const stopped = deferred();
  const timeline = preloader.createTimeline([() => { throw new Error('missing image'); }], {
    onStop: stopped.resolve
  });
  timeline.start();
  const result = await stopped.promise;
  assert.equal(result.reason, 'complete');
  assert.equal(result.unavailable, 1);
});

class Control extends EventTarget {}

function createWindow({ reduced = false, stored = null } = {}) {
  const window = new EventTarget();
  const document = new EventTarget();
  const motion = new EventTarget();
  const progress = new Control();
  const status = new Control();
  const skip = new Control();
  const preference = new Control();
  const elements = new Map([
    ['progress', progress],
    ['.av-boot-status', status],
    ['[data-av-boot-skip]', skip],
    ['[data-av-boot-preference]', preference]
  ]);
  let mounted = false;
  let focused = false;
  let observer;
  const view = new Control();
  view.setAttribute = () => {};
  view.querySelector = selector => elements.get(selector);
  view.contains = element => [...elements.values()].includes(element);
  view.remove = () => { mounted = false; };
  document.documentElement = { classList: { contains: () => false } };
  document.body = {
    classList: { contains: () => false },
    appendChild: child => {
      assert.equal(child, view);
      mounted = true;
    }
  };
  document.readyState = 'loading';
  document.baseURI = 'https://local.example/';
  document.hidden = false;
  document.activeElement = null;
  document.createElement = () => view;
  document.querySelector = () => ({ focus: ({ preventScroll }) => { focused = preventScroll; } });
  window.document = document;
  window.Image = Control;
  Control.prototype.removeAttribute = () => {};
  window.MutationObserver = class {
    constructor(callback) { observer = callback; }
    observe() {}
    disconnect() { observer = null; }
  };
  motion.matches = reduced;
  window.matchMedia = () => motion;
  let value = stored;
  window.localStorage = {
    getItem: () => value,
    setItem: (_, next) => { value = next; },
    removeItem: () => { value = null; }
  };
  return { window, motion, progress, status, skip, preference, active: () => mounted, focused: () => focused, observed: () => observer };
}

test('storage preference can be set and removed and survives read failures', () => {
  const { window } = createWindow();
  assert.equal(preloader.readPreference(window), false);
  assert.equal(preloader.writePreference(window, true), true);
  assert.equal(preloader.readPreference(window), true);
  assert.equal(preloader.writePreference(window, false), true);
  assert.equal(preloader.readPreference(window), false);
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });
  assert.equal(preloader.readPreference(window), false);
  assert.equal(preloader.writePreference(window, true), false);
});

test('saved opt-out and OS reduced motion both bypass mounting', () => {
  for (const config of [{ stored: 'true' }, { reduced: true }]) {
    const view = createWindow(config);
    assert.equal(preloader.init(view.window), null);
    assert.equal(view.active(), false);
  }
});

test('mount attaches real controls, persists preference, and restores focus when skipped', async () => {
  const view = createWindow();
  const instance = preloader.init(view.window);
  assert.equal(view.active(), true);
  assert.equal(preloader.init(view.window), instance);
  assert.equal(view.progress.max, 2);
  assert.equal(typeof view.observed(), 'function');
  view.preference.checked = true;
  view.preference.dispatchEvent(new Event('change'));
  assert.equal(preloader.readPreference(view.window), true);
  view.window.document.activeElement = view.skip;
  view.skip.dispatchEvent(new Event('click'));
  assert.equal(instance.getState().reason, 'skipped');
  assert.equal(view.active(), false);
  assert.equal(view.focused(), true);
  assert.equal(view.observed(), null);
  assert.equal(preloader.init(view.window), instance);
  await flush();
  assert.equal(view.progress.value, 0);
});

test('manifest and scoped styles match the hub startup contract', () => {
  const meta = require('./feature.json');
  assert.equal(meta.title, 'Arcade Boot Preloader');
  assert.equal(meta.target, 'hub');
  assert.equal(meta.category, 'UI');
  assert.equal(meta.enabled, true);
  assert.equal(meta.autoload, true);
  const css = readFileSync(path.join(__dirname, 'feature.css'), 'utf8');
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /forced-colors:\s*active/);
  assert.match(css, /var\(--bg-surface,/);
  assert.match(css, /:focus-visible/);
});
