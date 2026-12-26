/**
 * ===================================================================
 * MOONLIGHT LIGHTHOUSE - 2D Atmospheric Island Adventure
 * ArcadeVerse Contribution
 * 100% Pure Vanilla JS (ES6+), HTML5 Canvas, Web Audio API
 * Zero External Dependencies, Zero CDNs, Zero Unicode Emojis
 * ===================================================================
 */

(function () {
  'use strict';

  /* ===================================================================
     1. AUDIO MANAGER (PROCEDURAL WEB AUDIO API)
     =================================================================== */

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.isMuted = false;
      this.volume = 0.65;
      this.loadPreferences();
    }

    loadPreferences() {
      try {
        const muted = localStorage.getItem('av_sound_muted');
        if (muted !== null) this.isMuted = JSON.parse(muted) === true;
        const vol = localStorage.getItem('av_master_volume');
        if (vol !== null) {
          const parsed = parseFloat(vol);
          if (!isNaN(parsed) && parsed >= 0 && parsed <= 1) this.volume = parsed;
        }
      } catch (e) {
        // Ignore storage errors
      }
    }

    ensureContext() {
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

    playTone(freq, endFreq, duration, type = 'sine', gainVal = 0.25, delay = 0) {
      if (this.isMuted) return;
      this.ensureContext();
      if (!this.ctx) return;

      const start = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
      }

      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(start);
      osc.stop(start + duration + 0.02);
    }

    playClick() {
      this.playTone(680, 420, 0.05, 'sine', 0.16);
    }

    playPickup() {
      this.playTone(523.25, 523.25, 0.12, 'triangle', 0.22, 0);
      this.playTone(659.25, 659.25, 0.14, 'triangle', 0.22, 0.08);
      this.playTone(783.99, 1046.5, 0.24, 'sine', 0.25, 0.16);
    }

    playLever() {
      this.playTone(180, 110, 0.12, 'square', 0.14, 0);
      this.playTone(340, 460, 0.18, 'triangle', 0.18, 0.06);
    }

    playUnlock() {
      this.playTone(260, 390, 0.16, 'triangle', 0.22, 0);
      this.playTone(520, 780, 0.28, 'sine', 0.24, 0.12);
    }

    playDial() {
      this.playTone(440, 560, 0.06, 'sine', 0.18);
    }

    playBeaconIgnite() {
      const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      notes.forEach((n, idx) => {
        this.playTone(n, n * 1.02, 0.6, 'sine', 0.22, idx * 0.11);
      });
    }
  }

  /* ===================================================================
     2. COLLISION & GEOMETRY HELPERS
     =================================================================== */

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function resolveCircleAABB(circle, rect) {
    const closestX = clamp(circle.x, rect.x, rect.x + rect.w);
    const closestY = clamp(circle.y, rect.y, rect.y + rect.h);
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < circle.r * circle.r) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = circle.r - dist;
        circle.x += (dx / dist) * overlap;
        circle.y += (dy / dist) * overlap;
      } else {
        const leftPen = circle.x - rect.x;
        const rightPen = rect.x + rect.w - circle.x;
        const topPen = circle.y - rect.y;
        const bottomPen = rect.y + rect.h - circle.y;
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) circle.x = rect.x - circle.r;
        else if (minPen === rightPen) circle.x = rect.x + rect.w + circle.r;
        else if (minPen === topPen) circle.y = rect.y - circle.r;
        else circle.y = rect.y + rect.h + circle.r;
      }
    }
  }

  function resolveCircleCircle(c1, c2) {
    const dx = c1.x - c2.x;
    const dy = c1.y - c2.y;
    const minDist = c1.r + c2.r;
    const distSq = dx * dx + dy * dy;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = minDist - dist;
      c1.x += (dx / dist) * overlap;
      c1.y += (dy / dist) * overlap;
    }
  }

  function drawOrganicBlob(ctx, points) {
    if (points.length < 3) return;
    ctx.beginPath();
    const firstMidX = (points[points.length - 1][0] + points[0][0]) / 2;
    const firstMidY = (points[points.length - 1][1] + points[0][1]) / 2;
    ctx.moveTo(firstMidX, firstMidY);
    for (let i = 0; i < points.length; i++) {
      const next = points[(i + 1) % points.length];
      const midX = (points[i][0] + next[0]) / 2;
      const midY = (points[i][1] + next[1]) / 2;
      ctx.quadraticCurveTo(points[i][0], points[i][1], midX, midY);
    }
    ctx.closePath();
  }

  /* ===================================================================
     3. MAIN GAME ENGINE
     =================================================================== */

  class MoonlightLighthouseGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.container = document.getElementById('game-container');

      // DOM Elements
      this.hud = document.getElementById('hud');
      this.hudObjective = document.getElementById('hud-objective');
      this.hudProgressPill = document.getElementById('hud-progress-pill');
      this.hudPartsCount = document.getElementById('hud-parts-count');
      this.hudTimer = document.getElementById('hud-timer');

      this.slotKey = document.getElementById('slot-key');
      this.slotCoil = document.getElementById('slot-coil');
      this.slotLens = document.getElementById('slot-lens');
      this.slotCore = document.getElementById('slot-core');

      this.dialogueBox = document.getElementById('dialogue-box');
      this.dialogueSpeaker = document.getElementById('dialogue-speaker');
      this.dialogueText = document.getElementById('dialogue-text');

      this.touchControls = document.getElementById('touch-controls');

      this.screenMenu = document.getElementById('screen-menu');
      this.screenHow = document.getElementById('screen-how');
      this.screenRepair = document.getElementById('screen-repair');
      this.screenPause = document.getElementById('screen-pause');
      this.screenVictory = document.getElementById('screen-victory');

      this.menuBestTime = document.getElementById('menu-best-time');
      this.vicTime = document.getElementById('vic-time');
      this.vicBest = document.getElementById('vic-best');

      this.iconSoundOn = document.getElementById('icon-sound-on');
      this.iconSoundOff = document.getElementById('icon-sound-off');

      // Repair Puzzle DOM
      this.repairSlots = {
        core: document.getElementById('repair-slot-core'),
        coil: document.getElementById('repair-slot-coil'),
        lens: document.getElementById('repair-slot-lens')
      };
      this.repairStatus = {
        core: document.getElementById('status-core'),
        coil: document.getElementById('status-coil'),
        lens: document.getElementById('status-lens')
      };
      this.dialButtons = [
        document.getElementById('dial-0'),
        document.getElementById('dial-1'),
        document.getElementById('dial-2')
      ];
      this.btnIgnite = document.getElementById('btn-ignite');

      // Audio
      this.sound = new SoundEngine();

      // World & Responsive Camera
      this.worldW = 1900;
      this.worldH = 1320;
      this.viewW = 1280;
      this.viewH = 720;
      this.camZoom = 1;
      this.cam = { x: 0, y: 0 };

      // Game State
      this.state = 'MENU'; // MENU, PLAYING, PAUSED, REPAIR, VICTORY_SEQ, VICTORY
      this.elapsedTime = 0;
      this.bestTime = this.loadBestTime();
      this.victorySeqTimer = 0;
      this.beamAngle = -0.35;

      // Input
      this.keys = {};
      this.touchDir = { up: false, down: false, left: false, right: false };

      // Ambient Arrays
      this.stars = this.createStars(160);
      this.clouds = this.createClouds(6);
      this.fireflies = this.createFireflies(54);
      this.particles = [];

      // Timing
      this.lastFrame = performance.now();

      this.initWorldData();
      this.setupCanvas();
      this.setupEvents();
      this.updateSoundUI();
      this.updateMenuBestTime();

      window.requestAnimationFrame((t) => this.loop(t));
    }

    initWorldData() {
      // Player Explorer
      this.player = {
        x: 960,
        y: 1080,
        r: 15,
        speed: 235,
        dirX: 0,
        dirY: -1,
        walkPhase: 0,
        isMoving: false,
        lanternGlow: 0
      };

      // Inventory & Puzzle Flags
      this.inventory = {
        key: false,
        coil: false,
        lens: false,
        core: false
      };

      this.puzzles = {
        caveUnlocked: false,
        levers: [false, false, false],
        shrineOpen: false,
        installed: { core: false, coil: false, lens: false },
        dials: [90, 180, 270],
        lighthouseLit: false
      };

      // Organic Island Coastline Polygons
      this.sandShorePoints = [
        [280, 740], [230, 920], [320, 1080], [580, 1170], [960, 1190],
        [1360, 1175], [1630, 1070], [1680, 860], [1640, 560], [1480, 340],
        [1200, 230], [950, 210], [680, 250], [420, 360], [280, 540]
      ];

      this.grassLandPoints = [
        [330, 720], [310, 890], [430, 1020], [720, 1065], [960, 1075],
        [1240, 1055], [1500, 975], [1590, 780], [1570, 530], [1410, 360],
        [1160, 270], [950, 255], [710, 285], [470, 390], [340, 550]
      ];

      // Solid Rectangles (Cave walls, gates, lighthouse base)
      this.caveWallRects = [
        { x: 1270, y: 420, w: 340, h: 32 },
        { x: 1270, y: 420, w: 32, h: 340 },
        { x: 1578, y: 420, w: 32, h: 340 },
        { x: 1270, y: 730, w: 118, h: 30 },
        { x: 1492, y: 730, w: 118, h: 30 }
      ];

      this.caveGateRect = { x: 1388, y: 730, w: 104, h: 30 };
      this.shrineGateRect = { x: 560, y: 420, w: 130, h: 24 };
      this.lighthouseRect = { x: 895, y: 270, w: 130, h: 105 };

      this.streamPoints = [
        [340, 680], [420, 740], [440, 840], [390, 960], [310, 1050]
      ];

      // Trees (swaying layered pines)
      this.trees = [
        { x: 350, y: 580, r: 22, scale: 1.05, phase: 0.2 },
        { x: 380, y: 440, r: 24, scale: 1.15, phase: 1.1 },
        { x: 470, y: 690, r: 20, scale: 0.95, phase: 2.3 },
        { x: 500, y: 520, r: 22, scale: 1.05, phase: 0.7 },
        { x: 530, y: 360, r: 22, scale: 1.0, phase: 1.8 },
        { x: 735, y: 640, r: 22, scale: 1.1, phase: 2.9 },
        { x: 745, y: 470, r: 20, scale: 0.95, phase: 0.5 },
        { x: 780, y: 320, r: 22, scale: 1.05, phase: 1.4 },
        { x: 1140, y: 330, r: 22, scale: 1.05, phase: 2.1 },
        { x: 1185, y: 490, r: 20, scale: 0.95, phase: 0.9 },
        { x: 1205, y: 650, r: 22, scale: 1.1, phase: 1.6 }
      ];

      // Coastal Rocks & Boulders
      this.rocks = [
        { x: 1520, y: 1030, r: 24 },
        { x: 1585, y: 970, r: 18 },
        { x: 530, y: 990, r: 20 },
        { x: 840, y: 405, r: 18 },
        { x: 1080, y: 405, r: 18 },
        { x: 1350, y: 560, r: 20 },
        { x: 1530, y: 600, r: 22 },
        { x: 245, y: 820, r: 24 },
        { x: 1645, y: 740, r: 26 }
      ];

      // Pathway Lanterns
      this.pathLanterns = [
        { x: 880, y: 520 },
        { x: 1040, y: 520 },
        { x: 880, y: 710 },
        { x: 1040, y: 710 },
        { x: 895, y: 930 },
        { x: 1025, y: 930 }
      ];

      // Glowing Flowers & Mushrooms
      this.bioPlants = [
        { x: 400, y: 640, color: '#38bdf8', kind: 'flower' },
        { x: 495, y: 600, color: '#34d399', kind: 'mushroom' },
        { x: 630, y: 495, color: '#38bdf8', kind: 'flower' },
        { x: 655, y: 365, color: '#c084fc', kind: 'flower' },
        { x: 325, y: 815, color: '#38bdf8', kind: 'mushroom' },
        { x: 1345, y: 485, color: '#38bdf8', kind: 'crystal' },
        { x: 1535, y: 500, color: '#34d399', kind: 'crystal' },
        { x: 1410, y: 640, color: '#38bdf8', kind: 'crystal' },
        { x: 855, y: 465, color: '#fde047', kind: 'flower' },
        { x: 1065, y: 465, color: '#fde047', kind: 'flower' }
      ];

      this.regionLabels = [
        { x: 960, y: 1125, text: 'MOONLIT LANDING' },
        { x: 1465, y: 1060, text: 'EAST BEACH' },
        { x: 315, y: 885, text: 'WEST SHORE PIER' },
        { x: 545, y: 590, text: 'ANCIENT FOREST' },
        { x: 1440, y: 790, text: 'ECHOING SEA CAVE' },
        { x: 960, y: 465, text: 'LIGHTHOUSE GROUNDS' }
      ];

      // Interactables
      this.interactables = [
        { id: 'sign_beach', x: 1035, y: 1040, r: 46, label: 'Read Explorer Signpost', active: true },
        { id: 'item_key', x: 1465, y: 1015, r: 48, label: 'Take Rusty Brass Key', active: true },
        { id: 'gate_cave', x: 1440, y: 755, r: 58, label: 'Inspect Locked Cave Gate', active: true },
        { id: 'item_coil', x: 1440, y: 515, r: 48, label: 'Collect Dynamo Copper Coil', active: true },
        { id: 'lever_0', x: 395, y: 615, r: 48, label: 'Pull Moonstone Lever I', active: true },
        { id: 'lever_1', x: 645, y: 575, r: 48, label: 'Pull Moonstone Lever II', active: true },
        { id: 'lever_2', x: 435, y: 470, r: 48, label: 'Pull Moonstone Lever III', active: true },
        { id: 'item_lens', x: 625, y: 345, r: 48, label: 'Collect Prismatic Fresnel Lens', active: true },
        { id: 'item_core', x: 285, y: 905, r: 48, label: 'Collect Aether Fuel Core', active: true },
        { id: 'console_lighthouse', x: 960, y: 405, r: 60, label: 'Open Lighthouse Repair Console', active: true }
      ];

      this.activeDialogue = null;
      this.nearbyInteractable = null;
    }

    createStars(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random(),
          y: Math.random() * 0.34,
          r: 0.7 + Math.random() * 1.6,
          phase: Math.random() * Math.PI * 2,
          speed: 1.2 + Math.random() * 2.2
        });
      }
      return list;
    }

    createClouds(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random(),
          y: 0.06 + Math.random() * 0.16,
          w: 110 + Math.random() * 140,
          speed: 0.004 + Math.random() * 0.006
        });
      }
      return list;
    }

    createFireflies(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: 300 + Math.random() * 1280,
          y: 280 + Math.random() * 820,
          vx: (Math.random() - 0.5) * 22,
          vy: (Math.random() - 0.5) * 22,
          phase: Math.random() * Math.PI * 2,
          color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#38bdf8' : '#34d399'
        });
      }
      return list;
    }

    spawnBurst(x, y, color, count = 18) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 130;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.6 + Math.random() * 0.5,
          maxLife: 1.0,
          r: 2 + Math.random() * 3.5,
          color
        });
      }
    }

    loadBestTime() {
      try {
        const raw = localStorage.getItem('arcadeverse_moonlight_best_time');
        if (!raw) return null;
        const num = parseFloat(raw);
        return !isNaN(num) && num > 0 ? num : null;
      } catch (e) {
        return null;
      }
    }

    saveBestTime(sec) {
      if (this.bestTime === null || sec < this.bestTime) {
        this.bestTime = sec;
        try {
          localStorage.setItem('arcadeverse_moonlight_best_time', JSON.stringify(sec));
        } catch (e) {}
      }
    }

    formatTime(sec) {
      const total = Math.max(0, Math.floor(sec));
      const m = Math.floor(total / 60);
      const s = total % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    updateMenuBestTime() {
      this.menuBestTime.textContent = this.bestTime !== null ? this.formatTime(this.bestTime) : '--:--';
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

        const scaleX = this.viewW / 1280;
        const scaleY = this.viewH / 760;
        this.camZoom = clamp(Math.min(scaleX, scaleY), 0.72, 1.15);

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
        this.startNewGame();
      });

      document.getElementById('btn-how-to-play').addEventListener('click', () => {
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
        this.startNewGame();
      });

      document.getElementById('btn-menu-pause').addEventListener('click', () => {
        this.sound.playClick();
        this.returnToMenu();
      });

      document.getElementById('btn-play-again').addEventListener('click', () => {
        this.sound.playClick();
        this.startNewGame();
      });

      document.getElementById('btn-menu-victory').addEventListener('click', () => {
        this.sound.playClick();
        this.returnToMenu();
      });

      document.getElementById('btn-dialogue-next').addEventListener('click', () => {
        this.sound.playClick();
        this.closeDialogue();
      });

      document.getElementById('btn-close-repair').addEventListener('click', () => {
        this.sound.playClick();
        this.closeRepairModal();
      });

      Object.keys(this.repairSlots).forEach((part) => {
        this.repairSlots[part].addEventListener('click', () => {
          if (this.inventory[part] && !this.puzzles.installed[part]) {
            this.puzzles.installed[part] = true;
            this.sound.playPickup();
            this.refreshRepairModal();
          }
        });
      });

      this.dialButtons.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          this.puzzles.dials[idx] = (this.puzzles.dials[idx] + 90) % 360;
          this.sound.playDial();
          this.refreshRepairModal();
        });
      });

      this.btnIgnite.addEventListener('click', () => {
        if (this.isRepairReady()) {
          this.triggerLighthouseVictory();
        }
      });

      // Touch D-Pad
      document.querySelectorAll('.dpad-btn').forEach((btn) => {
        const dir = btn.dataset.dir;
        const setDir = (val) => { this.touchDir[dir] = val; };
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); setDir(true); });
        btn.addEventListener('pointerup', () => setDir(false));
        btn.addEventListener('pointerleave', () => setDir(false));
        btn.addEventListener('pointercancel', () => setDir(false));
      });

      document.getElementById('btn-touch-interact').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.activeDialogue) this.closeDialogue();
        else if (this.state === 'PLAYING') this.handleInteract();
      });

      // Keyboard Controls
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        this.keys[code] = true;

        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }

        if (code === 'KeyP' || code === 'Escape') {
          if (!this.screenHow.classList.contains('hidden')) {
            this.screenHow.classList.add('hidden');
          } else if (this.state === 'REPAIR') {
            this.closeRepairModal();
          } else if (this.state === 'PLAYING') {
            this.pauseGame();
          } else if (this.state === 'PAUSED') {
            this.resumeGame();
          }
          return;
        }

        if (code === 'KeyR') {
          if (this.state === 'PAUSED' || this.state === 'VICTORY') {
            this.startNewGame();
          }
          return;
        }

        if (code === 'Space' || code === 'Enter') {
          if (this.activeDialogue) {
            this.sound.playClick();
            this.closeDialogue();
          } else if (this.state === 'MENU' && this.screenHow.classList.contains('hidden')) {
            this.sound.playClick();
            this.startNewGame();
          }
          return;
        }

        if (code === 'KeyE' && this.state === 'PLAYING') {
          if (this.activeDialogue) this.closeDialogue();
          else this.handleInteract();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      // ArcadeVerse Hub Bridge
      window.addEventListener('message', (e) => {
        if (!e.data || typeof e.data !== 'object') return;
        if (e.data.type === 'ARCADEVERSE_PAUSE') {
          if (this.state === 'PLAYING') this.pauseGame();
        } else if (e.data.type === 'ARCADEVERSE_RESUME') {
          if (this.state === 'PAUSED') this.resumeGame();
        } else if (e.data.type === 'ARCADEVERSE_TEARDOWN') {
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
      if (this.sound.isMuted) {
        this.iconSoundOn.classList.add('hidden');
        this.iconSoundOff.classList.remove('hidden');
      } else {
        this.iconSoundOn.classList.remove('hidden');
        this.iconSoundOff.classList.add('hidden');
      }
    }

    startNewGame() {
      this.sound.ensureContext();
      this.initWorldData();
      this.elapsedTime = 0;
      this.victorySeqTimer = 0;
      this.particles = [];
      this.keys = {};

      const effW = this.viewW / this.camZoom;
      const effH = this.viewH / this.camZoom;
      this.cam.x = clamp(this.player.x - effW / 2, 0, Math.max(0, this.worldW - effW));
      this.cam.y = clamp(this.player.y - effH / 2, 0, Math.max(0, this.worldH - effH));

      this.screenMenu.classList.add('hidden');
      this.screenHow.classList.add('hidden');
      this.screenPause.classList.add('hidden');
      this.screenRepair.classList.add('hidden');
      this.screenVictory.classList.add('hidden');
      this.hud.classList.remove('hidden');

      this.state = 'PLAYING';
      this.updateHUD();
      this.showDialogue(
        'EXPLORER',
        'I have landed on Moonstone Isle. The great lighthouse stands dark—I need to recover its 3 missing components from the cave, forest shrine, and west pier.'
      );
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
      this.closeDialogue();
      this.screenPause.classList.add('hidden');
      this.screenRepair.classList.add('hidden');
      this.screenVictory.classList.add('hidden');
      this.hud.classList.add('hidden');
      this.screenMenu.classList.remove('hidden');
      this.updateMenuBestTime();
    }

    showDialogue(speaker, text) {
      this.activeDialogue = { speaker, text };
      this.dialogueSpeaker.textContent = speaker;
      this.dialogueText.textContent = text;
      this.dialogueBox.classList.remove('hidden');
    }

    closeDialogue() {
      this.activeDialogue = null;
      this.dialogueBox.classList.add('hidden');
    }

    updateHUD() {
      const partsCount =
        (this.inventory.coil ? 1 : 0) +
        (this.inventory.lens ? 1 : 0) +
        (this.inventory.core ? 1 : 0);

      this.hudPartsCount.textContent = String(partsCount);
      if (this.hudProgressPill) {
        this.hudProgressPill.textContent = `${partsCount} / 3 PARTS`;
      }
      this.hudTimer.textContent = this.formatTime(this.elapsedTime);

      this.slotKey.classList.toggle('collected', this.inventory.key);
      this.slotCoil.classList.toggle('collected', this.inventory.coil);
      this.slotLens.classList.toggle('collected', this.inventory.lens);
      this.slotCore.classList.toggle('collected', this.inventory.core);

      if (this.puzzles.lighthouseLit) {
        this.hudObjective.textContent = 'Beacon restored! Watch the midnight ocean shine.';
      } else if (partsCount === 3) {
        this.hudObjective.textContent = 'All 3 components found! Return to the North Lighthouse entrance.';
      } else if (!this.inventory.key && !this.puzzles.caveUnlocked) {
        this.hudObjective.textContent = 'Search East Beach for the Cave Key, or explore West Shore & Forest.';
      } else if (this.inventory.key && !this.puzzles.caveUnlocked) {
        this.hudObjective.textContent = 'Unlock the Echoing Sea Cave gate on the East Cliff.';
      } else {
        this.hudObjective.textContent = `Recover missing parts (${partsCount}/3) from Cave, Shrine & West Pier.`;
      }
    }

    /* ===================================================================
       INTERACTIONS & PUZZLES
       =================================================================== */

    handleInteract() {
      if (!this.nearbyInteractable) return;
      const item = this.nearbyInteractable;

      switch (item.id) {
        case 'sign_beach':
          this.sound.playClick();
          this.showDialogue(
            'ISLAND SIGNPOST',
            'North: Lighthouse Grounds | West: Pier Bridge & Ancient Forest Levers | East: Shipwreck Beach & Sea Cave.'
          );
          break;

        case 'item_key':
          this.inventory.key = true;
          item.active = false;
          this.sound.playPickup();
          this.spawnBurst(item.x, item.y, '#fde047', 24);
          this.showDialogue('KEY ACQUIRED', 'Found the Rusty Brass Key! Use it to unlock the Echoing Sea Cave gate to the north-east.');
          this.updateHUD();
          break;

        case 'gate_cave':
          if (this.puzzles.caveUnlocked) return;
          if (this.inventory.key) {
            this.puzzles.caveUnlocked = true;
            item.active = false;
            this.sound.playUnlock();
            this.spawnBurst(item.x, item.y, '#38bdf8', 30);
            this.showDialogue('CAVE UNLOCKED', 'The Rusty Brass Key turns with a heavy click. The Echoing Sea Cave is now open!');
            this.updateHUD();
          } else {
            this.sound.playClick();
            this.showDialogue('LOCKED CAVE GATE', 'The iron gate is locked tight. Search the sandy East Beach for a key.');
          }
          break;

        case 'item_coil':
          this.inventory.coil = true;
          item.active = false;
          this.sound.playPickup();
          this.spawnBurst(item.x, item.y, '#38bdf8', 26);
          this.showDialogue('COMPONENT RECOVERED', 'Collected the Dynamo Copper Coil from the crystal cavern!');
          this.updateHUD();
          break;

        case 'lever_0':
        case 'lever_1':
        case 'lever_2': {
          const idx = parseInt(item.id.split('_')[1], 10);
          if (!this.puzzles.levers[idx]) {
            this.puzzles.levers[idx] = true;
            item.active = false;
            this.sound.playLever();
            this.spawnBurst(item.x, item.y, '#34d399', 20);

            const pulledCount = this.puzzles.levers.filter(Boolean).length;
            if (pulledCount === 3) {
              this.puzzles.shrineOpen = true;
              this.sound.playUnlock();
              this.spawnBurst(this.shrineGateRect.x + 65, this.shrineGateRect.y + 12, '#34d399', 34);
              this.showDialogue('SHRINE UNLOCKED', 'All 3 Moonstone Levers activated! The Forest Shrine barrier has dissolved.');
            } else {
              this.showDialogue('MOONSTONE LEVER', `Ancient conduit powered (${pulledCount}/3). Pull the remaining levers in the forest.`);
            }
          }
          break;
        }

        case 'item_lens':
          this.inventory.lens = true;
          item.active = false;
          this.sound.playPickup();
          this.spawnBurst(item.x, item.y, '#fde047', 26);
          this.showDialogue('COMPONENT RECOVERED', 'Collected the Prismatic Fresnel Lens from the Forest Shrine!');
          this.updateHUD();
          break;

        case 'item_core':
          this.inventory.core = true;
          item.active = false;
          this.sound.playPickup();
          this.spawnBurst(item.x, item.y, '#34d399', 26);
          this.showDialogue('COMPONENT RECOVERED', 'Collected the Aether Fuel Core from the West Shore Pier!');
          this.updateHUD();
          break;

        case 'console_lighthouse':
          this.sound.playClick();
          this.openRepairModal();
          break;
      }
    }

    openRepairModal() {
      this.state = 'REPAIR';
      this.keys = {};
      this.screenRepair.classList.remove('hidden');
      this.refreshRepairModal();
    }

    closeRepairModal() {
      this.screenRepair.classList.add('hidden');
      this.lastFrame = performance.now();
      this.state = 'PLAYING';
    }

    isRepairReady() {
      const ins = this.puzzles.installed;
      const dialsAligned = this.puzzles.dials.every((deg) => deg === 0);
      return ins.core && ins.coil && ins.lens && dialsAligned;
    }

    refreshRepairModal() {
      ['core', 'coil', 'lens'].forEach((part) => {
        const slot = this.repairSlots[part];
        const status = this.repairStatus[part];
        slot.classList.remove('available', 'installed');

        if (this.puzzles.installed[part]) {
          slot.classList.add('installed');
          status.textContent = 'INSTALLED';
        } else if (this.inventory[part]) {
          slot.classList.add('available');
          status.textContent = 'CLICK TO INSTALL';
        } else {
          status.textContent = 'MISSING';
        }
      });

      this.dialButtons.forEach((btn, idx) => {
        const deg = this.puzzles.dials[idx];
        const needle = btn.querySelector('.dial-needle');
        needle.style.transform = `rotate(${deg}deg)`;
        btn.classList.toggle('aligned', deg === 0);
      });

      this.btnIgnite.disabled = !this.isRepairReady();
    }

    triggerLighthouseVictory() {
      this.puzzles.lighthouseLit = true;
      this.screenRepair.classList.add('hidden');
      this.closeDialogue();
      this.sound.playBeaconIgnite();
      this.saveBestTime(this.elapsedTime);
      this.updateHUD();

      this.state = 'VICTORY_SEQ';
      this.victorySeqTimer = 0;

      const score = Math.max(100, Math.round(5000 - this.elapsedTime * 10));
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({
          type: 'ARCADEVERSE_SCORE_SUBMIT',
          game: 'moonlight-lighthouse',
          score
        }, '*');
      }
    }

    /* ===================================================================
       UPDATE LOOP
       =================================================================== */

    update(dt) {
      for (let i = 0; i < this.clouds.length; i++) {
        this.clouds[i].x = (this.clouds[i].x + this.clouds[i].speed * dt) % 1.2;
      }

      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        f.phase += dt * 2.2;
        f.x += (f.vx + Math.sin(f.phase) * 10) * dt;
        f.y += (f.vy + Math.cos(f.phase * 0.8) * 10) * dt;
        if (f.x < 280 || f.x > 1620) f.vx *= -1;
        if (f.y < 260 || f.y > 1140) f.vy *= -1;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      const effW = this.viewW / this.camZoom;
      const effH = this.viewH / this.camZoom;

      if (this.state === 'VICTORY_SEQ') {
        this.victorySeqTimer += dt;
        this.beamAngle += dt * 0.85;

        const targetCamX = clamp(960 - effW / 2, 0, Math.max(0, this.worldW - effW));
        const targetCamY = clamp(250 - effH / 2, 0, Math.max(0, this.worldH - effH));
        this.cam.x += (targetCamX - this.cam.x) * Math.min(1, dt * 3);
        this.cam.y += (targetCamY - this.cam.y) * Math.min(1, dt * 3);

        if (this.victorySeqTimer >= 3.8) {
          this.state = 'VICTORY';
          this.vicTime.textContent = this.formatTime(this.elapsedTime);
          this.vicBest.textContent = this.formatTime(this.bestTime !== null ? this.bestTime : this.elapsedTime);
          this.screenVictory.classList.remove('hidden');
        }
        return;
      }

      if (this.state === 'VICTORY' || this.state === 'MENU') {
        this.beamAngle += dt * 0.65;
        return;
      }

      if (this.state !== 'PLAYING') return;

      this.elapsedTime += dt;
      this.hudTimer.textContent = this.formatTime(this.elapsedTime);

      // Movement Input
      let moveX = 0;
      let moveY = 0;
      if (this.keys.KeyW || this.keys.ArrowUp || this.touchDir.up) moveY -= 1;
      if (this.keys.KeyS || this.keys.ArrowDown || this.touchDir.down) moveY += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft || this.touchDir.left) moveX -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight || this.touchDir.right) moveX += 1;

      this.player.isMoving = moveX !== 0 || moveY !== 0;

      if (this.player.isMoving) {
        const len = Math.hypot(moveX, moveY);
        moveX /= len;
        moveY /= len;
        this.player.dirX = moveX;
        this.player.dirY = moveY;
        this.player.x += moveX * this.player.speed * dt;
        this.player.y += moveY * this.player.speed * dt;
        this.player.walkPhase += dt * 13;
      }

      this.player.lanternGlow += dt * 3.8;

      // Island Walkable Bounds
      this.player.x = clamp(this.player.x, 265, 1630);
      this.player.y = clamp(this.player.y, 260, 1150);

      // Collisions
      for (let i = 0; i < this.caveWallRects.length; i++) {
        resolveCircleAABB(this.player, this.caveWallRects[i]);
      }
      if (!this.puzzles.caveUnlocked) {
        resolveCircleAABB(this.player, this.caveGateRect);
      }
      if (!this.puzzles.shrineOpen) {
        resolveCircleAABB(this.player, this.shrineGateRect);
      }
      resolveCircleAABB(this.player, this.lighthouseRect);

      for (let i = 0; i < this.trees.length; i++) {
        resolveCircleCircle(this.player, this.trees[i]);
      }
      for (let i = 0; i < this.rocks.length; i++) {
        resolveCircleCircle(this.player, this.rocks[i]);
      }

      // Nearby Interactable
      this.nearbyInteractable = null;
      let bestDist = Infinity;
      for (let i = 0; i < this.interactables.length; i++) {
        const item = this.interactables[i];
        if (!item.active) continue;
        if (item.id === 'item_lens' && !this.puzzles.shrineOpen) continue;
        const d = Math.hypot(this.player.x - item.x, this.player.y - item.y);
        if (d <= item.r && d < bestDist) {
          bestDist = d;
          this.nearbyInteractable = item;
        }
      }

      // Smooth Camera Follow
      const targetCamX = clamp(this.player.x - effW / 2, 0, Math.max(0, this.worldW - effW));
      const targetCamY = clamp(this.player.y - effH / 2, 0, Math.max(0, this.worldH - effH));
      this.cam.x += (targetCamX - this.cam.x) * Math.min(1, dt * 8);
      this.cam.y += (targetCamY - this.cam.y) * Math.min(1, dt * 8);
    }

    /* ===================================================================
       RENDERING
       =================================================================== */

    render(timeMs) {
      const ctx = this.ctx;
      const t = timeMs / 1000;
      ctx.clearRect(0, 0, this.viewW, this.viewH);

      // 1. Rich Twilight Sky & Deep Sapphire Ocean (Screen Space Backdrop)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, this.viewH);
      bgGrad.addColorStop(0, '#071026');
      bgGrad.addColorStop(0.22, '#0f2147');
      bgGrad.addColorStop(0.32, '#0c2a56');
      bgGrad.addColorStop(1, '#061838');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Twinkling Stars
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const sx = ((s.x * this.viewW * 1.25 - this.cam.x * 0.05) % this.viewW + this.viewW) % this.viewW;
        const sy = s.y * this.viewH;
        const alpha = 0.35 + 0.6 * Math.sin(t * s.speed + s.phase);
        ctx.fillStyle = `rgba(226, 232, 240, ${Math.max(0.15, alpha)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drifting Night Clouds
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        const cx = (c.x * (this.viewW + 300)) - 150;
        const cy = c.y * this.viewH;
        ctx.fillStyle = 'rgba(148, 163, 184, 0.07)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, c.w, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - c.w * 0.35, cy + 5, c.w * 0.5, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Luminous Full Moon + Ocean Reflection
      const moonX = this.viewW * 0.8 - this.cam.x * 0.04;
      const moonY = this.viewH * 0.13;
      const moonHalo = ctx.createRadialGradient(moonX, moonY, 16, moonX, moonY, 125);
      moonHalo.addColorStop(0, 'rgba(254, 249, 195, 0.65)');
      moonHalo.addColorStop(0.45, 'rgba(56, 189, 248, 0.16)');
      moonHalo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 125, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 32, 0, Math.PI * 2);
      ctx.fill();

      // Subtle Moon Craters
      ctx.fillStyle = 'rgba(202, 138, 4, 0.16)';
      ctx.beginPath();
      ctx.arc(moonX - 10, moonY - 6, 6, 0, Math.PI * 2);
      ctx.arc(moonX + 11, moonY + 7, 8, 0, Math.PI * 2);
      ctx.arc(moonX + 3, moonY - 14, 4, 0, Math.PI * 2);
      ctx.fill();

      // World Space Transform with Responsive Zoom
      ctx.save();
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-this.cam.x, -this.cam.y);

      // 2. Ocean Waves & Moonlight Water Shimmer
      this.drawOceanWaves(ctx, t);

      // 3. Organic Island Coastline, Sand, Grass, Creek, Bridge & Trails
      this.drawIslandTerrain(ctx, t);

      // 4. Forest Energy Conduits & Gates
      this.drawForestConduitsAndGates(ctx, t);

      // 5. Echoing Sea Cave
      this.drawCave(ctx, t);

      // 6. Grand Lighthouse Landmark
      this.drawLighthouse(ctx, t);

      // 7. Pathway Lanterns, Bioluminescent Plants & Collectibles
      this.drawPathLanterns(ctx, t);
      this.drawBioPlants(ctx, t);
      this.drawInteractables(ctx, t);

      // 8. Explorer Character
      if (this.state !== 'MENU') {
        this.drawExplorer(ctx, t);
      }

      // 9. Swaying Trees & Coastal Rocks
      this.drawEnvironmentProps(ctx, t);

      // 10. Region Landmarks, Fireflies & Particles
      this.drawRegionLabels(ctx);
      this.drawFirefliesAndParticles(ctx);

      // 11. Volumetric Rotating Lighthouse Beam
      if (this.puzzles.lighthouseLit) {
        this.drawLighthouseBeam(ctx);
      }

      // 12. Floating Interaction Prompt
      if (this.state === 'PLAYING' && this.nearbyInteractable && !this.activeDialogue) {
        this.drawInteractionPrompt(ctx, this.nearbyInteractable);
      }

      ctx.restore();
    }

    drawOceanWaves(ctx, t) {
      for (let i = 0; i < 9; i++) {
        const wy = 240 + i * 28;
        const ww = 65 - i * 4 + Math.sin(t * 2 + i) * 14;
        ctx.fillStyle = 'rgba(254, 249, 195, 0.08)';
        ctx.beginPath();
        ctx.ellipse(1350 + Math.sin(t * 1.5 + i) * 10, wy, ww, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      ctx.lineWidth = 2.2;
      for (let y = 140; y < 1280; y += 68) {
        ctx.beginPath();
        for (let x = 40; x < 1860; x += 55) {
          const waveY = y + Math.sin(x * 0.018 + t * 2.0 + y * 0.03) * 5;
          if (x === 40) ctx.moveTo(x, waveY);
          else ctx.lineTo(x, waveY);
        }
        ctx.stroke();
      }
    }

    drawIslandTerrain(ctx, t) {
      const foamExpand = 6 + Math.sin(t * 2.2) * 4;
      ctx.save();
      drawOrganicBlob(ctx, this.sandShorePoints);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.28)';
      ctx.lineWidth = 14 + foamExpand;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 34;
      ctx.stroke();

      const sandGrad = ctx.createLinearGradient(0, 220, 0, 1180);
      sandGrad.addColorStop(0, '#475569');
      sandGrad.addColorStop(0.55, '#94a3b8');
      sandGrad.addColorStop(1, '#d6c7a9');
      ctx.fillStyle = sandGrad;
      ctx.fill();
      ctx.restore();

      drawOrganicBlob(ctx, this.grassLandPoints);
      const grassGrad = ctx.createRadialGradient(940, 650, 90, 940, 650, 760);
      grassGrad.addColorStop(0, '#234f3c');
      grassGrad.addColorStop(0.65, '#173b2f');
      grassGrad.addColorStop(1, '#102a25');
      ctx.fillStyle = grassGrad;
      ctx.fill();

      // West Shore Tidal Stream
      ctx.save();
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 36;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      this.streamPoints.forEach(([sx, sy], i) => {
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      ctx.restore();

      // Wide Curved Stone & Earth Pathways
      ctx.save();
      ctx.strokeStyle = 'rgba(180, 168, 146, 0.34)';
      ctx.lineWidth = 48;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(960, 1080);
      ctx.quadraticCurveTo(960, 820, 960, 440);
      ctx.moveTo(960, 780);
      ctx.quadraticCurveTo(680, 790, 390, 865);
      ctx.lineTo(310, 905);
      ctx.moveTo(760, 780);
      ctx.quadraticCurveTo(540, 690, 435, 520);
      ctx.quadraticCurveTo(490, 410, 625, 375);
      ctx.moveTo(960, 780);
      ctx.quadraticCurveTo(1220, 820, 1440, 780);
      ctx.moveTo(1160, 860);
      ctx.quadraticCurveTo(1350, 960, 1465, 1015);
      ctx.stroke();
      ctx.restore();

      // Wooden Bridge across West Stream
      ctx.save();
      ctx.translate(418, 848);
      ctx.rotate(-0.2);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-38, -26, 76, 52);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      for (let bx = -30; bx <= 30; bx += 12) {
        ctx.beginPath();
        ctx.moveTo(bx, -26);
        ctx.lineTo(bx, 26);
        ctx.stroke();
      }
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-38, -28, 76, 5);
      ctx.fillRect(-38, 23, 76, 5);
      ctx.restore();

      // West Shore Wooden Pier
      ctx.fillStyle = '#6b3e1b';
      ctx.fillRect(235, 876, 155, 58);
      ctx.strokeStyle = '#3e210b';
      ctx.lineWidth = 2;
      for (let px = 248; px < 385; px += 18) {
        ctx.beginPath();
        ctx.moveTo(px, 876);
        ctx.lineTo(px, 934);
        ctx.stroke();
      }

      // Moored Wooden Rowboat
      const bob = Math.sin(t * 2.1) * 3.5;
      ctx.save();
      ctx.translate(960, 1212 + bob);
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 48, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-20, -4, 40, 8);
      ctx.restore();
    }

    drawForestConduitsAndGates(ctx, t) {
      const levers = [
        { x: 395, y: 615 },
        { x: 645, y: 575 },
        { x: 435, y: 470 }
      ];

      levers.forEach((lv, idx) => {
        const active = this.puzzles.levers[idx];
        ctx.strokeStyle = active ? 'rgba(52, 211, 153, 0.85)' : 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = active ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(lv.x, lv.y);
        ctx.quadraticCurveTo(540, 500, 625, 432);
        ctx.stroke();
      });

      if (!this.puzzles.shrineOpen) {
        const pulse = 0.6 + 0.3 * Math.sin(t * 4);
        ctx.fillStyle = `rgba(168, 85, 247, ${pulse * 0.42})`;
        ctx.fillRect(this.shrineGateRect.x, this.shrineGateRect.y, this.shrineGateRect.w, this.shrineGateRect.h);
        ctx.strokeStyle = '#d8b4fe';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(this.shrineGateRect.x, this.shrineGateRect.y, this.shrineGateRect.w, this.shrineGateRect.h);
      }
    }

    drawCave(ctx, t) {
      ctx.fillStyle = '#090e1c';
      ctx.beginPath();
      ctx.roundRect(1275, 425, 330, 325, 24);
      ctx.fill();

      const poolGlow = 0.38 + 0.12 * Math.sin(t * 2.5);
      ctx.fillStyle = `rgba(56, 189, 248, ${poolGlow})`;
      ctx.beginPath();
      ctx.ellipse(1515, 650, 50, 32, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      this.caveWallRects.forEach((r) => {
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.w, r.h, 8);
        ctx.fill();
        ctx.stroke();
      });

      if (!this.puzzles.caveUnlocked) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(this.caveGateRect.x, this.caveGateRect.y, this.caveGateRect.w, this.caveGateRect.h);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.5;
        for (let gx = this.caveGateRect.x + 12; gx < this.caveGateRect.x + this.caveGateRect.w; gx += 16) {
          ctx.beginPath();
          ctx.moveTo(gx, this.caveGateRect.y);
          ctx.lineTo(gx, this.caveGateRect.y + this.caveGateRect.h);
          ctx.stroke();
        }
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(this.caveGateRect.x + this.caveGateRect.w / 2, this.caveGateRect.y + 15, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawLighthouse(ctx, t) {
      const lx = 960;
      const ly = 365;

      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(lx, ly + 15, 118, 54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.stroke();

      const bodyGrad = ctx.createLinearGradient(lx - 55, 0, lx + 55, 0);
      bodyGrad.addColorStop(0, '#94a3b8');
      bodyGrad.addColorStop(0.42, '#f8fafc');
      bodyGrad.addColorStop(1, '#475569');
      ctx.fillStyle = bodyGrad;

      ctx.beginPath();
      ctx.moveTo(lx - 54, ly + 10);
      ctx.lineTo(lx - 32, ly - 195);
      ctx.lineTo(lx + 32, ly - 195);
      ctx.lineTo(lx + 54, ly + 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(lx - 48, ly - 40);
      ctx.lineTo(lx - 43, ly - 85);
      ctx.lineTo(lx + 43, ly - 85);
      ctx.lineTo(lx + 48, ly - 40);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(lx - 38, ly - 135);
      ctx.lineTo(lx - 34, ly - 172);
      ctx.lineTo(lx + 34, ly - 172);
      ctx.lineTo(lx + 38, ly - 135);
      ctx.closePath();
      ctx.fill();

      const winColor = this.puzzles.lighthouseLit ? '#fde047' : '#1e293b';
      ctx.fillStyle = winColor;
      ctx.beginPath();
      ctx.arc(lx, ly - 110, 9, 0, Math.PI * 2);
      ctx.arc(lx, ly - 154, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.roundRect(lx - 17, ly - 24, 34, 34, [15, 15, 0, 0]);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(lx - 42, ly - 203, 84, 10);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(lx - 42, ly - 213, 84, 10);

      if (this.puzzles.lighthouseLit) {
        const glow = 0.85 + 0.15 * Math.sin(t * 6);
        ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 40;
      } else {
        ctx.fillStyle = '#1e293b';
      }
      ctx.fillRect(lx - 24, ly - 240, 48, 34);
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(lx, ly - 274);
      ctx.lineTo(lx - 32, ly - 240);
      ctx.lineTo(lx + 32, ly - 240);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 274);
      ctx.lineTo(lx, ly - 288);
      ctx.stroke();
    }

    drawLighthouseBeam(ctx) {
      const originX = 960;
      const originY = 142;
      ctx.save();
      ctx.translate(originX, originY);
      ctx.rotate(this.beamAngle);

      const beamGrad = ctx.createLinearGradient(0, 0, 1150, 0);
      beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.78)');
      beamGrad.addColorStop(0.45, 'rgba(253, 224, 71, 0.28)');
      beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(1150, -210);
      ctx.lineTo(1150, 210);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();

      ctx.rotate(Math.PI);
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(1000, -175);
      ctx.lineTo(1000, 175);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    drawPathLanterns(ctx, t) {
      for (let i = 0; i < this.pathLanterns.length; i++) {
        const pl = this.pathLanterns[i];
        const flicker = 0.22 + 0.06 * Math.sin(t * 5 + i);

        const grad = ctx.createRadialGradient(pl.x, pl.y - 16, 2, pl.x, pl.y - 16, 48);
        grad.addColorStop(0, `rgba(253, 224, 71, ${flicker + 0.2})`);
        grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pl.x, pl.y - 16, 48, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(pl.x - 2, pl.y - 20, 4, 22);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(pl.x, pl.y - 22, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawBioPlants(ctx, t) {
      for (let i = 0; i < this.bioPlants.length; i++) {
        const bp = this.bioPlants[i];
        const pulse = 0.5 + 0.3 * Math.sin(t * 2.6 + i);
        ctx.fillStyle = bp.color;
        ctx.globalAlpha = pulse * 0.24;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.92;
        if (bp.kind === 'crystal') {
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y - 14);
          ctx.lineTo(bp.x + 7, bp.y + 4);
          ctx.lineTo(bp.x - 7, bp.y + 4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(bp.x, bp.y - 4, 4.5, 0, Math.PI * 2);
          ctx.arc(bp.x - 6, bp.y + 2, 3, 0, Math.PI * 2);
          ctx.arc(bp.x + 6, bp.y + 2, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    drawInteractables(ctx, t) {
      for (let i = 0; i < this.interactables.length; i++) {
        const item = this.interactables[i];
        const isLever = item.id.startsWith('lever_');
        if (!item.active && !isLever) continue;
        if (item.id === 'item_lens' && !this.puzzles.shrineOpen) continue;

        const bob = isLever ? 0 : Math.sin(t * 3 + i) * 4;
        ctx.save();
        ctx.translate(item.x, item.y + bob);

        if (item.id === 'sign_beach') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(-3, -6, 6, 22);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(-20, -24, 40, 18);
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 1;
          ctx.strokeRect(-20, -24, 40, 18);
        } else if (item.id === 'item_key') {
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 16;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(-6, 0, 7, 0, Math.PI * 2);
          ctx.moveTo(1, 0);
          ctx.lineTo(15, 0);
          ctx.moveTo(11, 0);
          ctx.lineTo(11, 6);
          ctx.stroke();
        } else if (item.id === 'item_coil') {
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 18;
          ctx.fillStyle = '#d97706';
          ctx.fillRect(-11, -13, 22, 26);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(-11, -13, 22, 26);
        } else if (item.id === 'item_lens') {
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 20;
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.stroke();
        } else if (item.id === 'item_core') {
          ctx.shadowColor = '#34d399';
          ctx.shadowBlur = 20;
          ctx.fillStyle = '#34d399';
          ctx.beginPath();
          ctx.moveTo(0, -15);
          ctx.lineTo(12, 0);
          ctx.lineTo(0, 15);
          ctx.lineTo(-12, 0);
          ctx.closePath();
          ctx.fill();
        } else if (isLever) {
          const idx = parseInt(item.id.split('_')[1], 10);
          const pulled = this.puzzles.levers[idx];
          ctx.fillStyle = '#475569';
          ctx.fillRect(-12, -5, 24, 12);
          ctx.strokeStyle = pulled ? '#34d399' : '#e2e8f0';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(pulled ? 10 : -10, -18);
          ctx.stroke();
          if (pulled) {
            ctx.fillStyle = '#34d399';
            ctx.beginPath();
            ctx.arc(10, -18, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (item.id === 'console_lighthouse') {
          ctx.shadowColor = this.puzzles.lighthouseLit ? '#34d399' : '#fde047';
          ctx.shadowBlur = 14;
          ctx.fillStyle = this.puzzles.lighthouseLit ? '#34d399' : '#fde047';
          ctx.beginPath();
          ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    drawExplorer(ctx, t) {
      const p = this.player;
      ctx.save();
      ctx.translate(p.x, p.y);

      const flicker = 92 + Math.sin(p.lanternGlow) * 6;
      const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, flicker);
      aura.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
      aura.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
      aura.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 13, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const walkSwing = p.isMoving ? Math.sin(p.walkPhase) * 4.5 : 0;
      const bob = p.isMoving ? Math.abs(Math.sin(p.walkPhase)) * 2.5 : Math.sin(t * 2.2) * 0.8;

      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(-5, 11 + walkSwing * 0.5, 4, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(5, 11 - walkSwing * 0.5, 4, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(-p.dirX * 7 - 8, -7 - bob, 16, 15, 4);
      ctx.fill();

      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.roundRect(-10, -7 - bob, 20, 18, 6);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-8, -9 - bob, 16, 4);

      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, -14 - bob, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -16 - bob, 9, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-10, -17 - bob, 20, 3);

      if (p.dirY >= -0.4) {
        ctx.fillStyle = '#0f172a';
        const ex = p.dirX * 2.5;
        ctx.beginPath();
        ctx.arc(ex - 2.5, -13 - bob, 1.3, 0, Math.PI * 2);
        ctx.arc(ex + 2.5, -13 - bob, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      const lanX = p.dirX * 13 + (p.dirX === 0 ? 11 : 0);
      const lanY = p.dirY * 8 - 2 - bob;
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(lanX, lanY, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawEnvironmentProps(ctx, t) {
      for (let i = 0; i < this.trees.length; i++) {
        const tr = this.trees[i];
        const sway = Math.sin(t * 1.6 + tr.phase) * 2.4;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(tr.x, tr.y + 16, 20 * tr.scale, 8 * tr.scale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#064e3b';
        ctx.beginPath();
        ctx.moveTo(tr.x + sway * 0.6, tr.y - 44 * tr.scale);
        ctx.lineTo(tr.x - 24 * tr.scale, tr.y + 12 * tr.scale);
        ctx.lineTo(tr.x + 24 * tr.scale, tr.y + 12 * tr.scale);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#059669';
        ctx.beginPath();
        ctx.moveTo(tr.x + sway, tr.y - 56 * tr.scale);
        ctx.lineTo(tr.x - 17 * tr.scale, tr.y - 10 * tr.scale);
        ctx.lineTo(tr.x + 17 * tr.scale, tr.y - 10 * tr.scale);
        ctx.closePath();
        ctx.fill();
      }

      for (let i = 0; i < this.rocks.length; i++) {
        const rk = this.rocks[i];
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, rk.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(rk.x - 4, rk.y - 4, rk.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawRegionLabels(ctx) {
      ctx.save();
      ctx.font = '800 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.36)';
      for (let i = 0; i < this.regionLabels.length; i++) {
        const lb = this.regionLabels[i];
        ctx.fillText(lb.text, lb.x, lb.y);
      }
      ctx.restore();
    }

    drawFirefliesAndParticles(ctx) {
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        const alpha = 0.35 + 0.55 * Math.sin(f.phase * 1.6);
        ctx.fillStyle = f.color;
        ctx.globalAlpha = Math.max(0.1, alpha);
        ctx.beginPath();
        ctx.arc(f.x, f.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawInteractionPrompt(ctx, item) {
      const text = `[E] ${item.label}`;
      ctx.save();
      ctx.font = '700 13px system-ui, -apple-system, sans-serif';
      const w = ctx.measureText(text).width + 24;
      const px = item.x - w / 2;
      const py = item.y - 54;

      ctx.fillStyle = 'rgba(6, 11, 25, 0.9)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px, py, w, 28, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, item.x, py + 14);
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
    new MoonlightLighthouseGame();
  });
})();
