'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mod = require('./feature.js');

const DIR = __dirname;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const CDN_RE = /https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)/i;

test('achievement-medallion-vault feature.json is valid', () => {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, 'feature.json'), 'utf8'));
  assert.equal(m.id, 'achievement-medallion-vault_Babin123456');
  assert.equal(m.author, 'Babin Bid');
  assert.equal(m.github, 'Babin123456');
});

test('achievement-medallion-vault createState toggles, increments and resets cleanly', () => {
  const st = mod.createState();
  assert.equal(st.get().open, true);
  assert.equal(st.toggle(), false);
  assert.equal(st.increment(), 1);
  assert.deepEqual({ open: st.reset().open, count: st.get().count }, { open: true, count: 0 });
});

test('achievement-medallion-vault files contain zero external CDNs or Unicode emojis', () => {
  for (const file of ['feature.json', 'feature.html', 'feature.css', 'feature.js', 'test.js']) {
    const txt = fs.readFileSync(path.join(DIR, file), 'utf8');
    assert.equal(CDN_RE.test(txt), false, 'CDN found in ' + file);
    assert.equal(EMOJI_RE.test(txt), false, 'Emoji found in ' + file);
  }
});

test('achievement-medallion-vault feature.css includes reduced-motion, forced-colors and focus-visible', () => {
  const css = fs.readFileSync(path.join(DIR, 'feature.css'), 'utf8');
  assert.match(css, /prefers-reduced-motion\s*:\s*reduce/);
  assert.match(css, /forced-colors\s*:\s*active/);
  assert.match(css, /:focus-visible/);
});
