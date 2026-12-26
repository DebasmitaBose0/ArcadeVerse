/**
 * ArcadeVerse Christmas Special Theme, Canvas Snowballs, Vector Graphics & Web Audio Jingle Bells
 * - Automatically activates across the entire site specifically on December 25th (local calendar date).
 * - Resets back to the website's default theme automatically after December 25th unless explicitly
 *   toggled from Theme Studio as an optional holiday theme.
 * - Strictly zero external CDNs and zero Unicode emojis.
 */

(function (root, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory();
  } else {
    const api = factory();
    root.ArcadeChristmas = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_MANUAL_KEY = 'arcadeverse_christmas_manual';
  const STORAGE_DISMISSED_KEY = 'arcadeverse_christmas_dismissed_date';
  const STORAGE_CHIME_MUTE_KEY = 'arcadeverse_christmas_chime_muted';
  const STORAGE_WELCOME_CHIME_SESSION = 'arcadeverse_christmas_welcomed';

  const CHRISTMAS_PALETTE = {
    id: 'christmas_special',
    name: 'Christmas Special',
    bgMain: '#051410',
    bgCard: '#0c2219',
    accentPrimary: '#fbbf24',
    accentSecondary: '#e11d48',
    textPrimary: '#f8fafc'
  };

  function getDateKey(now) {
    const d = now instanceof Date ? now : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function isChristmasDay(now) {
    const d = now instanceof Date ? now : new Date();
    return d.getMonth() === 11 && d.getDate() === 25;
  }

  function safeStorageGet(storage, key) {
    if (!storage) return null;
    try {
      return storage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(storage, key, val) {
    if (!storage) return;
    try {
      storage.setItem(key, val);
    } catch (_) {}
  }

  function safeStorageRemove(storage, key) {
    if (!storage) return;
    try {
      storage.removeItem(key);
    } catch (_) {}
  }

  function getSeasonalQueryParam(search) {
    try {
      const params = new URLSearchParams(search || '');
      return (params.get('seasonal') || '').toLowerCase();
    } catch (_) {
      return '';
    }
  }

  /**
   * Determines whether the Christmas theme should currently be active.
   * Dec 25 auto-enables unless explicitly dismissed for that date;
   * non-Dec 25 resets to default unless explicitly enabled manually in Theme Studio or ?seasonal=christmas.
   */
  function shouldBeActive(opts) {
    const o = opts || {};
    const now = o.now instanceof Date ? o.now : new Date();
    const search = typeof o.search === 'string'
      ? o.search
      : (typeof window !== 'undefined' && window.location ? window.location.search : '');
    const storage = o.storage !== undefined
      ? o.storage
      : (typeof localStorage !== 'undefined' ? localStorage : null);

    const seasonalParam = getSeasonalQueryParam(search);
    if (seasonalParam === 'off' || seasonalParam === 'none' || seasonalParam === 'default') {
      return false;
    }
    if (seasonalParam === 'christmas') {
      return true;
    }

    if (isChristmasDay(now)) {
      const dismissedDate = safeStorageGet(storage, STORAGE_DISMISSED_KEY);
      return dismissedDate !== getDateKey(now);
    }

    return safeStorageGet(storage, STORAGE_MANUAL_KEY) === 'true';
  }

  function unmuteAllChimes() {
    const st = typeof localStorage !== 'undefined' ? localStorage : null;
    safeStorageSet(st, STORAGE_CHIME_MUTE_KEY, 'false');
    safeStorageSet(st, 'arcadeverse_muted', 'false');
    try {
      if (typeof window !== 'undefined' && window.soundEngine && typeof window.soundEngine.setMuted === 'function') {
        window.soundEngine.setMuted(false);
      }
    } catch (_) {}
  }

  function isChimeMuted(storage) {
    const st = storage !== undefined
      ? storage
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    if (safeStorageGet(st, STORAGE_CHIME_MUTE_KEY) === 'true') return true;
    if (safeStorageGet(st, STORAGE_CHIME_MUTE_KEY) === 'false') return false;
    if (safeStorageGet(st, 'arcadeverse_muted') === 'true') return true;
    return false;
  }

  function prefersReducedMotion() {
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList.contains('a11y-reduced-motion')) {
      return true;
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  }

  // Note frequencies in Hz for the Jingle Bells Carol chorus & sleigh chimes
  const NOTE_HZ = {
    C4: 261.63,
    D4: 293.66,
    E4: 329.63,
    F4: 349.23,
    G4: 392.00,
    C5: 523.25,
    D5: 587.33,
    E5: 659.25,
    F5: 698.46,
    G5: 783.99,
    A5: 880.00,
    B5: 987.77,
    C6: 1046.50,
    D6: 1174.66,
    G6: 1567.98
  };

  // Full 2-phrase "Jingle Bells" Carol Chorus (note, duration in beats, optional harmony note)
  const JINGLE_BELLS_MELODY = [
    ['E5', 0.5, 'C4'], ['E5', 0.5], ['E5', 1.0, 'G4'],
    ['E5', 0.5, 'C4'], ['E5', 0.5], ['E5', 1.0, 'G4'],
    ['E5', 0.5, 'C4'], ['G5', 0.5], ['C5', 0.75, 'E4'], ['D5', 0.25], ['E5', 1.5, 'C4'],
    ['F5', 0.5, 'F4'], ['F5', 0.5], ['F5', 0.75], ['F5', 0.25],
    ['F5', 0.5, 'C4'], ['E5', 0.5], ['E5', 0.5], ['E5', 0.25], ['E5', 0.25],
    ['E5', 0.5, 'G4'], ['D5', 0.5], ['D5', 0.5], ['E5', 0.5], ['D5', 1.0, 'G4'], ['G5', 1.0, 'G4'],
    ['E5', 0.5, 'C4'], ['E5', 0.5], ['E5', 1.0, 'G4'],
    ['E5', 0.5, 'C4'], ['E5', 0.5], ['E5', 1.0, 'G4'],
    ['E5', 0.5, 'C4'], ['G5', 0.5], ['C5', 0.75, 'E4'], ['D5', 0.25], ['E5', 1.5, 'C4'],
    ['F5', 0.5, 'F4'], ['F5', 0.5], ['F5', 0.75], ['F5', 0.25],
    ['F5', 0.5, 'C4'], ['E5', 0.5], ['E5', 0.5], ['E5', 0.25], ['E5', 0.25],
    ['G5', 0.5, 'G4'], ['G5', 0.5], ['F5', 0.5], ['D5', 0.5], ['C5', 1.75, 'C4']
  ];

  // Runtime state
  const state = {
    active: false,
    paused: false,
    rafId: null,
    resumeTick: null,
    audioCtx: null,
    activeOscillators: [],
    unlocked: false,
    listeners: [],
    observers: [],
    teardownBound: false
  };

  function hasUserGesture() {
    if (state.unlocked) return true;
    if (typeof navigator !== 'undefined' && navigator.userActivation) {
      return Boolean(navigator.userActivation.hasBeenActive);
    }
    return false;
  }

  function ensureAudioContext(forceFromClick) {
    if (forceFromClick) state.unlocked = true;
    if (!hasUserGesture()) return null;
    if (typeof window === 'undefined') return null;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!state.audioCtx) {
      try {
        state.audioCtx = new AudioCtx();
      } catch (_) {
        state.audioCtx = null;
        return null;
      }
    }

    if (state.audioCtx && state.audioCtx.state === 'suspended' && typeof state.audioCtx.resume === 'function') {
      try {
        state.audioCtx.resume().catch(function () {});
      } catch (_) {}
    }
    return state.audioCtx;
  }

  function stopActiveCarol() {
    while (state.activeOscillators.length > 0) {
      const osc = state.activeOscillators.pop();
      try { osc.stop(); } catch (_) {}
    }
  }

  function withRunningAudioContext(forceFromClick, scheduleFn) {
    const ctx = ensureAudioContext(Boolean(forceFromClick));
    if (!ctx) return false;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        ctx.resume().then(function () {
          scheduleFn(ctx);
        }).catch(function () {});
        return true;
      } catch (_) {
        scheduleFn(ctx);
        return true;
      }
    }
    scheduleFn(ctx);
    return true;
  }

  /**
   * Synthesizes a single metallic sleigh / tubular bell tone using pure Web Audio oscillators.
   */
  function strikeBellNote(ctx, freq, startOffset, durationSec, gainLevel) {
    if (!ctx || !freq) return;
    const t0 = (ctx.currentTime || 0) + (startOffset || 0);
    const dur = Math.max(0.2, durationSec || 0.5);
    const vol = Math.min(0.34, Math.max(0.04, gainLevel || 0.2));

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    master.connect(ctx.destination);

    // Fundamental + bell overtone partials (2.0x harmonic + 2.76x bell partial)
    const partials = [
      { mult: 1.0, type: 'sine', amp: 1.0 },
      { mult: 2.0, type: 'triangle', amp: 0.45 },
      { mult: 2.76, type: 'sine', amp: 0.24 }
    ];

    partials.forEach(function (part) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = part.type;
      osc.frequency.setValueAtTime(freq * part.mult, t0);
      g.gain.setValueAtTime(part.amp, t0);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
      state.activeOscillators.push(osc);
    });
  }

  function playBellChime(forceFromClick) {
    if (isChimeMuted()) return false;
    return withRunningAudioContext(Boolean(forceFromClick), function (ctx) {
      const chimeNotes = [NOTE_HZ.G5, NOTE_HZ.B5, NOTE_HZ.D6, NOTE_HZ.G6];
      chimeNotes.forEach(function (hz, idx) {
        strikeBellNote(ctx, hz, idx * 0.09, 0.65, 0.2);
      });
    });
  }

  function playJingleBellsMelody(forceFromClick) {
    if (isChimeMuted()) return false;
    return withRunningAudioContext(Boolean(forceFromClick), function (ctx) {
      stopActiveCarol();
      const secPerBeat = 60 / 168;
      let cursor = 0.03;
      JINGLE_BELLS_MELODY.forEach(function (triple) {
        const hz = NOTE_HZ[triple[0]];
        const beats = triple[1];
        const bassHz = triple[2] ? NOTE_HZ[triple[2]] : 0;
        const noteDur = beats * secPerBeat;
        strikeBellNote(ctx, hz, cursor, Math.max(0.35, noteDur * 1.25), 0.22);
        if (bassHz) {
          strikeBellNote(ctx, bassHz, cursor, Math.max(0.45, noteDur * 1.4), 0.08);
        }
        cursor += noteDur;
      });
    });
  }

  function closeAudioContext() {
    stopActiveCarol();
    if (state.audioCtx) {
      try {
        if (typeof state.audioCtx.close === 'function') {
          state.audioCtx.close().catch(function () {});
        }
      } catch (_) {}
      state.audioCtx = null;
    }
  }

  function createGarlandMarkup() {
    const lights = [];
    const colors = ['#fbbf24', '#ef4444', '#10b981', '#38bdf8', '#f59e0b'];
    const animCls = ['av-xmas-bulb-a', 'av-xmas-bulb-b', 'av-xmas-bulb-c'];
    for (let i = 0; i <= 24; i++) {
      const x = (i / 24) * 1200;
      const sag = Math.sin((i % 4) * (Math.PI / 4)) * 12;
      const y = 14 + sag;
      const col = colors[i % colors.length];
      const cls = animCls[i % animCls.length];
      lights.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="${col}" class="${cls}" />`);
      if (i % 3 === 1) {
        const bx = x;
        const by = y + 11;
        lights.push(
          `<g class="av-xmas-ornament">` +
          `<line x1="${bx}" y1="${y}" x2="${bx}" y2="${by - 5}" stroke="#fbbf24" stroke-width="1.2" />` +
          `<rect x="${(bx - 2.2).toFixed(1)}" y="${(by - 6).toFixed(1)}" width="4.4" height="3" rx="0.8" fill="#fbbf24" />` +
          `<circle cx="${bx}" cy="${by}" r="5.5" fill="${colors[(i + 1) % colors.length]}" stroke="rgba(255,255,255,0.45)" stroke-width="0.9" />` +
          `</g>`
        );
      } else if (i % 6 === 3) {
        const sx = x;
        const sy = y + 12;
        lights.push(
          `<polygon points="${sx},${sy - 6} ${sx + 2},${sy - 1.5} ${sx + 6},${sy - 1.5} ${sx + 2.8},${sy + 1.5} ${sx + 4},${sy + 6} ${sx},${sy + 3.2} ${sx - 4},${sy + 6} ${sx - 2.8},${sy + 1.5} ${sx - 6},${sy - 1.5} ${sx - 2},${sy - 1.5}" fill="#fde047" class="${cls}" />`
        );
      }
    }
    return `
      <svg class="av-xmas-garland-svg" viewBox="0 0 1200 50" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        <path d="M0,10 Q150,32 300,10 T600,10 T900,10 T1200,10" fill="none" stroke="#065f46" stroke-width="6" stroke-linecap="round" />
        <path d="M0,10 Q150,32 300,10 T600,10 T900,10 T1200,10" fill="none" stroke="#10b981" stroke-width="2" stroke-dasharray="6 10" opacity="0.6" />
        ${lights.join('')}
      </svg>
    `;
  }

  function createBellButtonSvg() {
    return `
      <svg width="34" height="34" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M10 14 Q24 4 38 14" fill="none" stroke="#059669" stroke-width="4" stroke-linecap="round" />
        <circle cx="24" cy="11" r="4" fill="#e11d48" />
        <g transform="rotate(-14 20 26)">
          <path d="M14 20 C14 14 26 14 26 20 L28 31 L12 31 Z" fill="#fbbf24" stroke="#b45309" stroke-width="1.5" />
          <circle cx="20" cy="33" r="2.5" fill="#d97706" />
        </g>
        <g transform="rotate(14 28 26)">
          <path d="M22 20 C22 14 34 14 34 20 L36 31 L20 31 Z" fill="#fde047" stroke="#b45309" stroke-width="1.5" />
          <circle cx="28" cy="33" r="2.5" fill="#d97706" />
        </g>
      </svg>
    `;
  }

  function createSantaSvg() {
    return `
      <svg viewBox="0 0 280 76" width="280" height="76" aria-hidden="true">
        <g fill="#fbbf24" opacity="0.9">
          <polygon points="16,42 18,46 22,47 18,49 16,53 14,49 10,47 14,46" />
          <polygon points="44,34 45.5,37 49,38 45.5,39.5 44,43 42.5,39.5 39,38 42.5,37" />
          <polygon points="74,48 75.5,51 79,52 75.5,53.5 74,57 72.5,53.5 69,52 72.5,51" />
        </g>
        <!-- Sleigh Body -->
        <path d="M36 52 C42 62 84 62 96 50 L92 38 L78 38 L72 48 L48 48 L44 36 L34 36 Z" fill="#be123c" stroke="#fbbf24" stroke-width="1.8" />
        <path d="M30 62 Q66 68 102 58" fill="none" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round" />
        <!-- Gift Sack -->
        <circle cx="54" cy="40" r="8" fill="#059669" stroke="#fbbf24" stroke-width="1.2" />
        <!-- Santa Silhouette -->
        <circle cx="72" cy="32" r="6" fill="#fecaca" />
        <path d="M64 46 C64 38 80 38 80 46 Z" fill="#e11d48" />
        <path d="M66 35 Q72 42 78 35 Z" fill="#ffffff" />
        <path d="M66 28 L73 19 L79 28 Z" fill="#e11d48" />
        <circle cx="73" cy="18" r="2.4" fill="#ffffff" />
        <!-- Reins -->
        <path d="M92 43 Q138 48 186 42" fill="none" stroke="#fbbf24" stroke-width="1.1" stroke-dasharray="3 2" />
        <!-- Reindeer Pair -->
        <g transform="translate(178,24)">
          <ellipse cx="24" cy="22" rx="14" ry="7" fill="#92400e" />
          <circle cx="38" cy="14" r="5" fill="#92400e" />
          <path d="M36 10 L33 3 M36 7 L31 6 M40 10 L43 3 M40 7 L45 6" stroke="#fde68a" stroke-width="1.4" stroke-linecap="round" />
          <path d="M14 27 L10 38 M20 27 L18 38 M30 27 L34 38 M34 27 L40 38" stroke="#78350f" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="43.5" cy="14.5" r="2.3" fill="#ef4444" />
        </g>
        <g transform="translate(226,20)">
          <ellipse cx="22" cy="22" rx="13" ry="6.5" fill="#b45309" />
          <circle cx="35" cy="14" r="4.8" fill="#b45309" />
          <path d="M33 10 L30 3 M37 10 L40 3" stroke="#fde68a" stroke-width="1.4" stroke-linecap="round" />
          <path d="M12 27 L8 37 M18 27 L16 37 M28 27 L32 37 M32 27 L38 37" stroke="#92400e" stroke-width="2" stroke-linecap="round" />
          <circle cx="40.5" cy="14.5" r="2.8" fill="#f43f5e" />
        </g>
      </svg>
    `;
  }

  function createTreeSvg() {
    return `
      <svg class="av-xmas-tree-svg" viewBox="0 0 110 138" aria-hidden="true">
        <defs>
          <linearGradient id="avXmasTreePine" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#10b981" />
            <stop offset="100%" stop-color="#064e3b" />
          </linearGradient>
        </defs>
        <!-- Star on Top -->
        <polygon class="av-xmas-tree-star" points="55,4 58.5,12 67,12.5 60.5,18 62.5,26.5 55,22 47.5,26.5 49.5,18 43,12.5 51.5,12" fill="#fde047" stroke="#f59e0b" stroke-width="1" />
        <!-- Tree Tiers -->
        <polygon points="55,18 33,48 77,48" fill="url(#avXmasTreePine)" stroke="#34d399" stroke-width="1" />
        <polygon points="55,36 25,74 85,74" fill="url(#avXmasTreePine)" stroke="#34d399" stroke-width="1" />
        <polygon points="55,56 16,104 94,104" fill="url(#avXmasTreePine)" stroke="#34d399" stroke-width="1" />
        <!-- Trunk -->
        <rect x="47" y="104" width="16" height="16" rx="2" fill="#78350f" />
        <!-- Ornaments & Lights -->
        <circle cx="48" cy="40" r="3.4" fill="#ef4444" class="av-xmas-bulb-a" />
        <circle cx="63" cy="42" r="3.4" fill="#fbbf24" class="av-xmas-bulb-b" />
        <circle cx="40" cy="64" r="3.8" fill="#38bdf8" class="av-xmas-bulb-c" />
        <circle cx="56" cy="60" r="3.8" fill="#fbbf24" class="av-xmas-bulb-a" />
        <circle cx="71" cy="66" r="3.8" fill="#ef4444" class="av-xmas-bulb-b" />
        <circle cx="34" cy="92" r="4.2" fill="#fbbf24" class="av-xmas-bulb-c" />
        <circle cx="52" cy="86" r="4.2" fill="#f43f5e" class="av-xmas-bulb-a" />
        <circle cx="69" cy="94" r="4.2" fill="#38bdf8" class="av-xmas-bulb-b" />
        <circle cx="80" cy="88" r="3.6" fill="#fbbf24" class="av-xmas-bulb-c" />
        <!-- Gifts under Tree -->
        <rect x="18" y="110" width="22" height="18" rx="2" fill="#be123c" stroke="#fbbf24" stroke-width="1.2" />
        <line x1="29" y1="110" x2="29" y2="128" stroke="#fbbf24" stroke-width="2" />
        <rect x="68" y="112" width="22" height="16" rx="2" fill="#0284c7" stroke="#e0f2fe" stroke-width="1.2" />
        <line x1="79" y1="112" x2="79" y2="128" stroke="#e0f2fe" stroke-width="2" />
      </svg>
    `;
  }

  /**
   * Pre-renders reusable offscreen sprites so snow animation does zero per-frame gradient allocations.
   */
  function createParticleSprites(mainCtx) {
    if (!mainCtx || typeof mainCtx.drawImage !== 'function' || typeof document === 'undefined') {
      return null;
    }
    try {
      const snowball = document.createElement('canvas');
      snowball.width = 24;
      snowball.height = 24;
      const sbCtx = snowball.getContext && snowball.getContext('2d');
      if (!sbCtx) return null;
      const sbGrad = sbCtx.createRadialGradient(9, 9, 1, 12, 12, 11);
      sbGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      sbGrad.addColorStop(0.65, 'rgba(224, 242, 254, 0.72)');
      sbGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
      sbCtx.fillStyle = sbGrad;
      sbCtx.beginPath();
      sbCtx.arc(12, 12, 11, 0, Math.PI * 2);
      sbCtx.fill();

      const flake = document.createElement('canvas');
      flake.width = 12;
      flake.height = 12;
      const flCtx = flake.getContext && flake.getContext('2d');
      if (flCtx) {
        flCtx.fillStyle = '#ffffff';
        flCtx.beginPath();
        flCtx.arc(6, 6, 4.5, 0, Math.PI * 2);
        flCtx.fill();
      }

      const star = document.createElement('canvas');
      star.width = 12;
      star.height = 12;
      const stCtx = star.getContext && star.getContext('2d');
      if (stCtx) {
        stCtx.fillStyle = '#fde047';
        stCtx.beginPath();
        stCtx.arc(6, 6, 4.5, 0, Math.PI * 2);
        stCtx.fill();
      }

      return { snowball, flake, star };
    } catch (_) {
      return null;
    }
  }

  function startSnowCanvas(canvas) {
    if (!canvas || typeof window === 'undefined') return;
    let ctx = null;
    try {
      ctx = canvas.getContext('2d');
    } catch (_) {
      return;
    }
    if (!ctx) return;

    const sprites = createParticleSprites(ctx);
    let viewW = Math.max(320, window.innerWidth || 1280);
    let viewH = Math.max(240, window.innerHeight || 800);
    let resizeRaf = null;

    function syncSize(force) {
      const nextW = Math.max(320, window.innerWidth || 1280);
      const nextH = Math.max(240, window.innerHeight || 800);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const targetPxW = Math.floor(nextW * dpr);
      const targetPxH = Math.floor(nextH * dpr);
      // Ignore sub-4px height churn (mobile browser chrome bar collapsing on scroll)
      if (!force && Math.abs(targetPxW - (canvas.width || 0)) <= 4 && Math.abs(targetPxH - (canvas.height || 0)) <= 80) {
        return;
      }
      viewW = nextW;
      viewH = nextH;
      canvas.width = targetPxW;
      canvas.height = targetPxH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    syncSize(true);

    const onResize = function () {
      if (resizeRaf || typeof window.requestAnimationFrame !== 'function') return;
      resizeRaf = window.requestAnimationFrame(function () {
        resizeRaf = null;
        syncSize(false);
      });
    };
    window.addEventListener('resize', onResize, { passive: true });
    state.listeners.push({ target: window, type: 'resize', fn: onResize });

    const particles = [];
    const totalFlakes = 44;
    const totalSnowballs = 10;
    const totalStars = 12;

    for (let i = 0; i < totalFlakes + totalSnowballs + totalStars; i++) {
      const isSnowball = i >= totalFlakes && i < totalFlakes + totalSnowballs;
      const isStar = i >= totalFlakes + totalSnowballs;
      particles.push({
        kind: isStar ? 'star' : (isSnowball ? 'snowball' : 'flake'),
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        r: isSnowball ? (5 + Math.random() * 4.2) : (isStar ? (2 + Math.random() * 1.8) : (1.2 + Math.random() * 2.2)),
        vy: isSnowball ? (1.1 + Math.random() * 0.9) : (isStar ? (0.35 + Math.random() * 0.4) : (0.6 + Math.random() * 0.85)),
        vx: (Math.random() - 0.5) * 0.5,
        phase: Math.random() * Math.PI * 2,
        alpha: isSnowball ? (0.62 + Math.random() * 0.25) : (0.42 + Math.random() * 0.42)
      });
    }

    function drawFrame(reduced, dtScale) {
      ctx.clearRect(0, 0, viewW, viewH);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reduced) {
          p.phase += 0.025 * dtScale;
          p.x += (p.vx + Math.sin(p.phase) * 0.35) * dtScale;
          p.y += p.vy * dtScale;
          if (p.y > viewH + 16) {
            p.y = -14;
            p.x = Math.random() * viewW;
          }
          if (p.x > viewW + 16) p.x = -12;
          if (p.x < -16) p.x = viewW + 12;
        }

        if (sprites) {
          if (p.kind === 'snowball') {
            ctx.globalAlpha = p.alpha;
            const d = p.r * 2.1;
            ctx.drawImage(sprites.snowball, p.x - p.r, p.y - p.r, d, d);
          } else if (p.kind === 'star') {
            ctx.globalAlpha = reduced ? 0.72 : (0.42 + 0.5 * Math.abs(Math.sin(p.phase * 1.4)));
            const d = p.r * 2.4;
            ctx.drawImage(sprites.star, p.x - p.r, p.y - p.r, d, d);
          } else {
            ctx.globalAlpha = p.alpha;
            const d = p.r * 2.2;
            ctx.drawImage(sprites.flake, p.x - p.r, p.y - p.r, d, d);
          }
        } else if (p.kind === 'snowball') {
          const grad = ctx.createRadialGradient(p.x - p.r * 0.25, p.y - p.r * 0.25, 1, p.x, p.y, p.r);
          grad.addColorStop(0, `rgba(255, 255, 255, ${p.alpha})`);
          grad.addColorStop(0.65, `rgba(224, 242, 254, ${p.alpha * 0.72})`);
          grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'star') {
          const pulse = reduced ? 0.75 : (0.45 + 0.5 * Math.abs(Math.sin(p.phase * 1.4)));
          ctx.fillStyle = `rgba(253, 224, 71, ${pulse})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (sprites) ctx.globalAlpha = 1;
    }

    let lastTs = 0;
    function tick(ts) {
      if (!state.active || state.paused || document.hidden || prefersReducedMotion()) {
        if (!state.paused && state.active && prefersReducedMotion()) {
          drawFrame(true, 1);
        }
        state.rafId = null;
        return;
      }
      const now = typeof ts === 'number' ? ts : Date.now();
      const dtScale = lastTs ? Math.min(Math.max((now - lastTs) / 16.667, 0.5), 2.5) : 1;
      lastTs = now;
      drawFrame(false, dtScale);
      state.rafId = window.requestAnimationFrame(tick);
    }

    state.resumeTick = function () {
      if (!state.active || state.paused || document.hidden || prefersReducedMotion() || state.rafId) return;
      lastTs = 0;
      state.rafId = window.requestAnimationFrame(tick);
    };

    const onVis = function () {
      if (!document.hidden) state.resumeTick();
    };
    document.addEventListener('visibilitychange', onVis);
    state.listeners.push({ target: document, type: 'visibilitychange', fn: onVis });

    tick(0);
  }

  function updateControlsUI() {
    const chimeBtn = document.getElementById('av-christmas-chime-btn');
    if (chimeBtn) {
      const muted = isChimeMuted();
      chimeBtn.classList.toggle('is-muted', muted);
      chimeBtn.classList.toggle('is-active', !muted);
      chimeBtn.setAttribute('aria-pressed', muted ? 'false' : 'true');
      chimeBtn.innerHTML = muted
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10.27 21a1.94 1.94 0 0 0 3.46 0"></path><path d="M18.63 13A17.89 17.89 0 0 1 18 8"></path><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"></path><line x1="2" y1="2" x2="22" y2="22"></line></svg><span>Play Carol</span>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg><span>Play Carol</span>`;
    }

    const muteBtn = document.getElementById('av-christmas-mute-btn');
    if (muteBtn) {
      const muted = isChimeMuted();
      muteBtn.setAttribute('aria-label', muted ? 'Unmute Christmas Chimes' : 'Mute Christmas Chimes');
      muteBtn.setAttribute('title', muted ? 'Unmute Chimes' : 'Mute Chimes');
      muteBtn.textContent = muted ? 'Unmute' : 'Mute';
    }
  }

  function syncNavbarAndModalState() {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const navEl = document.getElementById('navbar');
    if (navEl && typeof navEl.getBoundingClientRect === 'function') {
      const h = Math.round(navEl.getBoundingClientRect().height || 64);
      if (h > 20 && document.documentElement.style && typeof document.documentElement.style.setProperty === 'function') {
        document.documentElement.style.setProperty('--av-xmas-nav-h', `${h}px`);
      }
    }

    const gameModal = document.getElementById('game-modal');
    const studioModal = document.getElementById('theme-studio-modal');
    const legendModal = document.getElementById('badge-legend-modal');
    const authorDrawer = document.getElementById('author-games-drawer');
    const backupModal = document.getElementById('backup-restore-modal');

    const hasModal =
      Boolean(gameModal && gameModal.classList && gameModal.classList.contains('active')) ||
      Boolean(studioModal && studioModal.style && studioModal.style.display && studioModal.style.display !== 'none') ||
      Boolean(legendModal && legendModal.classList && (legendModal.classList.contains('active') || legendModal.classList.contains('open'))) ||
      Boolean(authorDrawer && authorDrawer.classList && authorDrawer.classList.contains('open')) ||
      Boolean(backupModal && backupModal.classList && (backupModal.classList.contains('active') || backupModal.classList.contains('open')));

    if (document.documentElement.classList) {
      if (hasModal) {
        document.documentElement.classList.add('av-xmas-modal-open');
      } else {
        document.documentElement.classList.remove('av-xmas-modal-open');
      }
    }
    const wasPaused = state.paused;
    state.paused = hasModal;
    if (wasPaused && !state.paused && typeof state.resumeTick === 'function') {
      state.resumeTick();
    }
  }

  function bindUiSyncWatchers() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const onGameLaunch = function () {
      state.paused = true;
      if (document.documentElement) document.documentElement.classList.add('av-xmas-modal-open');
    };
    const onGameClose = function () {
      syncNavbarAndModalState();
    };
    window.addEventListener('arcadeverse:game-launched', onGameLaunch);
    window.addEventListener('arcadeverse:game-closed', onGameClose);
    state.listeners.push({ target: window, type: 'arcadeverse:game-launched', fn: onGameLaunch });
    state.listeners.push({ target: window, type: 'arcadeverse:game-closed', fn: onGameClose });

    const onScrollOrResize = function () {
      syncNavbarAndModalState();
    };
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    state.listeners.push({ target: window, type: 'scroll', fn: onScrollOrResize });
    state.listeners.push({ target: window, type: 'resize', fn: onScrollOrResize });

    if (typeof MutationObserver === 'function') {
      ['game-modal', 'theme-studio-modal', 'badge-legend-modal', 'author-games-drawer', 'backup-restore-modal'].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        const obs = new MutationObserver(syncNavbarAndModalState);
        obs.observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
        state.observers.push(obs);
      });
    }
    syncNavbarAndModalState();
  }

  function injectChristmasStage() {
    if (typeof document === 'undefined' || !document.body) return;

    // 1. Snowfall + Falling Snowballs Canvas
    if (!document.getElementById('av-christmas-snow-canvas')) {
      const canvas = document.createElement('canvas');
      canvas.id = 'av-christmas-snow-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      startSnowCanvas(canvas);
    }

    // 2. Top Garland + Clickable Jingle Bells
    if (!document.getElementById('av-christmas-garland')) {
      const garland = document.createElement('div');
      garland.id = 'av-christmas-garland';
      garland.className = 'av-xmas-garland';
      garland.setAttribute('aria-hidden', 'true');
      garland.innerHTML = createGarlandMarkup();
      document.body.appendChild(garland);

      ['left', 'right'].forEach(function (side) {
        const bellBtn = document.createElement('button');
        bellBtn.type = 'button';
        bellBtn.id = `av-xmas-bell-${side}`;
        bellBtn.className = `av-xmas-bell-cluster ${side}`;
        bellBtn.setAttribute('aria-label', 'Ring Jingle Bells Chime');
        bellBtn.setAttribute('title', 'Ring Jingle Bells');
        bellBtn.innerHTML = createBellButtonSvg();
        bellBtn.addEventListener('click', function () {
          bellBtn.classList.remove('ringing');
          void bellBtn.offsetWidth;
          bellBtn.classList.add('ringing');
          unmuteAllChimes();
          updateControlsUI();
          playBellChime(true);
        });
        document.body.appendChild(bellBtn);
      });
    }

    // 3. Flying Santa & Sleigh Silhouette inside Overflow-Clipped Sky Stage
    if (!document.getElementById('av-christmas-santa-flyby')) {
      const stage = document.createElement('div');
      stage.id = 'av-christmas-santa-stage';
      stage.className = 'av-xmas-santa-stage';
      stage.setAttribute('aria-hidden', 'true');

      const santa = document.createElement('div');
      santa.id = 'av-christmas-santa-flyby';
      santa.className = 'av-xmas-santa-flyby';
      santa.setAttribute('aria-hidden', 'true');
      santa.innerHTML = createSantaSvg();
      stage.appendChild(santa);
      document.body.appendChild(stage);
    }

    // 4. Corner Interactive Christmas Tree
    if (!document.getElementById('av-christmas-tree-btn')) {
      const treeBtn = document.createElement('button');
      treeBtn.type = 'button';
      treeBtn.id = 'av-christmas-tree-btn';
      treeBtn.className = 'av-xmas-tree-btn';
      treeBtn.setAttribute('aria-label', 'ArcadeVerse Christmas Tree — Click to play Jingle Bells');
      treeBtn.setAttribute('title', 'Click for Jingle Bells Chime');
      treeBtn.innerHTML = createTreeSvg();
      treeBtn.addEventListener('click', function () {
        unmuteAllChimes();
        updateControlsUI();
        playJingleBellsMelody(true);
      });
      document.body.appendChild(treeBtn);
    }

    // 5. Festive Ribbon Badge in Hero / Main Page Header
    if (!document.getElementById('av-christmas-hero-ribbon')) {
      const host = document.querySelector('.hero-content') ||
        document.querySelector('.leaderboard-hero') ||
        document.querySelector('.docs-hero') ||
        document.querySelector('main');
      if (host) {
        const ribbon = document.createElement('div');
        ribbon.id = 'av-christmas-hero-ribbon';
        ribbon.className = 'av-xmas-hero-ribbon';
        ribbon.innerHTML = `
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <polygon points="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6" />
          </svg>
          <span>ArcadeVerse Christmas Special — Dec 25</span>
        `;
        host.insertBefore(ribbon, host.firstChild);
      }
    }

    // 6. Top-Left Holiday & Theme Control Bar (Play Carol, Mute/Unmute, Quick Theme Switcher)
    if (!document.getElementById('av-christmas-controls')) {
      const bar = document.createElement('div');
      bar.id = 'av-christmas-controls';
      bar.className = 'av-xmas-controls';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Christmas Carol and Theme Controls');

      const chimeBtn = document.createElement('button');
      chimeBtn.type = 'button';
      chimeBtn.id = 'av-christmas-chime-btn';
      chimeBtn.className = 'av-xmas-ctrl-btn';
      chimeBtn.addEventListener('click', function () {
        unmuteAllChimes();
        updateControlsUI();
        playJingleBellsMelody(true);
      });

      const muteBtn = document.createElement('button');
      muteBtn.type = 'button';
      muteBtn.id = 'av-christmas-mute-btn';
      muteBtn.className = 'av-xmas-ctrl-btn';
      muteBtn.addEventListener('click', function () {
        const nextMuted = !isChimeMuted();
        if (nextMuted) {
          stopActiveCarol();
          safeStorageSet(typeof localStorage !== 'undefined' ? localStorage : null, STORAGE_CHIME_MUTE_KEY, 'true');
        } else {
          unmuteAllChimes();
          playBellChime(true);
        }
        updateControlsUI();
      });

      const themeSelect = document.createElement('select');
      themeSelect.id = 'av-christmas-theme-select';
      themeSelect.className = 'av-xmas-theme-select';
      themeSelect.setAttribute('aria-label', 'Switch Website Theme');
      [
        ['christmas_special', 'Theme: Christmas'],
        ['default_dark', 'Default Dark'],
        ['daylight_accessible', 'Daylight Light'],
        ['synthwave_outrun', 'Synthwave Outrun'],
        ['amber_terminal', 'Amber Terminal'],
        ['vector_green', 'Vector Green'],
        ['gameboy_dmg', 'Game Boy DMG'],
        ['solarized_cyber_dark', 'Solarized Dark'],
        ['solarized_cyber_light', 'Solarized Light'],
        ['open_studio', 'Theme Studio...']
      ].forEach(function (entry) {
        const opt = document.createElement('option');
        opt.value = entry[0];
        opt.textContent = entry[1];
        themeSelect.appendChild(opt);
      });
      themeSelect.addEventListener('change', function () {
        const choice = themeSelect.value;
        if (choice === 'christmas_special') return;
        if (choice === 'open_studio') {
          themeSelect.value = 'christmas_special';
          if (typeof window !== 'undefined' && window.ArcadeThemeStudio && typeof window.ArcadeThemeStudio.openModal === 'function') {
            window.ArcadeThemeStudio.openModal();
          }
          return;
        }
        if (typeof window !== 'undefined' && window.ArcadeThemeStudio && typeof window.ArcadeThemeStudio.applyThemeById === 'function') {
          window.ArcadeThemeStudio.applyThemeById(choice);
          return;
        }
        deactivate(true);
        if (choice === 'daylight_accessible' && window.ArcadeTheme) {
          window.ArcadeTheme.setTheme('light');
        } else if (window.ArcadeTheme) {
          window.ArcadeTheme.setTheme('dark');
        }
      });

      const hideBtn = document.createElement('button');
      hideBtn.type = 'button';
      hideBtn.id = 'av-christmas-hide-btn';
      hideBtn.className = 'av-xmas-ctrl-btn';
      hideBtn.textContent = 'Default Theme';
      hideBtn.setAttribute('title', 'Switch back to default website theme');
      hideBtn.addEventListener('click', function () {
        deactivate(true);
        if (typeof window !== 'undefined' && window.ArcadeTheme && typeof window.ArcadeTheme.setTheme === 'function') {
          window.ArcadeTheme.setTheme('dark');
        }
      });

      bar.appendChild(chimeBtn);
      bar.appendChild(muteBtn);
      bar.appendChild(themeSelect);
      bar.appendChild(hideBtn);
      document.body.appendChild(bar);
      updateControlsUI();
    }

    bindUiSyncWatchers();

    // Welcome chime once per session on first user gesture if unmuted
    if (!state.teardownBound) {
      state.teardownBound = true;
      const onFirstGesture = function () {
        state.unlocked = true;
        document.removeEventListener('pointerdown', onFirstGesture);
        document.removeEventListener('keydown', onFirstGesture);
        if (!state.active || isChimeMuted()) return;
        try {
          if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(STORAGE_WELCOME_CHIME_SESSION) === '1') {
            return;
          }
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem(STORAGE_WELCOME_CHIME_SESSION, '1');
          }
        } catch (_) {}
        playBellChime(true);
      };
      document.addEventListener('pointerdown', onFirstGesture, { passive: true });
      document.addEventListener('keydown', onFirstGesture, { passive: true });

      const onPageHide = function () {
        closeAudioContext();
      };
      window.addEventListener('pagehide', onPageHide);
    }
  }

  function removeChristmasStage() {
    if (state.rafId && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    state.resumeTick = null;
    state.paused = false;
    while (state.observers.length > 0) {
      const o = state.observers.pop();
      try { o.disconnect(); } catch (_) {}
    }
    while (state.listeners.length > 0) {
      const l = state.listeners.pop();
      try {
        l.target.removeEventListener(l.type, l.fn);
      } catch (_) {}
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.classList.remove('av-xmas-modal-open');
      document.documentElement.style.removeProperty('--av-xmas-nav-h');
    }
    [
      'av-christmas-snow-canvas',
      'av-christmas-garland',
      'av-xmas-bell-left',
      'av-xmas-bell-right',
      'av-christmas-santa-stage',
      'av-christmas-santa-flyby',
      'av-christmas-tree-btn',
      'av-christmas-hero-ribbon',
      'av-christmas-controls'
    ].forEach(function (id) {
      const el = typeof document !== 'undefined' ? document.getElementById(id) : null;
      if (el && el.parentNode) el.parentNode.removeChild(el);
    });
    closeAudioContext();
  }

  function ensureStylesheetLoaded() {
    if (typeof document === 'undefined' || !document.head) return;
    const href = 'features/christmas-special_DebasmitaBose0/feature.css?v=20261225f';
    if (!document.querySelector(`link[href="${href}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  }

  function activate(manual) {
    state.active = true;
    if (typeof document !== 'undefined' && document.documentElement) {
      const rootEl = document.documentElement;
      if (!rootEl.hasAttribute('data-prev-theme')) {
        const curTheme = rootEl.getAttribute('data-theme');
        if (curTheme) rootEl.setAttribute('data-prev-theme', curTheme);
      }
      rootEl.setAttribute('data-theme', 'dark');
      rootEl.setAttribute('data-seasonal', 'christmas');
      rootEl.classList.add('theme-christmas-special');
      // Clear any competing inline custom theme vars while Christmas theme is primary
      ['--bg-main', '--bg-card', '--accent-primary', '--accent-secondary', '--text-primary', '--text-secondary', '--border-focus'].forEach(function (prop) {
        rootEl.style.removeProperty(prop);
      });
      ensureStylesheetLoaded();
    }
    if (manual && typeof localStorage !== 'undefined') {
      safeStorageRemove(localStorage, STORAGE_DISMISSED_KEY);
      if (!isChristmasDay(new Date())) {
        safeStorageSet(localStorage, STORAGE_MANUAL_KEY, 'true');
      }
    }
    if (typeof document !== 'undefined' && document.body) {
      injectChristmasStage();
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('arcadeverse:christmas-changed', { detail: { active: true } }));
    }
  }

  function deactivate(persistChoice) {
    state.active = false;
    if (typeof document !== 'undefined' && document.documentElement) {
      const rootEl = document.documentElement;
      rootEl.removeAttribute('data-seasonal');
      rootEl.classList.remove('theme-christmas-special');
      const prevTheme = rootEl.getAttribute('data-prev-theme');
      if (prevTheme) {
        rootEl.setAttribute('data-theme', prevTheme);
        rootEl.removeAttribute('data-prev-theme');
      }
    }
    if (persistChoice && typeof localStorage !== 'undefined') {
      safeStorageRemove(localStorage, STORAGE_MANUAL_KEY);
      if (isChristmasDay(new Date())) {
        safeStorageSet(localStorage, STORAGE_DISMISSED_KEY, getDateKey(new Date()));
      }
    }
    removeChristmasStage();
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('arcadeverse:christmas-changed', { detail: { active: false } }));
    }
  }

  function init() {
    if (typeof document === 'undefined') return;
    if (shouldBeActive()) {
      activate(false);
    } else {
      // Automatically clean up if calendar date has moved past Dec 25 without manual opt-in
      deactivate(false);
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
      init();
    }
  }

  return {
    CHRISTMAS_PALETTE,
    STORAGE_MANUAL_KEY,
    STORAGE_DISMISSED_KEY,
    STORAGE_CHIME_MUTE_KEY,
    getDateKey,
    isChristmasDay,
    shouldBeActive,
    isChimeMuted,
    playBellChime,
    playJingleBellsMelody,
    activate,
    deactivate,
    destroy: function () { deactivate(false); },
    init,
    isActive: function () { return state.active; }
  };
});
