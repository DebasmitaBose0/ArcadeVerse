'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const m = require('../assets/js/smooth-collapse-animator.js');

test('module exports core helpers', () => {
  assert.equal(typeof m, 'object');
  assert.equal(typeof m.measureHeight, 'function');
  assert.equal(typeof m.lockHeight, 'function');
  assert.equal(typeof m.clearHeight, 'function');
  assert.equal(typeof m.calculateTransition, 'function');
  assert.equal(typeof m.isReducedMotion, 'function');
  assert.equal(typeof m.getAriaAttributes, 'function');
  assert.equal(typeof m.handleKeydown, 'function');
  assert.equal(typeof m.createAnimator, 'function');
});

test('measureHeight handles numbers, strings, elements, and invalid input', () => {
  assert.equal(m.measureHeight(42), 42);
  assert.equal(m.measureHeight('12.5'), 12.5);
  assert.equal(m.measureHeight(null), 0);
  assert.equal(m.measureHeight({ scrollHeight: 70, clientHeight: 38 }), 70);
  assert.equal(m.measureHeight({ height: 18 }), 18);
  assert.equal(m.measureHeight({}), 0);
});

test('lockHeight and clearHeight manage inline styles safely', () => {
  const el = { style: {}, scrollHeight: 90 };
  assert.equal(m.lockHeight(el, 90), 90);
  assert.equal(el.style.height, '90px');

  m.clearHeight(el);
  assert.equal(el.style.height, '');
});

test('calculateTransition respects reduced motion and boundaries', () => {
  const t1 = m.calculateTransition(100, 0, { duration: 300 });
  assert.equal(t1.fromHeight, 100);
  assert.equal(t1.toHeight, 0);
  assert.equal(t1.collapsed, true);
  assert.equal(t1.duration, 300);

  const reduced = m.calculateTransition(100, 0, { window: { matchMedia: () => ({ matches: true }) }, duration: 300 });
  assert.equal(reduced.reducedMotion, true);
  assert.equal(reduced.duration, 0);

  const invalid = m.calculateTransition(NaN, -5, {});
  assert.equal(invalid.fromHeight, 0);
  assert.equal(invalid.toHeight, 0);
});

test('reduced motion guards safe window, document, and localStorage', () => {
  assert.equal(m.isReducedMotion(null, null, null), false);
  assert.equal(m.isReducedMotion({ matchMedia: () => ({ matches: true }) }, null, null), true);
  const doc = { documentElement: { classList: { contains: (c) => c === 'a11y-reduced-motion' } }, body: { classList: { contains: () => false } } };
  assert.equal(m.isReducedMotion(null, doc, null), true);
  const storage = { getItem: (k) => (k === 'arcade-reduced-motion' ? 'true' : null) };
  assert.equal(m.isReducedMotion(null, null, storage), true);
});

test('aria and keyboard helpers', () => {
  const attrs = m.getAriaAttributes(false, 'panel-1');
  assert.equal(attrs['aria-expanded'], 'false');
  assert.equal(attrs['aria-controls'], 'panel-1');
  const ev = { key: 'Enter' };
  assert.equal(m.handleKeydown(ev, { expanded: false }), 'expand');
  const ev2 = { key: 'Escape' };
  assert.equal(m.handleKeydown(ev2, { expanded: true }), 'collapse');
});

test('animator instance works', () => {
  const el = { style: {}, scrollHeight: 120 };
  const anim = m.createAnimator(el, { duration: 200 });
  const kf = anim.collapse();
  assert.ok(kf);
  assert.equal(anim.getState().expanded, false);
  anim.expand();
  assert.equal(anim.getState().expanded, true);
  anim.destroy();
});

test('constructor can be instantiated', () => {
  const el = { style: {}, scrollHeight: 80 };
  const instance = new m.ArcadeSmoothCollapseAnimator(el, { duration: 150 });
  assert.ok(instance);
  assert.equal(typeof instance.collapse, 'function');
});

test('zero Unicode emojis in JS, CSS, and test files', () => {
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const files = [
    path.join(__dirname, '../assets/js/smooth-collapse-animator.js'),
    path.join(__dirname, '../assets/css/smooth-collapse-animator.css'),
    __filename
  ];
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    assert.equal(emojiRe.test(content), false, 'Emoji found in ' + f);
  }
});
