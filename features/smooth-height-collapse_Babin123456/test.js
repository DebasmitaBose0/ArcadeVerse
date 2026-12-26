'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mod = require('./feature.js');

const DIR = __dirname;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const CDN_RE = /https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)/i;

test('smooth-height-collapse feature.json is valid', () => {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, 'feature.json'), 'utf8'));
  assert.equal(m.id, 'smooth-height-collapse_Babin123456');
});

test('smooth-height-collapse createState toggles, increments and resets', () => {
  const st = mod.createState();
  assert.equal(st.toggle(), false);
  assert.equal(st.increment(), 1);
  assert.deepEqual(st.reset(), { open: true, count: 0 });
});

test('smooth-height-collapse contains zero external CDNs or Unicode emojis', () => {
  for (const file of ['feature.json', 'feature.html', 'feature.css', 'feature.js', 'test.js']) {
    const txt = fs.readFileSync(path.join(DIR, file), 'utf8');
    assert.equal(CDN_RE.test(txt), false);
    assert.equal(EMOJI_RE.test(txt), false);
  }
});
