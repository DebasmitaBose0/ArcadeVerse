const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const m = require('../assets/js/thumbnail-hero-morph.js');

test('module exports core helpers', () => {
  assert.equal(typeof m, 'object');
  assert.equal(typeof m.calculateFlipKeyframes, 'function');
  assert.equal(typeof m.isZeroAreaRect, 'function');
  assert.equal(typeof m.isReducedMotion, 'function');
  assert.equal(typeof m.calculateClippedBorderRadius, 'function');
});

test('normalizeRect handles zero and missing input', () => {
  const r = m.normalizeRect(null);
  assert.equal(r.width, 0);
  assert.equal(r.height, 0);
  assert.equal(m.isZeroAreaRect(r), true);
});

test('zero-area rects are guarded', () => {
  assert.equal(m.isZeroAreaRect({ width: 0, height: 10 }), true);
  assert.equal(m.isZeroAreaRect({ width: 10, height: 0 }), true);
  assert.equal(m.isZeroAreaRect({ left: 0, top: 0, right: 0, bottom: 10 }), true);
  assert.equal(m.isZeroAreaRect({ width: 10, height: 10 }), false);
  assert.equal(m.isValidRect({ width: 10, height: 10 }), true);
});

test('offscreen origins are detected', () => {
  assert.equal(m.isOffscreenOrigin({ left: -5, top: 10, width: 10, height: 10 }, { width: 100, height: 100 }), true);
  assert.equal(m.isOffscreenOrigin({ left: 10, top: 10, width: 10, height: 10 }, { width: 100, height: 100 }), false);
  assert.equal(m.guardOffscreenOrigin({ left: 10, top: 10, width: 10, height: 10 }, { width: 100, height: 100 }), true);
});

test('reduced motion guards safe window/document/localStorage', () => {
  assert.equal(m.isReducedMotion(null, null, null), false);
  assert.equal(m.isReducedMotion({ matchMedia: () => ({ matches: true }) }, null, null), true);
  const doc = { documentElement: { classList: { contains: (c) => c === 'a11y-reduced-motion' } }, body: { classList: { contains: () => false } } };
  assert.equal(m.isReducedMotion(null, doc, null), true);
});

test('clipped border radius is bounded by rect size', () => {
  assert.equal(m.calculateClippedBorderRadius({ width: 100, height: 40 }), 20);
  assert.equal(m.clipBorderRadius(100, { width: 40, height: 40 }), 20);
  assert.equal(m.calculateClippedBorderRadius({ width: 0, height: 0 }), 0);
});

test('FLIP keyframes handle valid rects', () => {
  const kf = m.calculateFlipKeyframes(
    { left: 10, top: 20, width: 50, height: 40 },
    { left: 100, top: 200, width: 200, height: 120 }
  );
  assert.equal(kf.valid, true);
  assert.ok(Array.isArray(kf.keyframes));
  assert.equal(kf.keyframes.length, 2);
  assert.ok(typeof kf.duration === 'number');
});

test('FLIP keyframes guard zero-area rects', () => {
  const kf = m.calculateFlipKeyframes({ width: 0, height: 10 }, { width: 10, height: 10 });
  assert.equal(kf.valid, false);
  assert.equal(kf.duration, 0);
});

test('reduced motion yields instant transition', () => {
  const kf = m.calculateFlipKeyframes(
    { left: 10, top: 20, width: 50, height: 40 },
    { left: 100, top: 200, width: 200, height: 120 },
    { window: { matchMedia: () => ({ matches: true }) } }
  );
  assert.equal(kf.reducedMotion, true);
  assert.equal(kf.duration, 0);
});

test('aria and keyboard helpers', () => {
  const attrs = m.getAriaAttributes(false, true);
  assert.equal(attrs['aria-expanded'], 'false');
  assert.equal(attrs['aria-haspopup'], 'dialog');
  const ev = { key: 'Enter' };
  assert.equal(m.handleKeydown(ev, { expanded: false }), 'expand');
  const ev2 = { key: 'Escape' };
  assert.equal(m.handleKeydown(ev2, { expanded: true }), 'collapse');
});

test('animator instance works', () => {
  const anim = m.createMorphAnimator({});
  const kf = anim.morph({ left: 0, top: 0, width: 10, height: 10 }, { left: 5, top: 5, width: 20, height: 20 });
  assert.ok(kf);
  assert.equal(anim.getState().expanded, true);
  anim.reverse();
  assert.equal(anim.getState().expanded, false);
  anim.destroy();
});

test('zero Unicode emojis in JS, CSS, and test files', () => {
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const files = [
    path.join(__dirname, '../assets/js/thumbnail-hero-morph.js'),
    path.join(__dirname, '../assets/css/thumbnail-hero-morph.css'),
    __filename
  ];
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    assert.equal(emojiRe.test(content), false, 'Emoji found in ' + f);
  }
});
