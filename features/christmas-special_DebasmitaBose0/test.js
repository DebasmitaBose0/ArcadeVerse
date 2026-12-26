const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const xmas = require('./feature.js');

function createMemoryStorage(initial = {}) {
  const store = Object.assign({}, initial);
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    _dump: store
  };
}

test('auto-activates on December 25 and resets to default after December 25', () => {
  const dec24 = new Date(2026, 11, 24, 23, 59, 0);
  const dec25 = new Date(2026, 11, 25, 12, 30, 0);
  const dec26 = new Date(2026, 11, 26, 0, 0, 1);
  const jan15 = new Date(2027, 0, 15, 10, 0, 0);

  assert.equal(xmas.isChristmasDay(dec24), false);
  assert.equal(xmas.isChristmasDay(dec25), true);
  assert.equal(xmas.isChristmasDay(dec26), false);

  const emptyStorage = createMemoryStorage();
  assert.equal(xmas.shouldBeActive({ now: dec24, storage: emptyStorage, search: '' }), false);
  assert.equal(xmas.shouldBeActive({ now: dec25, storage: emptyStorage, search: '' }), true);
  assert.equal(xmas.shouldBeActive({ now: dec26, storage: emptyStorage, search: '' }), false);
  assert.equal(xmas.shouldBeActive({ now: jan15, storage: emptyStorage, search: '' }), false);
});

test('supports optional off-season activation, Dec 25 dismiss, and query overrides', () => {
  const dec25 = new Date(2026, 11, 25, 14, 0, 0);
  const jan10 = new Date(2027, 0, 10, 14, 0, 0);

  // Dismissed only for Dec 25 2026 does not suppress Dec 25 2027
  const dismissed2026 = createMemoryStorage({ [xmas.STORAGE_DISMISSED_KEY]: '2026-12-25' });
  assert.equal(xmas.shouldBeActive({ now: dec25, storage: dismissed2026, search: '' }), false);
  assert.equal(xmas.shouldBeActive({ now: new Date(2027, 11, 25), storage: dismissed2026, search: '' }), true);

  // Manual Theme Studio opt-in works any other day
  const manualStorage = createMemoryStorage({ [xmas.STORAGE_MANUAL_KEY]: 'true' });
  assert.equal(xmas.shouldBeActive({ now: jan10, storage: manualStorage, search: '' }), true);

  // URL query overrides
  assert.equal(xmas.shouldBeActive({ now: jan10, storage: createMemoryStorage(), search: '?seasonal=christmas' }), true);
  assert.equal(xmas.shouldBeActive({ now: dec25, storage: createMemoryStorage(), search: '?seasonal=off' }), false);
});

test('synthesizes Web Audio jingle bells melody cleanly and respects mute', () => {
  const createdOscillators = [];
  const createdGains = [];
  let closedCount = 0;

  class MockAudioContext {
    constructor() {
      this.currentTime = 0;
      this.state = 'running';
      this.destination = { node: 'dest' };
    }
    resume() { return Promise.resolve(); }
    close() { closedCount += 1; return Promise.resolve(); }
    createGain() {
      const node = {
        gain: {
          setValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {}
        },
        connect: () => {}
      };
      createdGains.push(node);
      return node;
    }
    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: { setValueAtTime: () => {} },
        connect: () => {},
        start: () => {},
        stop: () => {}
      };
      createdOscillators.push(osc);
      return osc;
    }
  }

  const prevWindow = global.window;
  const prevStorage = global.localStorage;
  try {
    global.window = { AudioContext: MockAudioContext };
    global.localStorage = createMemoryStorage({ [xmas.STORAGE_CHIME_MUTE_KEY]: 'false' });

    assert.equal(xmas.playBellChime(true), true);
    assert.equal(createdOscillators.length, 12); // 4 chime notes * 3 partials each

    assert.equal(xmas.playJingleBellsMelody(true), true);
    assert.ok(createdOscillators.length > 80); // 26 notes * 3 partials + 12

    // Muted storage suppresses chimes cleanly
    global.localStorage = createMemoryStorage({ [xmas.STORAGE_CHIME_MUTE_KEY]: 'true' });
    assert.equal(xmas.playBellChime(true), false);

    xmas.destroy();
    assert.equal(closedCount, 1);
  } finally {
    global.window = prevWindow;
    global.localStorage = prevStorage;
  }
});

test('CSS braces balanced, zero Unicode emojis, and Theme Studio / navbar integration present', () => {
  const dir = __dirname;
  const css = fs.readFileSync(path.join(dir, 'feature.css'), 'utf8');
  const js = fs.readFileSync(path.join(dir, 'feature.js'), 'utf8');
  const jsonTxt = fs.readFileSync(path.join(dir, 'feature.json'), 'utf8');
  const selfTxt = fs.readFileSync(__filename, 'utf8');

  const cleanCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const opens = (cleanCss.match(/\{/g) || []).length;
  const closes = (cleanCss.match(/\}/g) || []).length;
  assert.equal(opens, closes, 'feature.css braces must be balanced');
  assert.ok(cleanCss.includes('prefers-reduced-motion: reduce'));
  assert.ok(cleanCss.includes('a11y-reduced-motion'));

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const cdnRe = /https?:\/\/(?:cdn|unpkg|cdnjs|fonts\.)/i;
  for (const [label, src] of [['feature.css', css], ['feature.js', js], ['feature.json', jsonTxt], ['test.js', selfTxt]]) {
    assert.equal(emojiRe.test(src), false, `No Unicode emojis in ${label}`);
    assert.equal(cdnRe.test(src), false, `No external CDNs in ${label}`);
  }

  const root = path.resolve(__dirname, '../..');
  const navbarJs = fs.readFileSync(path.join(root, 'assets/js/navbar.js'), 'utf8');
  const studioJs = fs.readFileSync(path.join(root, 'assets/js/theme-studio.js'), 'utf8');
  assert.ok(navbarJs.includes('isChristmasSeasonalActiveNow'));
  assert.ok(navbarJs.includes('data-seasonal'));
  assert.ok(studioJs.includes('studio-christmas-activate-btn'));
  assert.ok(studioJs.includes('christmas_special'));

  // Regression guards for fixed SVG bulb transform origin, 3D card transparency, and modal hiding
  assert.ok(css.includes('transform-box: fill-box'), 'SVG bulbs must keep transform-box: fill-box to avoid coordinate origin jump glitch');
  assert.ok(css.includes('html[data-seasonal="christmas"] .game-card-front'), 'Christmas styles must target .game-card-front without breaking 3D flip');
  assert.ok(css.includes('html.av-xmas-modal-open'), 'Modal suppression class must hide festive overlays when modals open');
});

test('activate/deactivate lifecycle swaps data-prev-theme, injects decorations, and cleans up DOM cleanly', () => {
  const createdById = new Map();
  const attrs = { 'data-theme': 'light' };
  const classes = new Set();
  const listeners = [];

  function makeEl(tag) {
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      innerHTML: '',
      textContent: '',
      style: { removeProperty: () => {} },
      children: [],
      attributes: {},
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: () => {},
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => { el.attributes[k] = String(v); },
      getAttribute: (k) => (k in el.attributes ? el.attributes[k] : null),
      hasAttribute: (k) => k in el.attributes,
      removeAttribute: (k) => { delete el.attributes[k]; },
      appendChild: (child) => {
        if (child && child.id) createdById.set(child.id, child);
        el.children.push(child);
        return child;
      },
      insertBefore: (child) => {
        if (child && child.id) createdById.set(child.id, child);
        el.children.unshift(child);
        return child;
      },
      removeChild: (child) => {
        if (child && child.id) createdById.delete(child.id);
      },
      addEventListener: (t, fn) => listeners.push({ target: el, t, fn }),
      removeEventListener: () => {},
      getContext: () => ({
        setTransform: () => {},
        clearRect: () => {},
        beginPath: () => {},
        arc: () => {},
        fill: () => {},
        createRadialGradient: () => ({ addColorStop: () => {} })
      })
    };
    el.parentNode = el;
    return el;
  }

  const rootEl = {
    style: { removeProperty: () => {} },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c)
    },
    setAttribute: (k, v) => { attrs[k] = String(v); },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    hasAttribute: (k) => k in attrs,
    removeAttribute: (k) => { delete attrs[k]; }
  };

  const prevDoc = global.document;
  const prevWin = global.window;
  const prevStorage = global.localStorage;
  try {
    const head = makeEl('head');
    const body = makeEl('body');
    const hero = makeEl('div');
    global.localStorage = createMemoryStorage();
    global.document = {
      documentElement: rootEl,
      head,
      body,
      hidden: true,
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => createdById.get(id) || null,
      querySelector: (sel) => (sel === '.hero-content' ? hero : null),
      addEventListener: () => {},
      removeEventListener: () => {}
    };
    global.window = {
      innerWidth: 1280,
      innerHeight: 800,
      devicePixelRatio: 1,
      CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
      dispatchEvent: () => true,
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {},
      addEventListener: () => {},
      removeEventListener: () => {}
    };

    xmas.activate(true);
    assert.equal(xmas.isActive(), true);
    assert.equal(attrs['data-seasonal'], 'christmas');
    assert.equal(attrs['data-prev-theme'], 'light');
    assert.equal(attrs['data-theme'], 'dark');
    assert.equal(classes.has('theme-christmas-special'), true);
    assert.ok(createdById.has('av-christmas-snow-canvas'));
    assert.ok(createdById.has('av-christmas-garland'));
    assert.ok(createdById.has('av-christmas-santa-stage'));
    assert.ok(createdById.has('av-christmas-santa-flyby'));
    assert.ok(createdById.has('av-christmas-tree-btn'));
    assert.ok(createdById.has('av-christmas-hero-ribbon'));
    assert.ok(createdById.has('av-christmas-controls'));

    xmas.deactivate(true);
    assert.equal(xmas.isActive(), false);
    assert.equal(attrs['data-seasonal'], undefined);
    assert.equal(attrs['data-theme'], 'light');
    assert.equal(attrs['data-prev-theme'], undefined);
    assert.equal(createdById.has('av-christmas-snow-canvas'), false);
    assert.equal(createdById.has('av-christmas-santa-stage'), false);
    assert.equal(createdById.has('av-christmas-controls'), false);
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.localStorage = prevStorage;
  }
});
