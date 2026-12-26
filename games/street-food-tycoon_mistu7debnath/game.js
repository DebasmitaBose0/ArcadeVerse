/**
 * ===================================================================
 * STREET FOOD TYCOON - Indian Street Food Cooking & Management Game
 * ArcadeVerse Contribution
 * 100% Pure Vanilla JS (ES6+), HTML5 Canvas, Web Audio API
 * Zero External Dependencies, Zero CDNs, Zero Unicode Emojis
 * ===================================================================
 */

(function () {
  'use strict';

  /* ===================================================================
     1. GAME DATA: STATIONS, INGREDIENTS, RECIPES, LEVELS, UPGRADES
     =================================================================== */

  const STATIONS = [
    { id: 'chaat', name: 'Chaat Counter', unlockLevel: 1 },
    { id: 'tawa', name: 'Dosa & Griddle', unlockLevel: 2 },
    { id: 'steamer', name: 'Momos Steamer', unlockLevel: 3 },
    { id: 'fryer', name: 'Deep Fryer', unlockLevel: 4 }
  ];

  const INGREDIENTS = [
    { id: 'puri', name: 'Puri', color: '#f59e0b' },
    { id: 'potato', name: 'Boiled Potato', color: '#fde047' },
    { id: 'chickpeas', name: 'Chickpeas', color: '#d97706' },
    { id: 'spiced_water', name: 'Spiced Water', color: '#22c55e' },
    { id: 'chutney', name: 'Chutney', color: '#84cc16' },
    { id: 'batter', name: 'Dosa Batter', color: '#fef3c7' },
    { id: 'masala', name: 'Potato Masala', color: '#eab308' },
    { id: 'oil', name: 'Oil', color: '#fbbf24' },
    { id: 'sambar', name: 'Sambar', color: '#ea580c' },
    { id: 'dough', name: 'Flour Dough', color: '#fde68a' },
    { id: 'cabbage', name: 'Cabbage', color: '#86efac' },
    { id: 'carrot', name: 'Carrot', color: '#f97316' },
    { id: 'onion', name: 'Onion', color: '#e879f9' },
    { id: 'spices', name: 'Spices', color: '#ef4444' },
    { id: 'peas', name: 'Peas', color: '#4ade80' },
    { id: 'pav', name: 'Pav', color: '#d97706' },
    { id: 'tomato', name: 'Tomato', color: '#dc2626' },
    { id: 'butter', name: 'Butter', color: '#fef08a' },
    { id: 'paneer', name: 'Paneer', color: '#ffffff' }
  ];

  const RECIPES = [
    {
      id: 'pani_puri',
      name: 'Pani Puri',
      station: 'chaat',
      prepTime: 1.8,
      price: 30,
      score: 100,
      color: '#22c55e',
      ingredients: ['puri', 'potato', 'chickpeas', 'chutney', 'spiced_water']
    },
    {
      id: 'masala_dosa',
      name: 'Masala Dosa',
      station: 'tawa',
      prepTime: 2.6,
      price: 45,
      score: 140,
      color: '#f59e0b',
      ingredients: ['batter', 'masala', 'oil', 'chutney', 'sambar']
    },
    {
      id: 'veg_momos',
      name: 'Veg Momos',
      station: 'steamer',
      prepTime: 2.5,
      price: 45,
      score: 150,
      color: '#fef3c7',
      ingredients: ['dough', 'cabbage', 'carrot', 'onion', 'spices', 'chutney']
    },
    {
      id: 'samosa',
      name: 'Samosa',
      station: 'fryer',
      prepTime: 2.4,
      price: 40,
      score: 130,
      color: '#d97706',
      ingredients: ['dough', 'potato', 'peas', 'spices', 'oil']
    },
    {
      id: 'aloo_tikki',
      name: 'Aloo Tikki',
      station: 'tawa',
      prepTime: 2.2,
      price: 38,
      score: 120,
      color: '#eab308',
      ingredients: ['potato', 'peas', 'spices', 'oil', 'chutney']
    },
    {
      id: 'pav_bhaji',
      name: 'Pav Bhaji',
      station: 'tawa',
      prepTime: 2.9,
      price: 55,
      score: 180,
      color: '#ef4444',
      ingredients: ['pav', 'potato', 'tomato', 'peas', 'onion', 'butter', 'spices']
    },
    {
      id: 'kathi_roll',
      name: 'Kathi Roll',
      station: 'tawa',
      prepTime: 2.5,
      price: 50,
      score: 165,
      color: '#f97316',
      ingredients: ['dough', 'onion', 'paneer', 'spices', 'chutney']
    },
    {
      id: 'chole_bhature',
      name: 'Chole Bhature',
      station: 'fryer',
      prepTime: 2.8,
      price: 60,
      score: 190,
      color: '#b45309',
      ingredients: ['dough', 'chickpeas', 'onion', 'spices', 'oil']
    }
  ];

  const LEVELS = [
    {
      num: 1,
      name: 'Pani Puri Stall',
      targetServed: 5,
      duration: 95,
      maxCustomers: 2,
      spawnInterval: 5.5,
      patience: 28,
      menu: ['pani_puri']
    },
    {
      num: 2,
      name: 'Dosa Corner',
      targetServed: 7,
      duration: 110,
      maxCustomers: 3,
      spawnInterval: 5.2,
      patience: 27,
      menu: ['pani_puri', 'masala_dosa']
    },
    {
      num: 3,
      name: 'Momos Station',
      targetServed: 8,
      duration: 120,
      maxCustomers: 3,
      spawnInterval: 4.8,
      patience: 26,
      menu: ['pani_puri', 'masala_dosa', 'veg_momos']
    },
    {
      num: 4,
      name: 'Chaat and Snacks',
      targetServed: 10,
      duration: 130,
      maxCustomers: 3,
      spawnInterval: 4.2,
      patience: 25,
      menu: ['pani_puri', 'masala_dosa', 'veg_momos', 'samosa', 'aloo_tikki']
    },
    {
      num: 5,
      name: 'Street Food Festival',
      targetServed: 12,
      duration: 145,
      maxCustomers: 4,
      spawnInterval: 3.8,
      patience: 24,
      menu: ['pani_puri', 'masala_dosa', 'veg_momos', 'samosa', 'aloo_tikki', 'pav_bhaji', 'kathi_roll', 'chole_bhature']
    }
  ];

  const SHOP_ITEMS = [
    { id: 'fast_cook', name: 'Turbo Burners', desc: 'Reduces cooking preparation time by 25%.', cost: 120 },
    { id: 'patience_boost', name: 'Welcome Chai', desc: 'Customers wait 25% longer before losing patience.', cost: 140 },
    { id: 'tip_jar', name: 'Golden Tip Jar', desc: 'Earn +15 bonus coins on every dish served.', cost: 160 },
    { id: 'festive_lights', name: 'Festive Stall Lights', desc: 'Decorates your street food stall with glowing lanterns.', cost: 100 }
  ];

  /* ===================================================================
     2. WEB AUDIO SYNTHESIZER
     =================================================================== */

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.volume = 0.65;
      try {
        const m = localStorage.getItem('av_sound_muted');
        if (m !== null) this.muted = JSON.parse(m) === true;
        const v = localStorage.getItem('av_master_volume');
        if (v !== null) {
          const p = parseFloat(v);
          if (!isNaN(p) && p >= 0 && p <= 1) this.volume = p;
        }
      } catch (e) {}
    }

    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          this.ctx = new AC();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
          this.masterGain.connect(this.ctx.destination);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMute(m) {
      this.muted = Boolean(m);
      try { localStorage.setItem('av_sound_muted', JSON.stringify(this.muted)); } catch (e) {}
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
      }
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (!this.muted && this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      }
    }

    tone(f1, f2, dur, type = 'sine', vol = 0.2, delay = 0) {
      if (this.muted) return;
      this.ensure();
      if (!this.ctx) return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t);
      if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + dur + 0.02);
    }

    playClick() { this.tone(620, 440, 0.04, 'sine', 0.14); }
    playSizzle() { this.tone(240, 380, 0.15, 'triangle', 0.16); }
    playReady() { this.tone(587, 880, 0.16, 'triangle', 0.2); }
    playCoin() {
      this.tone(987.77, 987.77, 0.09, 'sine', 0.18, 0);
      this.tone(1318.5, 1318.5, 0.18, 'sine', 0.2, 0.07);
    }
    playError() { this.tone(200, 110, 0.18, 'sawtooth', 0.18); }
    playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.tone(n, n, 0.25, 'triangle', 0.18, i * 0.1));
    }
  }

  /* ===================================================================
     3. MAIN TYCOON GAME ENGINE
     =================================================================== */

  class StreetFoodTycoonGame {
    constructor() {
      this.canvas = document.getElementById('stall-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.sound = new SoundFX();

      // DOM References
      this.hudLevel = document.getElementById('hud-level');
      this.hudServed = document.getElementById('hud-served');
      this.hudScore = document.getElementById('hud-score');
      this.hudCoins = document.getElementById('hud-coins');
      this.hudTime = document.getElementById('hud-time');

      this.ordersList = document.getElementById('orders-list');
      this.readyList = document.getElementById('ready-list');
      this.stationsTabs = document.getElementById('stations-tabs');
      this.ingredientsGrid = document.getElementById('ingredients-grid');
      this.prepStationName = document.getElementById('prep-station-name');
      this.prepStatusText = document.getElementById('prep-status-text');
      this.prepBarFill = document.getElementById('prep-bar-fill');
      this.feedbackToast = document.getElementById('feedback-toast');

      this.screenMenu = document.getElementById('screen-menu');
      this.screenHelp = document.getElementById('screen-help');
      this.screenShop = document.getElementById('screen-shop');
      this.screenPause = document.getElementById('screen-pause');
      this.screenResult = document.getElementById('screen-result');

      this.iconSoundOn = document.getElementById('icon-sound-on');
      this.iconSoundOff = document.getElementById('icon-sound-off');

      // Persistent Progression
      this.saveData = this.loadProgress();

      // Runtime State
      this.state = 'MENU'; // MENU, PLAYING, PAUSED, RESULT
      this.currentLevelNum = 1;
      this.selectedStation = 'chaat';
      this.selectedIngredients = [];
      this.cookingJob = null; // { recipe, elapsed, duration }
      this.readyDishes = [];
      this.selectedReadyIndex = -1;
      this.customers = [];
      this.floatingCoins = [];
      this.steamParticles = [];

      this.score = 0;
      this.levelCoinsEarned = 0;
      this.servedCount = 0;
      this.fastBonuses = 0;
      this.timeLeft = 90;
      this.spawnTimer = 1.5;
      this.nextCustomerId = 1;
      this.toastTimer = null;

      this.canvasW = 900;
      this.canvasH = 300;
      this.lastTime = performance.now();

      this.buildStaticUI();
      this.setupCanvas();
      this.setupEvents();
      this.updateSoundIcons();
      this.refreshMenuUI();

      window.requestAnimationFrame((t) => this.loop(t));
    }

    loadProgress() {
      const defaults = {
        coins: 0,
        bestScore: 0,
        unlockedLevel: 1,
        upgrades: { fast_cook: false, patience_boost: false, tip_jar: false, festive_lights: false }
      };
      try {
        const raw = localStorage.getItem('arcadeverse_street_food_tycoon_save');
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return defaults;
        return {
          coins: Number(parsed.coins) || 0,
          bestScore: Number(parsed.bestScore) || 0,
          unlockedLevel: Math.min(5, Math.max(1, Number(parsed.unlockedLevel) || 1)),
          upgrades: Object.assign({}, defaults.upgrades, parsed.upgrades || {})
        };
      } catch (e) {
        return defaults;
      }
    }

    saveProgress() {
      try {
        localStorage.setItem('arcadeverse_street_food_tycoon_save', JSON.stringify(this.saveData));
      } catch (e) {}
    }

    buildStaticUI() {
      // Build Recipe Book
      const rb = document.getElementById('recipe-book-grid');
      rb.innerHTML = '';
      RECIPES.forEach((rec) => {
        const st = STATIONS.find((s) => s.id === rec.station);
        const ingNames = rec.ingredients.map((id) => INGREDIENTS.find((i) => i.id === id).name).join(', ');
        const card = document.createElement('div');
        card.className = 'recipe-card';
        card.innerHTML = `<h3>${rec.name} (${st.name})</h3><p><strong>Ingredients:</strong> ${ingNames}</p><p><strong>Reward:</strong> ${rec.price} Coins</p>`;
        rb.appendChild(card);
      });

      // Build Ingredients Grid
      this.ingredientsGrid.innerHTML = '';
      INGREDIENTS.forEach((ing) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ing-btn';
        btn.dataset.ing = ing.id;
        btn.innerHTML = `<span class="ing-dot" style="background:${ing.color}"></span><span>${ing.name}</span>`;
        btn.addEventListener('click', () => this.toggleIngredient(ing.id));
        this.ingredientsGrid.appendChild(btn);
      });
    }

    setupCanvas() {
      const resize = () => {
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvasW = Math.max(320, rect.width);
        this.canvasH = Math.max(160, rect.height);
        this.canvas.width = Math.floor(this.canvasW * dpr);
        this.canvas.height = Math.floor(this.canvasH * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      window.addEventListener('resize', resize);
      resize();
    }

    setupEvents() {
      document.getElementById('btn-start-game').addEventListener('click', () => {
        this.sound.playClick();
        this.startLevel(this.currentLevelNum);
      });

      document.getElementById('btn-menu-how').addEventListener('click', () => {
        this.sound.playClick();
        this.screenHelp.classList.remove('hidden');
      });

      document.getElementById('btn-help').addEventListener('click', () => {
        this.sound.playClick();
        if (this.state === 'PLAYING') this.state = 'PAUSED';
        this.screenHelp.classList.remove('hidden');
      });

      document.getElementById('btn-recipes').addEventListener('click', () => {
        this.sound.playClick();
        if (this.state === 'PLAYING') this.state = 'PAUSED';
        this.screenHelp.classList.remove('hidden');
      });

      const closeHelp = () => {
        this.sound.playClick();
        this.screenHelp.classList.add('hidden');
        if (this.state === 'PAUSED' && this.screenPause.classList.contains('hidden')) {
          this.lastTime = performance.now();
          this.state = 'PLAYING';
        }
      };

      document.getElementById('btn-close-help').addEventListener('click', closeHelp);
      document.getElementById('btn-start-from-help').addEventListener('click', closeHelp);

      // Shop
      document.getElementById('btn-shop').addEventListener('click', () => {
        this.sound.playClick();
        if (this.state === 'PLAYING') this.state = 'PAUSED';
        this.renderShop();
        this.screenShop.classList.remove('hidden');
      });

      const closeShop = () => {
        this.sound.playClick();
        this.screenShop.classList.add('hidden');
        if (this.state === 'PAUSED' && this.screenPause.classList.contains('hidden')) {
          this.lastTime = performance.now();
          this.state = 'PLAYING';
        }
      };
      document.getElementById('btn-close-shop').addEventListener('click', closeShop);
      document.getElementById('btn-back-shop').addEventListener('click', closeShop);

      // Sound & Pause
      document.getElementById('btn-sound').addEventListener('click', () => {
        this.sound.setMute(!this.sound.muted);
        this.updateSoundIcons();
        if (!this.sound.muted) this.sound.playClick();
      });

      document.getElementById('btn-pause').addEventListener('click', () => {
        if (this.state === 'PLAYING') this.pauseGame();
        else if (this.state === 'PAUSED') this.resumeGame();
      });

      document.getElementById('btn-resume').addEventListener('click', () => {
        this.sound.playClick();
        this.resumeGame();
      });

      document.getElementById('btn-restart-lvl').addEventListener('click', () => {
        this.sound.playClick();
        this.startLevel(this.currentLevelNum);
      });

      document.getElementById('btn-menu-pause').addEventListener('click', () => {
        this.sound.playClick();
        this.openMenu();
      });

      // Cooking Controls
      document.getElementById('btn-prepare').addEventListener('click', () => this.prepareDish());
      document.getElementById('btn-serve').addEventListener('click', () => this.serveFirstMatchingOrSelected());
      document.getElementById('btn-clear').addEventListener('click', () => {
        this.sound.playClick();
        this.clearSelection();
      });

      // Result Modal
      document.getElementById('btn-res-menu').addEventListener('click', () => {
        this.sound.playClick();
        this.openMenu();
      });

      window.addEventListener('keydown', (e) => {
        if (e.code === 'KeyP' || e.code === 'Escape') {
          if (!this.screenHelp.classList.contains('hidden')) closeHelp();
          else if (!this.screenShop.classList.contains('hidden')) closeShop();
          else if (this.state === 'PLAYING') this.pauseGame();
          else if (this.state === 'PAUSED') this.resumeGame();
        }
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
            this.updateSoundIcons();
          }
        }
      });
    }

    updateSoundIcons() {
      this.iconSoundOn.classList.toggle('hidden', this.sound.muted);
      this.iconSoundOff.classList.toggle('hidden', !this.sound.muted);
    }

    refreshMenuUI() {
      document.getElementById('menu-coins').textContent = this.saveData.coins.toLocaleString();
      document.getElementById('menu-best').textContent = this.saveData.bestScore.toLocaleString();

      const grid = document.getElementById('level-select-grid');
      grid.innerHTML = '';
      LEVELS.forEach((lv) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lvl-btn';
        if (lv.num === this.currentLevelNum) btn.classList.add('active');
        btn.disabled = lv.num > this.saveData.unlockedLevel;
        btn.textContent = `LVL ${lv.num}`;
        btn.title = lv.name;
        btn.addEventListener('click', () => {
          this.sound.playClick();
          this.currentLevelNum = lv.num;
          this.refreshMenuUI();
        });
        grid.appendChild(btn);
      });
    }

    renderShop() {
      document.getElementById('shop-coins').textContent = this.saveData.coins.toLocaleString();
      const grid = document.getElementById('shop-grid');
      grid.innerHTML = '';
      SHOP_ITEMS.forEach((item) => {
        const owned = Boolean(this.saveData.upgrades[item.id]);
        const card = document.createElement('div');
        card.className = 'shop-card';
        card.innerHTML = `<h3>${item.name}</h3><p>${item.desc}</p>`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shop-buy-btn';
        if (owned) {
          btn.textContent = 'OWNED';
          btn.disabled = true;
        } else {
          btn.textContent = `BUY (${item.cost} COINS)`;
          btn.disabled = this.saveData.coins < item.cost;
          btn.addEventListener('click', () => {
            if (this.saveData.coins >= item.cost && !this.saveData.upgrades[item.id]) {
              this.saveData.coins -= item.cost;
              this.saveData.upgrades[item.id] = true;
              this.saveProgress();
              this.sound.playCoin();
              this.updateHUD();
              this.renderShop();
            }
          });
        }
        card.appendChild(btn);
        grid.appendChild(card);
      });
    }

    showToast(msg, type = 'normal') {
      this.feedbackToast.textContent = msg;
      this.feedbackToast.className = `feedback-toast ${type}`;
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.feedbackToast.classList.add('hidden');
      }, 2200);
    }

    startLevel(num) {
      this.sound.ensure();
      this.currentLevelNum = num;
      const cfg = LEVELS[num - 1];

      this.selectedStation = 'chaat';
      this.selectedIngredients = [];
      this.cookingJob = null;
      this.readyDishes = [];
      this.selectedReadyIndex = -1;
      this.customers = [];
      this.floatingCoins = [];

      this.score = 0;
      this.levelCoinsEarned = 0;
      this.servedCount = 0;
      this.fastBonuses = 0;
      this.timeLeft = cfg.duration;
      this.spawnTimer = 1.2;
      this.nextCustomerId = 1;

      this.screenMenu.classList.add('hidden');
      this.screenHelp.classList.add('hidden');
      this.screenShop.classList.add('hidden');
      this.screenPause.classList.add('hidden');
      this.screenResult.classList.add('hidden');

      this.renderStationTabs();
      this.clearSelection();
      this.renderOrders();
      this.renderReadyDishes();
      this.updateHUD();

      this.state = 'PLAYING';

      if (num === 1) {
        this.showToast('Level 1: Prepare Pani Puri at Chaat Counter!', 'success');
      } else {
        this.showToast(`Level ${num}: ${cfg.name}`, 'normal');
      }
    }

    pauseGame() {
      if (this.state !== 'PLAYING') return;
      this.state = 'PAUSED';
      this.screenPause.classList.remove('hidden');
    }

    resumeGame() {
      if (this.state !== 'PAUSED') return;
      this.screenPause.classList.add('hidden');
      this.lastTime = performance.now();
      this.state = 'PLAYING';
    }

    openMenu() {
      this.state = 'MENU';
      this.screenPause.classList.add('hidden');
      this.screenResult.classList.add('hidden');
      this.screenHelp.classList.add('hidden');
      this.screenShop.classList.add('hidden');
      this.refreshMenuUI();
      this.screenMenu.classList.remove('hidden');
    }

    renderStationTabs() {
      this.stationsTabs.innerHTML = '';
      STATIONS.forEach((st) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'station-tab';
        const locked = st.unlockLevel > this.currentLevelNum;
        if (locked) btn.classList.add('locked');
        if (st.id === this.selectedStation) btn.classList.add('active');
        btn.textContent = locked ? `${st.name} (Lvl ${st.unlockLevel})` : st.name;
        btn.disabled = locked;
        btn.addEventListener('click', () => {
          this.sound.playClick();
          this.selectedStation = st.id;
          this.prepStationName.textContent = st.name;
          this.renderStationTabs();
        });
        this.stationsTabs.appendChild(btn);
      });
      const activeSt = STATIONS.find((s) => s.id === this.selectedStation);
      if (activeSt) this.prepStationName.textContent = activeSt.name;
    }

    toggleIngredient(id) {
      if (this.state !== 'PLAYING') return;
      this.sound.playClick();
      const idx = this.selectedIngredients.indexOf(id);
      if (idx >= 0) {
        this.selectedIngredients.splice(idx, 1);
      } else {
        this.selectedIngredients.push(id);
      }
      this.syncIngredientButtons();
    }

    clearSelection() {
      this.selectedIngredients = [];
      this.syncIngredientButtons();
    }

    syncIngredientButtons() {
      const btns = this.ingredientsGrid.querySelectorAll('.ing-btn');
      btns.forEach((btn) => {
        btn.classList.toggle('selected', this.selectedIngredients.includes(btn.dataset.ing));
      });
    }

    prepareDish() {
      if (this.state !== 'PLAYING') return;
      if (this.cookingJob) {
        this.sound.playError();
        this.showToast('Station is currently cooking!', 'error');
        return;
      }
      if (this.readyDishes.length >= 4) {
        this.sound.playError();
        this.showToast('Serving counter is full! Serve a dish first.', 'error');
        return;
      }
      if (this.selectedIngredients.length === 0) {
        this.sound.playError();
        this.showToast('Select ingredients first!', 'error');
        return;
      }

      // Match exact ingredient set & station
      const selSorted = this.selectedIngredients.slice().sort().join(',');
      const match = RECIPES.find((rec) => {
        if (rec.station !== this.selectedStation) return false;
        const reqSorted = rec.ingredients.slice().sort().join(',');
        return reqSorted === selSorted;
      });

      if (!match) {
        this.sound.playError();
        this.showToast('Invalid recipe or wrong station! Check Recipes.', 'error');
        return;
      }

      const speedMult = this.saveData.upgrades.fast_cook ? 0.75 : 1.0;
      this.cookingJob = {
        recipe: match,
        elapsed: 0,
        duration: match.prepTime * speedMult
      };
      this.sound.playSizzle();
      this.clearSelection();
      this.prepStatusText.textContent = `Cooking ${match.name}...`;
      this.showToast(`Preparing ${match.name}...`, 'normal');
    }

    serveCustomer(customerId) {
      if (this.state !== 'PLAYING') return;
      const custIdx = this.customers.findIndex((c) => c.id === customerId && c.reaction === 'waiting');
      if (custIdx < 0) return;

      const cust = this.customers[custIdx];
      let dishIdx = -1;

      if (this.selectedReadyIndex >= 0 && this.readyDishes[this.selectedReadyIndex]) {
        if (this.readyDishes[this.selectedReadyIndex].id === cust.recipe.id) {
          dishIdx = this.selectedReadyIndex;
        } else {
          this.sound.playError();
          this.showToast(`Customer wants ${cust.recipe.name}, not ${this.readyDishes[this.selectedReadyIndex].name}!`, 'error');
          return;
        }
      } else {
        dishIdx = this.readyDishes.findIndex((d) => d.id === cust.recipe.id);
      }

      if (dishIdx < 0) {
        this.sound.playError();
        this.showToast(`Prepare ${cust.recipe.name} first!`, 'error');
        return;
      }

      // Successful Service!
      const dish = this.readyDishes.splice(dishIdx, 1)[0];
      this.selectedReadyIndex = -1;

      const isFast = cust.patience / cust.maxPatience >= 0.55;
      const tipBonus = this.saveData.upgrades.tip_jar ? 15 : 0;
      const fastCoins = isFast ? 12 : 0;
      const earnedCoins = dish.price + fastCoins + tipBonus;

      if (isFast) this.fastBonuses++;
      this.servedCount++;
      this.levelCoinsEarned += earnedCoins;
      this.saveData.coins += earnedCoins;
      this.score += dish.score + (isFast ? 40 : 0);

      if (this.score > this.saveData.bestScore) {
        this.saveData.bestScore = this.score;
      }
      this.saveProgress();

      cust.reaction = 'happy';
      cust.leaveTimer = 1.1;

      this.floatingCoins.push({
        x: cust.x,
        y: cust.y - 36,
        text: `+${earnedCoins} COINS`,
        life: 1.1
      });

      this.sound.playCoin();
      this.showToast(`Served ${dish.name}! +${earnedCoins} Coins`, 'success');
      this.renderReadyDishes();
      this.renderOrders();
      this.updateHUD();

      // Check Level Target
      const cfg = LEVELS[this.currentLevelNum - 1];
      if (this.servedCount >= cfg.targetServed) {
        this.finishLevel(true);
      }
    }

    serveFirstMatchingOrSelected() {
      if (this.readyDishes.length === 0) {
        this.sound.playError();
        this.showToast('No prepared dishes on the serving counter!', 'error');
        return;
      }
      for (let i = 0; i < this.customers.length; i++) {
        const c = this.customers[i];
        if (c.reaction !== 'waiting') continue;
        const hasMatch = this.readyDishes.some((d) => d.id === c.recipe.id);
        if (hasMatch) {
          this.serveCustomer(c.id);
          return;
        }
      }
      this.sound.playError();
      this.showToast('No waiting customer matches your ready dishes!', 'error');
    }

    finishLevel(won) {
      this.state = 'RESULT';
      const cfg = LEVELS[this.currentLevelNum - 1];

      if (won) {
        const bonusCoins = 50 + this.currentLevelNum * 25;
        this.levelCoinsEarned += bonusCoins;
        this.saveData.coins += bonusCoins;
        if (this.currentLevelNum >= this.saveData.unlockedLevel && this.currentLevelNum < 5) {
          this.saveData.unlockedLevel = this.currentLevelNum + 1;
        }
        this.saveProgress();
        this.sound.playVictory();

        if (window.parent && window.parent !== window) {
          window.parent.postMessage({
            type: 'ARCADEVERSE_SCORE_SUBMIT',
            game: 'street-food-tycoon',
            score: this.score
          }, '*');
        }
      } else {
        this.sound.playError();
      }

      const badge = document.getElementById('res-badge');
      const title = document.getElementById('res-title');
      const sub = document.getElementById('res-sub');
      const btnPrim = document.getElementById('btn-res-primary');

      document.getElementById('res-served').textContent = `${this.servedCount}/${cfg.targetServed}`;
      document.getElementById('res-coins').textContent = String(this.levelCoinsEarned);
      document.getElementById('res-score').textContent = this.score.toLocaleString();
      document.getElementById('res-bonus').textContent = String(this.fastBonuses);

      if (won && this.currentLevelNum === 5) {
        badge.textContent = 'FESTIVAL CHAMPION';
        title.textContent = 'ALL 5 LEVELS MASTERED!';
        sub.textContent = 'Your Street Food Stall is the talk of the city!';
        btnPrim.textContent = 'PLAY AGAIN';
        btnPrim.onclick = () => {
          this.sound.playClick();
          this.startLevel(1);
        };
      } else if (won) {
        badge.textContent = 'LEVEL COMPLETE';
        title.textContent = `${cfg.name} Cleared!`;
        sub.textContent = 'New recipes and upgrades await in the next shift.';
        btnPrim.textContent = `NEXT: LEVEL ${this.currentLevelNum + 1}`;
        btnPrim.onclick = () => {
          this.sound.playClick();
          this.startLevel(this.currentLevelNum + 1);
        };
      } else {
        badge.textContent = 'SHIFT ENDED';
        title.textContent = "Time's Up!";
        sub.textContent = `Serve ${cfg.targetServed} customers before the clock runs out.`;
        btnPrim.textContent = 'RETRY LEVEL';
        btnPrim.onclick = () => {
          this.sound.playClick();
          this.startLevel(this.currentLevelNum);
        };
      }

      this.screenResult.classList.remove('hidden');
    }

    spawnCustomer() {
      const cfg = LEVELS[this.currentLevelNum - 1];
      const waiting = this.customers.filter((c) => c.reaction === 'waiting');
      if (waiting.length >= cfg.maxCustomers) return;

      const recipeId = cfg.menu[Math.floor(Math.random() * cfg.menu.length)];
      const recipe = RECIPES.find((r) => r.id === recipeId);
      const maxP = cfg.patience * (this.saveData.upgrades.patience_boost ? 1.25 : 1.0);

      // Assign slot X
      const usedSlots = this.customers.map((c) => c.slot);
      let slot = 0;
      while (usedSlots.includes(slot) && slot < cfg.maxCustomers) slot++;

      const shirtCols = ['#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#ec4899'];
      const slotSpacing = this.canvasW / (cfg.maxCustomers + 1);
      const targetX = slotSpacing * (slot + 1);

      this.customers.push({
        id: this.nextCustomerId++,
        slot,
        x: -40,
        targetX,
        y: this.canvasH * 0.52,
        recipe,
        patience: maxP,
        maxPatience: maxP,
        reaction: 'waiting',
        leaveTimer: 0,
        shirtColor: shirtCols[(this.nextCustomerId) % shirtCols.length]
      });

      this.renderOrders();
    }

    renderOrders() {
      this.ordersList.innerHTML = '';
      const waiting = this.customers.filter((c) => c.reaction === 'waiting');
      if (waiting.length === 0) {
        const msg = document.createElement('span');
        msg.className = 'empty-msg';
        msg.textContent = 'Waiting for hungry customers...';
        this.ordersList.appendChild(msg);
        return;
      }

      waiting.forEach((c) => {
        const pct = Math.max(0, Math.min(100, (c.patience / c.maxPatience) * 100));
        const st = STATIONS.find((s) => s.id === c.recipe.station);
        const ingList = c.recipe.ingredients.map((id) => INGREDIENTS.find((i) => i.id === id).name).join(' + ');

        const card = document.createElement('div');
        card.className = `order-card${pct < 30 ? ' urgent' : ''}`;
        card.dataset.cid = String(c.id);
        card.innerHTML = `
          <div class="order-top">
            <span class="order-dish">#${c.id} ${c.recipe.name}</span>
            <span class="order-station-tag">${st.name}</span>
          </div>
          <div class="order-reqs">${ingList}</div>
          <div class="patience-track">
            <div class="patience-fill" style="width:${pct}%;background:${pct < 30 ? '#ef4444' : pct < 60 ? '#f59e0b' : '#22c55e'}"></div>
          </div>
        `;
        card.addEventListener('click', () => this.serveCustomer(c.id));
        this.ordersList.appendChild(card);
      });
    }

    renderReadyDishes() {
      this.readyList.innerHTML = '';
      if (this.readyDishes.length === 0) {
        const msg = document.createElement('span');
        msg.className = 'empty-msg';
        msg.textContent = 'No dishes ready yet.';
        this.readyList.appendChild(msg);
        return;
      }
      this.readyDishes.forEach((d, idx) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `ready-chip${idx === this.selectedReadyIndex ? ' selected' : ''}`;
        chip.textContent = d.name;
        chip.addEventListener('click', () => {
          this.sound.playClick();
          this.selectedReadyIndex = this.selectedReadyIndex === idx ? -1 : idx;
          this.renderReadyDishes();
        });
        this.readyList.appendChild(chip);
      });
    }

    updateHUD() {
      const cfg = LEVELS[this.currentLevelNum - 1];
      this.hudLevel.textContent = `${this.currentLevelNum}/5`;
      this.hudServed.textContent = `${this.servedCount}/${cfg.targetServed}`;
      this.hudScore.textContent = this.score.toLocaleString();
      this.hudCoins.textContent = this.saveData.coins.toLocaleString();
      this.hudTime.textContent = `${Math.ceil(this.timeLeft)}s`;
    }

    /* ===================================================================
       UPDATE & RENDER LOOP
       =================================================================== */

    update(dt) {
      // Ambient steam
      if (this.cookingJob && Math.random() < 0.35) {
        this.steamParticles.push({
          x: this.canvasW * 0.5 + (Math.random() - 0.5) * 40,
          y: this.canvasH * 0.72,
          vy: -30 - Math.random() * 25,
          life: 0.9
        });
      }
      for (let i = this.steamParticles.length - 1; i >= 0; i--) {
        const s = this.steamParticles[i];
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) this.steamParticles.splice(i, 1);
      }

      for (let i = this.floatingCoins.length - 1; i >= 0; i--) {
        const fc = this.floatingCoins[i];
        fc.y -= 28 * dt;
        fc.life -= dt;
        if (fc.life <= 0) this.floatingCoins.splice(i, 1);
      }

      if (this.state !== 'PLAYING') return;

      const cfg = LEVELS[this.currentLevelNum - 1];

      // Shift Timer
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.updateHUD();
        this.finishLevel(this.servedCount >= cfg.targetServed);
        return;
      }

      // Cooking Job Progress
      if (this.cookingJob) {
        this.cookingJob.elapsed += dt;
        const pct = Math.min(100, (this.cookingJob.elapsed / this.cookingJob.duration) * 100);
        this.prepBarFill.style.width = `${pct}%`;

        if (this.cookingJob.elapsed >= this.cookingJob.duration) {
          this.readyDishes.push(this.cookingJob.recipe);
          this.sound.playReady();
          this.showToast(`${this.cookingJob.recipe.name} is ready to serve!`, 'success');
          this.cookingJob = null;
          this.prepBarFill.style.width = '0%';
          this.prepStatusText.textContent = 'Select ingredients to begin';
          this.renderReadyDishes();
        }
      }

      // Customer Spawning
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnCustomer();
        this.spawnTimer = cfg.spawnInterval;
      }

      // Update Customers
      let ordersDirty = false;
      for (let i = this.customers.length - 1; i >= 0; i--) {
        const c = this.customers[i];
        const slotSpacing = this.canvasW / (cfg.maxCustomers + 1);
        c.targetX = slotSpacing * (c.slot + 1);
        c.y = this.canvasH * 0.52;

        if (c.reaction === 'waiting') {
          c.x += (c.targetX - c.x) * Math.min(1, dt * 5);
          c.patience -= dt;
          if (c.patience <= 0) {
            c.reaction = 'angry';
            c.leaveTimer = 1.0;
            this.score = Math.max(0, this.score - 25);
            this.sound.playError();
            this.showToast(`Customer #${c.id} left impatiently! -25 pts`, 'error');
            ordersDirty = true;
          }
        } else {
          c.leaveTimer -= dt;
          c.x += 180 * dt;
          if (c.leaveTimer <= 0) {
            this.customers.splice(i, 1);
            ordersDirty = true;
          }
        }
      }

      // Refresh order patience bars smoothly
      if (ordersDirty) {
        this.renderOrders();
      } else {
        const fills = this.ordersList.querySelectorAll('.patience-fill');
        const waiting = this.customers.filter((c) => c.reaction === 'waiting');
        waiting.forEach((c, idx) => {
          if (fills[idx]) {
            const pct = Math.max(0, (c.patience / c.maxPatience) * 100);
            fills[idx].style.width = `${pct}%`;
            fills[idx].style.background = pct < 30 ? '#ef4444' : pct < 60 ? '#f59e0b' : '#22c55e';
          }
        });
      }

      this.updateHUD();
    }

    render(timeMs) {
      const ctx = this.ctx;
      const w = this.canvasW;
      const h = this.canvasH;
      const t = timeMs / 1000;

      ctx.clearRect(0, 0, w, h);

      // 1. Evening Street Sky & Warm Lantern Backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#1e1024');
      bg.addColorStop(0.55, '#3b1c0a');
      bg.addColorStop(1, '#291508');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Striped Indian Stall Awning
      const stripeW = 46;
      for (let x = 0; x < w + stripeW; x += stripeW) {
        ctx.fillStyle = Math.floor(x / stripeW) % 2 === 0 ? '#ea580c' : '#fef3c7';
        ctx.fillRect(x, 0, stripeW, 34);
      }

      // Decorative String Lights
      const lightStep = this.saveData.upgrades.festive_lights ? 44 : 80;
      for (let x = 24; x < w; x += lightStep) {
        const glow = 0.65 + 0.35 * Math.sin(t * 4 + x);
        ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = this.saveData.upgrades.festive_lights ? 16 : 8;
        ctx.beginPath();
        ctx.arc(x, 42 + Math.sin(x * 0.05) * 4, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // 2. Customers Behind Counter
      this.customers.forEach((c) => {
        ctx.save();
        ctx.translate(c.x, c.y);

        // Torso
        ctx.fillStyle = c.shirtColor;
        ctx.beginPath();
        ctx.roundRect(-18, -8, 36, 42, 10);
        ctx.fill();

        // Head
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(0, -22, 15, 0, Math.PI * 2);
        ctx.fill();

        // Hair
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, -26, 15, Math.PI, 0);
        ctx.fill();

        // Expression Eyes & Mouth
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-5, -22, 2, 0, Math.PI * 2);
        ctx.arc(5, -22, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = c.reaction === 'happy' ? '#15803d' : c.reaction === 'angry' ? '#b91c1c' : '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (c.reaction === 'happy') ctx.arc(0, -18, 5, 0.1, Math.PI - 0.1);
        else if (c.reaction === 'angry') ctx.arc(0, -13, 5, Math.PI + 0.2, -0.2);
        else { ctx.moveTo(-4, -16); ctx.lineTo(4, -16); }
        ctx.stroke();

        // Order Bubble
        if (c.reaction === 'waiting') {
          ctx.fillStyle = 'rgba(255, 251, 235, 0.94)';
          ctx.beginPath();
          ctx.roundRect(-50, -68, 100, 26, 8);
          ctx.fill();
          ctx.fillStyle = '#7c2d12';
          ctx.font = '800 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(c.recipe.name, 0, -55);
        }
        ctx.restore();
      });

      // 3. Wooden Serving & Cooking Counter
      const counterY = h * 0.62;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, counterY, w, h - counterY);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(0, counterY, w, 14);

      // 4. Kitchen Equipment Stations on Counter
      const eqY = counterY + 34;
      // Chaat Counter Pots
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(w * 0.18, eqY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(w * 0.18, eqY, 14, 0, Math.PI * 2);
      ctx.fill();

      // Dosa Tawa
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(w * 0.4, eqY + 2, 34, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      if (this.cookingJob && this.cookingJob.recipe.station === 'tawa') {
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.ellipse(w * 0.4, eqY + 2, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Momos Steamer
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(w * 0.6 - 20, eqY - 14, 40, 28);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(w * 0.6 - 22, eqY - 18, 44, 6);

      // Deep Fryer
      ctx.fillStyle = '#475569';
      ctx.fillRect(w * 0.8 - 24, eqY - 12, 48, 26);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(w * 0.8 - 18, eqY - 8, 36, 18);

      // Steam & Floating Coins
      this.steamParticles.forEach((s) => {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0, s.life * 0.45)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
        ctx.fill();
      });

      this.floatingCoins.forEach((fc) => {
        ctx.fillStyle = `rgba(253, 224, 71, ${Math.min(1, fc.life)})`;
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(fc.text, fc.x, fc.y);
      });
    }

    loop(now) {
      const dt = Math.min((now - this.lastTime) / 1000, 0.08);
      this.lastTime = now;
      this.update(dt);
      this.render(now);
      window.requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    new StreetFoodTycoonGame();
  });
})();

