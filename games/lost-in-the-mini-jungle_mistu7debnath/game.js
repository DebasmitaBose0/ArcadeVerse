/**
 * ===================================================================
 * LOST IN THE MINI JUNGLE - 2D Jungle Exploration Adventure
 * ArcadeVerse Contribution
 * 100% Pure Vanilla JS (ES6+), HTML5 Canvas, Web Audio API
 * Zero External Dependencies, Zero CDNs, Zero Unicode Emojis
 * ===================================================================
 */

(function () {
  'use strict';

  /* ===================================================================
     1. PROCEDURAL AUDIO ENGINE
     =================================================================== */

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.isMuted = false;
      this.volume = 0.65;
      this.loadPrefs();
    }

    loadPrefs() {
      try {
        const m = localStorage.getItem('av_sound_muted');
        if (m !== null) this.isMuted = JSON.parse(m) === true;
        const v = localStorage.getItem('av_master_volume');
        if (v !== null) {
          const parsed = parseFloat(v);
          if (!isNaN(parsed) && parsed >= 0 && parsed <= 1) this.volume = parsed;
        }
      } catch (e) {}
    }

    ensure() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
          this.masterGain.connect(this.ctx.destination);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMute(mute) {
      this.isMuted = Boolean(mute);
      try {
        localStorage.setItem('av_sound_muted', JSON.stringify(this.isMuted));
      } catch (e) {}
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
      }
    }

    setVolume(vol) {
      this.volume = Math.max(0, Math.min(1, vol));
      if (!this.isMuted && this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      }
    }

    tone(f1, f2, dur, type = 'sine', vol = 0.22, delay = 0) {
      if (this.isMuted) return;
      this.ensure();
      if (!this.ctx) return;

      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, t);
      if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    playClick() { this.tone(640, 420, 0.05, 'sine', 0.15); }
    playCoin() { this.tone(880, 1320, 0.11, 'sine', 0.18); }
    playKey() {
      this.tone(587, 587, 0.1, 'triangle', 0.2, 0);
      this.tone(880, 1174, 0.18, 'sine', 0.22, 0.08);
    }
    playChest() {
      this.tone(440, 554, 0.12, 'triangle', 0.2, 0);
      this.tone(659, 880, 0.22, 'sine', 0.22, 0.09);
    }
    playSwitch() { this.tone(240, 420, 0.14, 'triangle', 0.2); }
    playUnlock() {
      this.tone(330, 495, 0.15, 'triangle', 0.22, 0);
      this.tone(660, 990, 0.25, 'sine', 0.24, 0.1);
    }
    playHurt() { this.tone(220, 85, 0.22, 'sawtooth', 0.24); }
    playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
        this.tone(n, n, 0.28, 'triangle', 0.2, i * 0.1);
      });
    }
  }

  /* ===================================================================
     2. COLLISION HELPERS
     =================================================================== */

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function resolveCircleAABB(circle, rect) {
    const cx = clamp(circle.x, rect.x, rect.x + rect.w);
    const cy = clamp(circle.y, rect.y, rect.y + rect.h);
    const dx = circle.x - cx;
    const dy = circle.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < circle.r * circle.r) {
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const push = circle.r - d;
        circle.x += (dx / d) * push;
        circle.y += (dy / d) * push;
      } else {
        const l = circle.x - rect.x;
        const r = rect.x + rect.w - circle.x;
        const t = circle.y - rect.y;
        const b = rect.y + rect.h - circle.y;
        const m = Math.min(l, r, t, b);
        if (m === l) circle.x = rect.x - circle.r;
        else if (m === r) circle.x = rect.x + rect.w + circle.r;
        else if (m === t) circle.y = rect.y - circle.r;
        else circle.y = rect.y + rect.h + circle.r;
      }
    }
  }

  function resolveCircleCircle(c1, c2) {
    const dx = c1.x - c2.x;
    const dy = c1.y - c2.y;
    const minD = c1.r + c2.r;
    const d2 = dx * dx + dy * dy;
    if (d2 < minD * minD) {
      const d = Math.sqrt(d2) || 0.001;
      const push = minD - d;
      c1.x += (dx / d) * push;
      c1.y += (dy / d) * push;
    }
  }

  function pointInRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  /* ===================================================================
     3. LEVEL DEFINITIONS (3 COMPLETE LEVELS)
     =================================================================== */

  function buildLevelData(levelNum) {
    if (levelNum === 1) {
      return {
        num: 1,
        name: 'The Green Trail',
        w: 1200,
        h: 800,
        bgTop: '#0d3b26',
        bgBot: '#09291a',
        spawn: { x: 110, y: 660 },
        objectiveInit: 'Collect coins and find the Bronze Key to unlock the Exit Gate.',
        paths: [
          [[110, 660], [340, 640], [560, 500], [820, 480], [1050, 220]],
          [[340, 640], [260, 240], [540, 200]],
          [[560, 500], [820, 670], [1040, 650]]
        ],
        trees: [
          { x: 90, y: 120, r: 28 }, { x: 210, y: 95, r: 26 }, { x: 410, y: 110, r: 28 },
          { x: 670, y: 120, r: 28 }, { x: 860, y: 110, r: 26 }, { x: 1110, y: 100, r: 28 },
          { x: 95, y: 420, r: 26 }, { x: 440, y: 360, r: 26 }, { x: 680, y: 330, r: 28 },
          { x: 910, y: 360, r: 26 }, { x: 1120, y: 440, r: 28 }, { x: 660, y: 660, r: 26 },
          { x: 910, y: 730, r: 26 }, { x: 1120, y: 730, r: 26 }
        ],
        rocks: [
          { x: 350, y: 470, r: 22 }, { x: 760, y: 210, r: 20 }, { x: 520, y: 680, r: 22 }
        ],
        walls: [
          { x: 960, y: 80, w: 30, h: 165 },
          { x: 960, y: 245, w: 220, h: 28 }
        ],
        gate: { x: 960, y: 145, w: 28, h: 100, locked: true, label: 'Locked Trail Gate' },
        exit: { x: 1085, y: 165, r: 30 },
        river: null,
        bridges: [],
        bridgeLever: null,
        switches: [],
        coins: [
          { x: 240, y: 645 }, { x: 450, y: 575 }, { x: 285, y: 380 },
          { x: 420, y: 210 }, { x: 740, y: 560 }, { x: 960, y: 650 }
        ],
        chests: [
          { x: 530, y: 190, opened: false, points: 50, name: 'Emerald Relic' }
        ],
        key: { x: 1035, y: 645, collected: false, name: 'Bronze Key' },
        artifact: null,
        thorns: [
          { x: 890, y: 585, r: 24 },
          { x: 970, y: 565, r: 22 },
          { x: 350, y: 280, r: 22 }
        ],
        movers: [],
        mushrooms: [
          { x: 180, y: 520, color: '#38bdf8' }, { x: 590, y: 240, color: '#34d399' },
          { x: 840, y: 610, color: '#fde047' }, { x: 1005, y: 310, color: '#38bdf8' }
        ]
      };
    }

    if (levelNum === 2) {
      return {
        num: 2,
        name: 'The Hidden Waterfall',
        w: 1280,
        h: 860,
        bgTop: '#0b362b',
        bgBot: '#08241d',
        spawn: { x: 120, y: 440 },
        objectiveInit: 'Find the Bridge Lever on the West Bank to cross the river!',
        paths: [
          [[120, 440], [340, 440], [450, 220], [220, 190]],
          [[340, 440], [420, 660], [220, 720]],
          [[520, 440], [920, 440], [1080, 210]],
          [[920, 440], [1080, 690]]
        ],
        trees: [
          { x: 90, y: 110, r: 26 }, { x: 310, y: 110, r: 26 }, { x: 470, y: 110, r: 26 },
          { x: 850, y: 110, r: 26 }, { x: 1180, y: 110, r: 26 }, { x: 110, y: 290, r: 24 },
          { x: 250, y: 570, r: 24 }, { x: 100, y: 760, r: 26 }, { x: 420, y: 780, r: 26 },
          { x: 840, y: 780, r: 26 }, { x: 1190, y: 770, r: 26 }, { x: 1180, y: 440, r: 26 }
        ],
        rocks: [
          { x: 330, y: 310, r: 20 }, { x: 940, y: 290, r: 22 }, { x: 960, y: 610, r: 22 }
        ],
        walls: [
          { x: 990, y: 80, w: 28, h: 175 },
          { x: 990, y: 255, w: 260, h: 28 }
        ],
        gate: { x: 990, y: 155, w: 28, h: 100, locked: true, label: 'Locked Waterfall Gate' },
        exit: { x: 1135, y: 175, r: 30 },
        river: { x: 560, y: 0, w: 120, h: 860, waterfallY: 75 },
        bridges: [
          { x: 545, y: 400, w: 150, h: 84, extended: false }
        ],
        bridgeLever: { x: 220, y: 195, pulled: false },
        switches: [],
        coins: [
          { x: 260, y: 440 }, { x: 375, y: 260 }, { x: 360, y: 640 },
          { x: 780, y: 440 }, { x: 930, y: 340 }, { x: 1030, y: 580 }
        ],
        chests: [
          { x: 1090, y: 710, opened: false, points: 75, name: 'Sapphire Crown' }
        ],
        key: { x: 215, y: 710, collected: false, name: 'Silver Key' },
        artifact: null,
        thorns: [
          { x: 305, y: 655, r: 22 },
          { x: 995, y: 690, r: 22 }
        ],
        movers: [
          { x: 400, y: 340, minY: 250, maxY: 540, speed: 125, dir: 1, r: 17, axis: 'y' },
          { x: 845, y: 520, minY: 310, maxY: 630, speed: 145, dir: -1, r: 17, axis: 'y' }
        ],
        mushrooms: [
          { x: 495, y: 170, color: '#38bdf8' }, { x: 720, y: 180, color: '#34d399' },
          { x: 1120, y: 620, color: '#38bdf8' }, { x: 270, y: 750, color: '#a855f7' }
        ]
      };
    }

    // Level 3 – Ancient Jungle Ruins
    return {
      num: 3,
      name: 'Ancient Jungle Ruins',
      w: 1320,
      h: 900,
      bgTop: '#132a24',
      bgBot: '#0a1b17',
      spawn: { x: 125, y: 450 },
      objectiveInit: 'Activate all 3 Stone Switches to open the Sanctum & claim the Sun Artifact!',
      paths: [
        [[125, 450], [420, 450], [660, 450], [920, 450]],
        [[420, 450], [420, 190], [240, 190]],
        [[420, 450], [420, 710], [240, 710]],
        [[660, 450], [660, 190], [820, 190]],
        [[920, 450], [1150, 450]]
      ],
      trees: [
        { x: 90, y: 100, r: 26 }, { x: 1180, y: 110, r: 26 },
        { x: 100, y: 800, r: 26 }, { x: 1190, y: 790, r: 26 }
      ],
      rocks: [
        { x: 540, y: 310, r: 20 }, { x: 540, y: 590, r: 20 }, { x: 800, y: 620, r: 22 }
      ],
      // Ancient Ruin Stone Walls
      walls: [
        { x: 290, y: 260, w: 32, h: 120 },
        { x: 290, y: 520, w: 32, h: 120 },
        { x: 750, y: 260, w: 32, h: 125 },
        { x: 750, y: 515, w: 32, h: 145 },
        { x: 950, y: 240, w: 32, h: 145 },
        { x: 950, y: 515, w: 32, h: 145 },
        { x: 950, y: 240, w: 280, h: 32 },
        { x: 950, y: 628, w: 280, h: 32 },
        { x: 1200, y: 240, w: 32, h: 420 }
      ],
      gate: { x: 950, y: 385, w: 32, h: 130, locked: true, isSwitchGate: true, label: 'Sanctum Rune Gate' },
      exit: { x: 1135, y: 450, r: 30, requiresArtifact: true },
      river: null,
      bridges: [],
      bridgeLever: null,
      switches: [
        { x: 220, y: 190, active: false, label: 'Rune I' },
        { x: 220, y: 710, active: false, label: 'Rune II' },
        { x: 840, y: 190, active: false, label: 'Rune III' }
      ],
      coins: [
        { x: 350, y: 450 }, { x: 420, y: 300 }, { x: 420, y: 600 },
        { x: 660, y: 300 }, { x: 660, y: 620 }, { x: 850, y: 450 }
      ],
      chests: [
        { x: 830, y: 720, opened: false, points: 100, name: 'Ancient Idol' }
      ],
      key: null,
      artifact: { x: 1055, y: 450, collected: false, name: 'Golden Sun Artifact' },
      thorns: [
        { x: 350, y: 195, r: 20 },
        { x: 350, y: 705, r: 20 }
      ],
      movers: [
        { x: 560, y: 450, minY: 220, maxY: 680, speed: 155, dir: 1, r: 19, axis: 'y' },
        { x: 855, y: 340, minY: 260, maxY: 590, speed: 145, dir: -1, r: 19, axis: 'y' }
      ],
      mushrooms: [
        { x: 180, y: 260, color: '#38bdf8' }, { x: 180, y: 640, color: '#34d399' },
        { x: 900, y: 210, color: '#fde047' }, { x: 1050, y: 330, color: '#fde047' }
      ]
    };
  }

  /* ===================================================================
     4. MAIN GAME CONTROLLER
     =================================================================== */

  class MiniJungleGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.container = document.getElementById('game-container');

      // DOM
      this.hud = document.getElementById('hud');
      this.hudLevelBadge = document.getElementById('hud-level-badge');
      this.hudLevelName = document.getElementById('hud-level-name');
      this.hudObjective = document.getElementById('hud-objective');
      this.hudHearts = document.getElementById('hud-hearts');
      this.hudCoins = document.getElementById('hud-coins');
      this.hudTreasures = document.getElementById('hud-treasures');
      this.hudScore = document.getElementById('hud-score');
      this.slotKey = document.getElementById('slot-key');
      this.slotArtifact = document.getElementById('slot-artifact');

      this.toastBox = document.getElementById('toast-box');
      this.toastText = document.getElementById('toast-text');
      this.touchControls = document.getElementById('touch-controls');

      this.screenMenu = document.getElementById('screen-menu');
      this.screenHow = document.getElementById('screen-how');
      this.screenPause = document.getElementById('screen-pause');
      this.screenClear = document.getElementById('screen-level-clear');
      this.screenGameOver = document.getElementById('screen-gameover');
      this.screenVictory = document.getElementById('screen-victory');

      this.menuBestScore = document.getElementById('menu-best-score');
      this.iconSoundOn = document.getElementById('icon-sound-on');
      this.iconSoundOff = document.getElementById('icon-sound-off');

      this.sound = new SoundEngine();

      this.viewW = 1280;
      this.viewH = 720;
      this.camZoom = 1;
      this.cam = { x: 0, y: 0 };

      this.state = 'MENU'; // MENU, PLAYING, PAUSED, CLEAR, GAMEOVER, VICTORY
      this.bestScore = this.loadBestScore();

      this.keys = {};
      this.touchDir = { up: false, down: false, left: false, right: false };

      this.butterflies = this.createButterflies(12);
      this.fireflies = this.createFireflies(36);
      this.particles = [];
      this.toastTimer = null;

      this.lastFrame = performance.now();

      this.resetRunState();
      this.setupCanvas();
      this.setupEvents();
      this.updateSoundUI();
      this.menuBestScore.textContent = this.bestScore.toLocaleString();

      window.requestAnimationFrame((t) => this.loop(t));
    }

    resetRunState() {
      this.score = 0;
      this.coinsCollected = 0;
      this.treasuresCollected = 0;
      this.hearts = 3;
      this.loadLevel(1);
    }

    loadLevel(num) {
      this.level = buildLevelData(num);
      this.player = {
        x: this.level.spawn.x,
        y: this.level.spawn.y,
        r: 15,
        speed: 230,
        dirX: 1,
        dirY: 0,
        walkPhase: 0,
        isMoving: false,
        invuln: 0
      };
      this.hasKey = false;
      this.hasArtifact = false;
      this.particles = [];
      this.nearbyPrompt = null;

      const effW = this.viewW / this.camZoom;
      const effH = this.viewH / this.camZoom;
      this.cam.x = clamp(this.player.x - effW / 2, 0, Math.max(0, this.level.w - effW));
      this.cam.y = clamp(this.player.y - effH / 2, 0, Math.max(0, this.level.h - effH));

      this.updateHUD();
    }

    createButterflies(n) {
      const cols = ['#fde047', '#38bdf8', '#f472b6', '#fb923c'];
      return Array.from({ length: n }, (_, i) => ({
        x: 100 + Math.random() * 1050,
        y: 100 + Math.random() * 650,
        vx: (Math.random() - 0.5) * 45,
        vy: (Math.random() - 0.5) * 35,
        phase: Math.random() * Math.PI * 2,
        color: cols[i % cols.length]
      }));
    }

    createFireflies(n) {
      return Array.from({ length: n }, (_, i) => ({
        x: 80 + Math.random() * 1140,
        y: 80 + Math.random() * 700,
        vx: (Math.random() - 0.5) * 20,
        vy: (Math.random() - 0.5) * 20,
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? '#fde047' : '#34d399'
      }));
    }

    spawnBurst(x, y, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 120;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.55 + Math.random() * 0.4,
          maxLife: 0.95,
          r: 2 + Math.random() * 3,
          color
        });
      }
    }

    showToast(msg) {
      this.toastText.textContent = msg;
      this.toastBox.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toastBox.classList.add('hidden');
      }, 2400);
    }

    loadBestScore() {
      try {
        const raw = localStorage.getItem('arcadeverse_mini_jungle_best');
        return raw ? parseInt(raw, 10) || 0 : 0;
      } catch (e) {
        return 0;
      }
    }

    saveBestScore() {
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        try {
          localStorage.setItem('arcadeverse_mini_jungle_best', JSON.stringify(this.bestScore));
        } catch (e) {}
      }
    }

    setupCanvas() {
      const resize = () => {
        const dpr = window.devicePixelRatio || 1;
        const rect = this.container.getBoundingClientRect();
        this.viewW = rect.width;
        this.viewH = rect.height;
        this.canvas.width = Math.floor(this.viewW * dpr);
        this.canvas.height = Math.floor(this.viewH * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const sx = this.viewW / 1180;
        const sy = this.viewH / 720;
        this.camZoom = clamp(Math.min(sx, sy), 0.65, 1.15);

        if (window.matchMedia('(pointer: coarse)').matches || this.viewW <= 768) {
          this.touchControls.classList.remove('hidden');
        } else {
          this.touchControls.classList.add('hidden');
        }
      };
      window.addEventListener('resize', resize);
      resize();
    }

    setupEvents() {
      document.getElementById('btn-start').addEventListener('click', () => {
        this.sound.playClick();
        this.startNewAdventure();
      });

      document.getElementById('btn-how').addEventListener('click', () => {
        this.sound.playClick();
        this.screenHow.classList.remove('hidden');
      });

      document.getElementById('btn-close-how').addEventListener('click', () => {
        this.sound.playClick();
        this.screenHow.classList.add('hidden');
      });

      document.getElementById('btn-back-how').addEventListener('click', () => {
        this.sound.playClick();
        this.screenHow.classList.add('hidden');
      });

      document.getElementById('btn-sound').addEventListener('click', () => {
        this.sound.setMute(!this.sound.isMuted);
        this.updateSoundUI();
        if (!this.sound.isMuted) this.sound.playClick();
      });

      document.getElementById('btn-restart-hud').addEventListener('click', () => {
        this.sound.playClick();
        this.startNewAdventure();
      });

      document.getElementById('btn-pause').addEventListener('click', () => {
        if (this.state === 'PLAYING') this.pauseGame();
        else if (this.state === 'PAUSED') this.resumeGame();
      });

      document.getElementById('btn-resume').addEventListener('click', () => {
        this.sound.playClick();
        this.resumeGame();
      });

      document.getElementById('btn-restart-pause').addEventListener('click', () => {
        this.sound.playClick();
        this.startNewAdventure();
      });

      document.getElementById('btn-menu-pause').addEventListener('click', () => {
        this.sound.playClick();
        this.returnToMenu();
      });

      document.getElementById('btn-next-level').addEventListener('click', () => {
        this.sound.playClick();
        this.screenClear.classList.add('hidden');
        this.loadLevel(this.level.num + 1);
        this.state = 'PLAYING';
        this.showToast(`Level ${this.level.num}: ${this.level.name}`);
      });

      document.getElementById('btn-retry-over').addEventListener('click', () => {
        this.sound.playClick();
        this.startNewAdventure();
      });

      document.getElementById('btn-menu-over').addEventListener('click', () => {
        this.sound.playClick();
        this.returnToMenu();
      });

      document.getElementById('btn-play-again').addEventListener('click', () => {
        this.sound.playClick();
        this.startNewAdventure();
      });

      document.getElementById('btn-menu-vic').addEventListener('click', () => {
        this.sound.playClick();
        this.returnToMenu();
      });

      // Touch D-Pad
      document.querySelectorAll('.dpad-btn').forEach((btn) => {
        const dir = btn.dataset.dir;
        const setD = (v) => { this.touchDir[dir] = v; };
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); setD(true); });
        btn.addEventListener('pointerup', () => setD(false));
        btn.addEventListener('pointerleave', () => setD(false));
        btn.addEventListener('pointercancel', () => setD(false));
      });

      document.getElementById('btn-touch-interact').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.state === 'PLAYING') this.handleInteract();
      });

      // Keyboard
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        this.keys[code] = true;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }

        if (code === 'KeyP' || code === 'Escape') {
          if (!this.screenHow.classList.contains('hidden')) {
            this.screenHow.classList.add('hidden');
          } else if (this.state === 'PLAYING') {
            this.pauseGame();
          } else if (this.state === 'PAUSED') {
            this.resumeGame();
          }
          return;
        }

        if (code === 'KeyR') {
          if (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'GAMEOVER' || this.state === 'VICTORY') {
            this.startNewAdventure();
          }
          return;
        }

        if (code === 'KeyE' && this.state === 'PLAYING') {
          this.handleInteract();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      // ArcadeVerse Bridge
      window.addEventListener('message', (e) => {
        if (!e.data || typeof e.data !== 'object') return;
        if (e.data.type === 'ARCADEVERSE_PAUSE' && this.state === 'PLAYING') this.pauseGame();
        else if (e.data.type === 'ARCADEVERSE_RESUME' && this.state === 'PAUSED') this.resumeGame();
        else if (e.data.type === 'ARCADEVERSE_TEARDOWN') {
          this.pauseGame();
          this.sound.setMute(true);
        } else if (e.data.type === 'ARCADEVERSE_VOLUME_SYNC') {
          if (typeof e.data.volume === 'number') this.sound.setVolume(e.data.volume);
          if (typeof e.data.muted === 'boolean') {
            this.sound.setMute(e.data.muted);
            this.updateSoundUI();
          }
        }
      });
    }

    updateSoundUI() {
      this.iconSoundOn.classList.toggle('hidden', this.sound.isMuted);
      this.iconSoundOff.classList.toggle('hidden', !this.sound.isMuted);
    }

    startNewAdventure() {
      this.sound.ensure();
      this.resetRunState();
      this.keys = {};
      this.screenMenu.classList.add('hidden');
      this.screenHow.classList.add('hidden');
      this.screenPause.classList.add('hidden');
      this.screenClear.classList.add('hidden');
      this.screenGameOver.classList.add('hidden');
      this.screenVictory.classList.add('hidden');
      this.hud.classList.remove('hidden');
      this.state = 'PLAYING';
      this.showToast(`Level 1: ${this.level.name}`);
    }

    pauseGame() {
      if (this.state !== 'PLAYING') return;
      this.state = 'PAUSED';
      this.screenPause.classList.remove('hidden');
    }

    resumeGame() {
      if (this.state !== 'PAUSED') return;
      this.screenPause.classList.add('hidden');
      this.lastFrame = performance.now();
      this.state = 'PLAYING';
    }

    returnToMenu() {
      this.state = 'MENU';
      this.screenPause.classList.add('hidden');
      this.screenClear.classList.add('hidden');
      this.screenGameOver.classList.add('hidden');
      this.screenVictory.classList.add('hidden');
      this.hud.classList.add('hidden');
      this.screenMenu.classList.remove('hidden');
      this.menuBestScore.textContent = this.bestScore.toLocaleString();
    }

    updateHUD() {
      this.hudLevelBadge.textContent = `LEVEL ${this.level.num}`;
      this.hudLevelName.textContent = this.level.name;
      this.hudHearts.textContent = String(this.hearts);
      this.hudCoins.textContent = String(this.coinsCollected);
      this.hudTreasures.textContent = String(this.treasuresCollected);
      this.hudScore.textContent = this.score.toLocaleString();

      this.slotKey.classList.toggle('collected', this.hasKey);
      this.slotKey.classList.toggle('hidden', this.level.num === 3);
      this.slotArtifact.classList.toggle('hidden', this.level.num !== 3);
      this.slotArtifact.classList.toggle('collected', this.hasArtifact);

      // Dynamic Objective Text
      if (this.level.num === 1) {
        if (!this.hasKey) {
          this.hudObjective.textContent = 'Find the Bronze Key in the south-east clearing.';
        } else if (this.level.gate.locked) {
          this.hudObjective.textContent = 'Unlock the Exit Gate in the north-east!';
        } else {
          this.hudObjective.textContent = 'Step into the glowing Exit Portal!';
        }
      } else if (this.level.num === 2) {
        if (!this.level.bridgeLever.pulled) {
          this.hudObjective.textContent = 'Pull the Bridge Lever on the north-west bank.';
        } else if (!this.hasKey) {
          this.hudObjective.textContent = 'Find the Silver Key on the south-west bank, then cross the bridge.';
        } else if (this.level.gate.locked) {
          this.hudObjective.textContent = 'Cross the river and unlock the Waterfall Gate!';
        } else {
          this.hudObjective.textContent = 'Enter the Waterfall Exit Portal!';
        }
      } else {
        const activeSw = this.level.switches.filter((s) => s.active).length;
        if (activeSw < 3) {
          this.hudObjective.textContent = `Activate all 3 Rune Switches (${activeSw}/3) to open the Sanctum.`;
        } else if (!this.hasArtifact) {
          this.hudObjective.textContent = 'Enter the Sanctum and collect the Golden Sun Artifact!';
        } else {
          this.hudObjective.textContent = 'Reach the Final Temple Exit Portal!';
        }
      }
    }

    handleInteract() {
      const p = this.player;
      const lv = this.level;

      // Treasure Chests
      for (let i = 0; i < lv.chests.length; i++) {
        const ch = lv.chests[i];
        if (!ch.opened && Math.hypot(p.x - ch.x, p.y - ch.y) <= 52) {
          ch.opened = true;
          this.treasuresCollected++;
          this.score += ch.points;
          this.sound.playChest();
          this.spawnBurst(ch.x, ch.y, '#38bdf8', 22);
          this.showToast(`Found ${ch.name}! +${ch.points} pts`);
          this.updateHUD();
          return;
        }
      }

      // Bridge Lever (Level 2)
      if (lv.bridgeLever && !lv.bridgeLever.pulled) {
        if (Math.hypot(p.x - lv.bridgeLever.x, p.y - lv.bridgeLever.y) <= 52) {
          lv.bridgeLever.pulled = true;
          lv.bridges[0].extended = true;
          this.sound.playSwitch();
          this.spawnBurst(lv.bridges[0].x + 75, lv.bridges[0].y + 42, '#fde047', 24);
          this.showToast('Wooden River Bridge extended!');
          this.updateHUD();
          return;
        }
      }

      // Rune Switches (Level 3)
      for (let i = 0; i < lv.switches.length; i++) {
        const sw = lv.switches[i];
        if (!sw.active && Math.hypot(p.x - sw.x, p.y - sw.y) <= 50) {
          this.activateSwitch(sw);
          return;
        }
      }

      // Locked Gate
      if (lv.gate && lv.gate.locked && !lv.gate.isSwitchGate) {
        const gx = lv.gate.x + lv.gate.w / 2;
        const gy = lv.gate.y + lv.gate.h / 2;
        if (Math.hypot(p.x - gx, p.y - gy) <= 68) {
          if (this.hasKey) {
            lv.gate.locked = false;
            this.sound.playUnlock();
            this.spawnBurst(gx, gy, '#fde047', 26);
            this.showToast('Gate Unlocked!');
            this.updateHUD();
          } else {
            this.sound.playClick();
            this.showToast('Locked! Find the key first.');
          }
        }
      }
    }

    activateSwitch(sw) {
      sw.active = true;
      this.sound.playSwitch();
      this.spawnBurst(sw.x, sw.y, '#38bdf8', 18);
      const count = this.level.switches.filter((s) => s.active).length;
      if (count === 3) {
        this.level.gate.locked = false;
        this.sound.playUnlock();
        this.spawnBurst(this.level.gate.x + 16, this.level.gate.y + 65, '#34d399', 30);
        this.showToast('All 3 Runes Lit! Sanctum Gate Opened!');
      } else {
        this.showToast(`${sw.label} activated (${count}/3)`);
      }
      this.updateHUD();
    }

    damagePlayer(knockX, knockY, reason) {
      if (this.player.invuln > 0) return;
      this.hearts--;
      this.player.invuln = 1.25;
      this.player.x = clamp(this.player.x + knockX * 26, 30, this.level.w - 30);
      this.player.y = clamp(this.player.y + knockY * 26, 30, this.level.h - 30);
      this.sound.playHurt();
      this.spawnBurst(this.player.x, this.player.y, '#f87171', 18);
      this.showToast(reason);
      this.updateHUD();

      if (this.hearts <= 0) {
        this.state = 'GAMEOVER';
        this.screenGameOver.classList.remove('hidden');
      }
    }

    completeLevel() {
      this.score += 100;
      this.sound.playVictory();
      this.saveBestScore();
      this.updateHUD();

      if (this.level.num < 3) {
        this.state = 'CLEAR';
        document.getElementById('clear-sub').textContent = `You cleared ${this.level.name}!`;
        document.getElementById('clear-score').textContent = this.score.toLocaleString();
        document.getElementById('clear-coins').textContent = String(this.coinsCollected);
        this.screenClear.classList.remove('hidden');
      } else {
        this.state = 'VICTORY';
        document.getElementById('vic-score').textContent = this.score.toLocaleString();
        document.getElementById('vic-best').textContent = this.bestScore.toLocaleString();
        document.getElementById('vic-coins').textContent = String(this.coinsCollected);
        document.getElementById('vic-treasures').textContent = String(this.treasuresCollected);
        this.screenVictory.classList.remove('hidden');

        if (window.parent && window.parent !== window) {
          window.parent.postMessage({
            type: 'ARCADEVERSE_SCORE_SUBMIT',
            game: 'lost-in-the-mini-jungle',
            score: this.score
          }, '*');
        }
      }
    }

    /* ===================================================================
       UPDATE LOOP
       =================================================================== */

    update(dt) {
      // Ambient wildlife
      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];
        b.phase += dt * 7;
        b.x += b.vx * dt;
        b.y += b.vy * dt + Math.sin(b.phase * 0.5) * 14 * dt;
        if (b.x < 40 || b.x > this.level.w - 40) b.vx *= -1;
        if (b.y < 40 || b.y > this.level.h - 40) b.vy *= -1;
      }

      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        f.phase += dt * 2.5;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.x < 40 || f.x > this.level.w - 40) f.vx *= -1;
        if (f.y < 40 || f.y > this.level.h - 40) f.vy *= -1;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      if (this.state !== 'PLAYING') return;

      const p = this.player;
      const lv = this.level;
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

      // Movement
      let mx = 0;
      let my = 0;
      if (this.keys.KeyW || this.keys.ArrowUp || this.touchDir.up) my -= 1;
      if (this.keys.KeyS || this.keys.ArrowDown || this.touchDir.down) my += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft || this.touchDir.left) mx -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight || this.touchDir.right) mx += 1;

      p.isMoving = mx !== 0 || my !== 0;
      if (p.isMoving) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        p.dirX = mx;
        p.dirY = my;
        p.x += mx * p.speed * dt;
        p.y += my * p.speed * dt;
        p.walkPhase += dt * 13;
      }

      p.x = clamp(p.x, 28, lv.w - 28);
      p.y = clamp(p.y, 28, lv.h - 28);

      // Solid Obstacles
      for (let i = 0; i < lv.trees.length; i++) resolveCircleCircle(p, lv.trees[i]);
      for (let i = 0; i < lv.rocks.length; i++) resolveCircleCircle(p, lv.rocks[i]);
      for (let i = 0; i < lv.walls.length; i++) resolveCircleAABB(p, lv.walls[i]);

      if (lv.gate && lv.gate.locked) {
        // Auto-unlock if touching key gate while holding key
        if (!lv.gate.isSwitchGate && this.hasKey) {
          const gx = lv.gate.x + lv.gate.w / 2;
          const gy = lv.gate.y + lv.gate.h / 2;
          if (Math.hypot(p.x - gx, p.y - gy) <= 44) {
            lv.gate.locked = false;
            this.sound.playUnlock();
            this.spawnBurst(gx, gy, '#fde047', 24);
            this.showToast('Gate Unlocked!');
            this.updateHUD();
          }
        }
        if (lv.gate.locked) resolveCircleAABB(p, lv.gate);
      }

      // River Hazard (Level 2)
      if (lv.river && pointInRect(p.x, p.y, lv.river)) {
        const onBridge = lv.bridges.some((b) => b.extended && pointInRect(p.x, p.y, b));
        if (!onBridge) {
          const pushDir = p.x < lv.river.x + lv.river.w / 2 ? -1 : 1;
          p.x = pushDir < 0 ? lv.river.x - p.r - 4 : lv.river.x + lv.river.w + p.r + 4;
          this.damagePlayer(pushDir, 0, 'Deep river water! Extend the bridge first.');
        }
      }

      // Thorn Hazards
      for (let i = 0; i < lv.thorns.length; i++) {
        const th = lv.thorns[i];
        const d = Math.hypot(p.x - th.x, p.y - th.y);
        if (d < p.r + th.r - 4) {
          const nx = (p.x - th.x) / (d || 1);
          const ny = (p.y - th.y) / (d || 1);
          this.damagePlayer(nx, ny, 'Ouch! Sharp jungle thorns.');
        }
      }

      // Moving Hazards
      for (let i = 0; i < lv.movers.length; i++) {
        const mv = lv.movers[i];
        mv.y += mv.speed * mv.dir * dt;
        if (mv.y >= mv.maxY) { mv.y = mv.maxY; mv.dir = -1; }
        if (mv.y <= mv.minY) { mv.y = mv.minY; mv.dir = 1; }
        const d = Math.hypot(p.x - mv.x, p.y - mv.y);
        if (d < p.r + mv.r) {
          const nx = (p.x - mv.x) / (d || 1);
          const ny = (p.y - mv.y) / (d || 1);
          this.damagePlayer(nx, ny, 'Hit by a jungle patrol!');
        }
      }

      // Coins
      for (let i = lv.coins.length - 1; i >= 0; i--) {
        const c = lv.coins[i];
        if (Math.hypot(p.x - c.x, p.y - c.y) <= p.r + 14) {
          lv.coins.splice(i, 1);
          this.coinsCollected++;
          this.score += 20;
          this.sound.playCoin();
          this.spawnBurst(c.x, c.y, '#fde047', 12);
          this.updateHUD();
        }
      }

      // Key
      if (lv.key && !lv.key.collected && Math.hypot(p.x - lv.key.x, p.y - lv.key.y) <= p.r + 18) {
        lv.key.collected = true;
        this.hasKey = true;
        this.score += 40;
        this.sound.playKey();
        this.spawnBurst(lv.key.x, lv.key.y, '#fde047', 20);
        this.showToast(`Collected ${lv.key.name}!`);
        this.updateHUD();
      }

      // Artifact (Level 3)
      if (lv.artifact && !lv.artifact.collected && Math.hypot(p.x - lv.artifact.x, p.y - lv.artifact.y) <= p.r + 20) {
        lv.artifact.collected = true;
        this.hasArtifact = true;
        this.treasuresCollected++;
        this.score += 150;
        this.sound.playChest();
        this.spawnBurst(lv.artifact.x, lv.artifact.y, '#fde047', 28);
        this.showToast('Golden Sun Artifact Claimed! Reach the Exit!');
        this.updateHUD();
      }

      // Auto-activate switches on step as well as [E]
      for (let i = 0; i < lv.switches.length; i++) {
        const sw = lv.switches[i];
        if (!sw.active && Math.hypot(p.x - sw.x, p.y - sw.y) <= p.r + 16) {
          this.activateSwitch(sw);
        }
      }

      // Nearby Prompt Check
      this.nearbyPrompt = null;
      for (let i = 0; i < lv.chests.length; i++) {
        if (!lv.chests[i].opened && Math.hypot(p.x - lv.chests[i].x, p.y - lv.chests[i].y) <= 52) {
          this.nearbyPrompt = { x: lv.chests[i].x, y: lv.chests[i].y - 34, text: '[E] Open Chest' };
        }
      }
      if (lv.bridgeLever && !lv.bridgeLever.pulled && Math.hypot(p.x - lv.bridgeLever.x, p.y - lv.bridgeLever.y) <= 52) {
        this.nearbyPrompt = { x: lv.bridgeLever.x, y: lv.bridgeLever.y - 34, text: '[E] Pull Bridge Lever' };
      }

      // Exit Portal Check
      if (Math.hypot(p.x - lv.exit.x, p.y - lv.exit.y) <= p.r + lv.exit.r - 6) {
        if (lv.exit.requiresArtifact && !this.hasArtifact) {
          this.showToast('Claim the Golden Sun Artifact first!');
        } else {
          this.completeLevel();
        }
      }

      // Smooth Camera
      const effW = this.viewW / this.camZoom;
      const effH = this.viewH / this.camZoom;
      const tx = clamp(p.x - effW / 2, 0, Math.max(0, lv.w - effW));
      const ty = clamp(p.y - effH / 2, 0, Math.max(0, lv.h - effH));
      this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 8);
      this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 8);
    }

    /* ===================================================================
       RENDERING
       =================================================================== */

    render(timeMs) {
      const ctx = this.ctx;
      const t = timeMs / 1000;
      const lv = this.level;
      ctx.clearRect(0, 0, this.viewW, this.viewH);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, this.viewH);
      bgGrad.addColorStop(0, lv.bgTop);
      bgGrad.addColorStop(1, lv.bgBot);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      ctx.save();
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-this.cam.x, -this.cam.y);

      // 1. Dirt/Stone Trails
      ctx.strokeStyle = lv.num === 3 ? 'rgba(148, 163, 184, 0.25)' : 'rgba(180, 148, 102, 0.34)';
      ctx.lineWidth = 54;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      lv.paths.forEach((poly) => {
        ctx.beginPath();
        poly.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      });

      // 2. River & Waterfall (Level 2)
      if (lv.river) {
        this.drawRiverAndWaterfall(ctx, lv.river, t);
      }

      // 3. Wooden Bridges
      lv.bridges.forEach((b) => {
        if (b.extended) {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 2;
          for (let bx = b.x + 12; bx < b.x + b.w; bx += 16) {
            ctx.beginPath();
            ctx.moveTo(bx, b.y);
            ctx.lineTo(bx, b.y + b.h);
            ctx.stroke();
          }
          ctx.fillStyle = '#b45309';
          ctx.fillRect(b.x, b.y - 4, b.w, 6);
          ctx.fillRect(b.x, b.y + b.h - 2, b.w, 6);
        } else {
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
          ctx.setLineDash([8, 6]);
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x, b.y, b.w, b.h);
          ctx.setLineDash([]);
        }
      });

      // 4. Switch Conduits (Level 3)
      if (lv.switches.length > 0 && lv.gate) {
        lv.switches.forEach((sw) => {
          ctx.strokeStyle = sw.active ? 'rgba(56, 189, 248, 0.85)' : 'rgba(148, 163, 184, 0.2)';
          ctx.lineWidth = sw.active ? 4 : 2;
          ctx.beginPath();
          ctx.moveTo(sw.x, sw.y);
          ctx.lineTo(lv.gate.x + 16, lv.gate.y + 65);
          ctx.stroke();
        });
      }

      // 5. Glowing Mushrooms
      lv.mushrooms.forEach((m, i) => {
        const glow = 0.45 + 0.25 * Math.sin(t * 2.5 + i);
        ctx.fillStyle = m.color;
        ctx.globalAlpha = glow * 0.3;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(m.x, m.y - 3, 6, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#fefce8';
        ctx.fillRect(m.x - 2, m.y - 3, 4, 6);
        ctx.globalAlpha = 1;
      });

      // 6. Ancient Walls & Locked Gate
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      lv.walls.forEach((w) => {
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, 6);
        ctx.fill();
        ctx.stroke();
      });

      if (lv.gate && lv.gate.locked) {
        ctx.fillStyle = lv.gate.isSwitchGate ? 'rgba(56, 189, 248, 0.4)' : '#78350f';
        ctx.fillRect(lv.gate.x, lv.gate.y, lv.gate.w, lv.gate.h);
        ctx.strokeStyle = lv.gate.isSwitchGate ? '#38bdf8' : '#fde047';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(lv.gate.x, lv.gate.y, lv.gate.w, lv.gate.h);
      }

      // 7. Exit Portal
      this.drawExitPortal(ctx, lv.exit, t);

      // 8. Bridge Lever & Switches
      if (lv.bridgeLever) {
        const bl = lv.bridgeLever;
        ctx.fillStyle = '#475569';
        ctx.fillRect(bl.x - 12, bl.y - 4, 24, 12);
        ctx.strokeStyle = bl.pulled ? '#34d399' : '#fde047';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bl.x, bl.y);
        ctx.lineTo(bl.x + (bl.pulled ? 10 : -10), bl.y - 18);
        ctx.stroke();
      }

      lv.switches.forEach((sw) => {
        ctx.fillStyle = sw.active ? '#38bdf8' : '#334155';
        ctx.strokeStyle = sw.active ? '#bae6fd' : '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // 9. Collectibles: Coins, Chests, Key, Artifact
      lv.coins.forEach((c, i) => {
        const bob = Math.sin(t * 4 + i) * 3;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(c.x, c.y + bob, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      lv.chests.forEach((ch) => {
        ctx.fillStyle = ch.opened ? '#451a03' : '#92400e';
        ctx.beginPath();
        ctx.roundRect(ch.x - 16, ch.y - 12, 32, 24, 4);
        ctx.fill();
        ctx.strokeStyle = ch.opened ? '#94a3b8' : '#fde047';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      });

      if (lv.key && !lv.key.collected) {
        const bob = Math.sin(t * 3.5) * 4;
        ctx.save();
        ctx.translate(lv.key.x, lv.key.y + bob);
        ctx.strokeStyle = '#fde047';
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(-5, 0, 6.5, 0, Math.PI * 2);
        ctx.moveTo(1.5, 0);
        ctx.lineTo(14, 0);
        ctx.moveTo(10, 0);
        ctx.lineTo(10, 6);
        ctx.stroke();
        ctx.restore();
      }

      if (lv.artifact && !lv.artifact.collected) {
        const bob = Math.sin(t * 3.5) * 5;
        ctx.save();
        ctx.translate(lv.artifact.x, lv.artifact.y + bob);
        ctx.fillStyle = '#fde047';
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 10. Hazards: Thorns & Moving Patrols
      lv.thorns.forEach((th) => {
        ctx.fillStyle = '#14532d';
        ctx.beginPath();
        ctx.arc(th.x, th.y, th.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 2.5;
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
          ctx.beginPath();
          ctx.moveTo(th.x + Math.cos(a) * (th.r - 6), th.y + Math.sin(a) * (th.r - 6));
          ctx.lineTo(th.x + Math.cos(a) * (th.r + 4), th.y + Math.sin(a) * (th.r + 4));
          ctx.stroke();
        }
      });

      lv.movers.forEach((mv) => {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(mv.x, mv.y, mv.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      });

      // 11. Player Explorer
      if (this.state !== 'MENU') {
        this.drawExplorer(ctx, t);
      }

      // 12. Rocks & Swaying Trees
      lv.rocks.forEach((rk) => {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, rk.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(rk.x - 4, rk.y - 4, rk.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      });

      lv.trees.forEach((tr, i) => {
        const sway = Math.sin(t * 1.5 + i) * 2.5;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(tr.x, tr.y + 10, tr.r, tr.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#065f46';
        ctx.beginPath();
        ctx.arc(tr.x + sway * 0.5, tr.y, tr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(tr.x + sway - 3, tr.y - 5, tr.r * 0.68, 0, Math.PI * 2);
        ctx.fill();
      });

      // 13. Butterflies, Fireflies & Particles
      this.butterflies.forEach((b) => {
        const wing = 3 + Math.abs(Math.sin(b.phase)) * 4;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(b.x - 3, b.y, wing, 3, 0.3, 0, Math.PI * 2);
        ctx.ellipse(b.x + 3, b.y, wing, 3, -0.3, 0, Math.PI * 2);
        ctx.fill();
      });

      this.fireflies.forEach((f) => {
        ctx.fillStyle = f.color;
        ctx.globalAlpha = 0.3 + 0.55 * Math.sin(f.phase);
        ctx.beginPath();
        ctx.arc(f.x, f.y, 2.3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      this.particles.forEach((pt) => {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // 14. Floating Prompt
      if (this.state === 'PLAYING' && this.nearbyPrompt) {
        ctx.save();
        ctx.font = '700 13px system-ui, sans-serif';
        const w = ctx.measureText(this.nearbyPrompt.text).width + 20;
        ctx.fillStyle = 'rgba(6, 24, 16, 0.9)';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(this.nearbyPrompt.x - w / 2, this.nearbyPrompt.y - 14, w, 26, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.nearbyPrompt.text, this.nearbyPrompt.x, this.nearbyPrompt.y - 1);
        ctx.restore();
      }

      ctx.restore();
    }

    drawRiverAndWaterfall(ctx, river, t) {
      const grad = ctx.createLinearGradient(river.x, 0, river.x + river.w, 0);
      grad.addColorStop(0, '#0369a1');
      grad.addColorStop(0.5, '#0ea5e9');
      grad.addColorStop(1, '#0369a1');
      ctx.fillStyle = grad;
      ctx.fillRect(river.x, river.y, river.w, river.h);

      // Flowing water streaks
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) {
        const rx = river.x + 18 + i * 18;
        const offset = (t * 95 + i * 60) % 120;
        for (let ry = offset; ry < river.h; ry += 120) {
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx, ry + 32);
          ctx.stroke();
        }
      }

      // Waterfall Crest Foam
      ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.beginPath();
      ctx.ellipse(river.x + river.w / 2, river.waterfallY, river.w * 0.56, 16 + Math.sin(t * 6) * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawExitPortal(ctx, ex, t) {
      const pulse = 1 + Math.sin(t * 4) * 0.1;
      ctx.save();
      ctx.translate(ex.x, ex.y);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, ex.r * 1.25 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, ex.r * 0.85, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#a7f3d0';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EXIT', 0, 0);
      ctx.restore();
    }

    drawExplorer(ctx, t) {
      const p = this.player;
      if (p.invuln > 0 && Math.floor(t * 14) % 2 === 0) return;

      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const swing = p.isMoving ? Math.sin(p.walkPhase) * 4 : 0;
      const bob = p.isMoving ? Math.abs(Math.sin(p.walkPhase)) * 2.2 : 0;

      // Boots
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(-4.5, 11 + swing * 0.5, 4, 2.8, 0, 0, Math.PI * 2);
      ctx.ellipse(4.5, 11 - swing * 0.5, 4, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Backpack
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(-p.dirX * 6 - 7, -6 - bob, 14, 14, 4);
      ctx.fill();

      // Explorer Shirt
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.roundRect(-9, -6 - bob, 18, 16, 5);
      ctx.fill();

      // Head & Safari Hat
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, -13 - bob, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ca8a04';
      ctx.beginPath();
      ctx.ellipse(0, -16 - bob, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -18 - bob, 7, Math.PI, 0);
      ctx.fill();

      ctx.restore();
    }

    loop(now) {
      const dt = Math.min((now - this.lastFrame) / 1000, 0.08);
      this.lastFrame = now;
      this.update(dt);
      this.render(now);
      window.requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    new MiniJungleGame();
  });
})();

