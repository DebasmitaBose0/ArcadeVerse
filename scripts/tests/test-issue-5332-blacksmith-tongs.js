'use strict';
/**
 * HiDPI Canvas Pipeline, Fixed-Timestep Engine & Pooled Particle Suite
 * Issue #5332 - games/blacksmith-tongs_Babin123456
 * Pure Node.js node:test | Zero external dependencies | Zero emojis
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const TARGET_DIR = path.join(ROOT, 'games/blacksmith-tongs_Babin123456');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const EXTERNAL_CDN_RE = /https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)/i;

// ---------------------------------------------------------------------------
// 1. HiDPI Canvas Scaling Pipeline
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// 2. Fixed-Timestep Accumulator Engine (60 Hz default, spiral-of-death guard)
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// 3. Zero-Allocation Pooled Particle System
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// 4. Offscreen Layer Dirty-Flag Cache
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Static & contract tests for blacksmith-tongs
// ---------------------------------------------------------------------------
test('target game directory exists for blacksmith-tongs', () => {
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

// ---------------------------------------------------------------------------
// HiDPI pipeline tests
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Fixed-timestep loop tests
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Pooled particle system tests
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Offscreen layer caching tests
// ---------------------------------------------------------------------------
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
