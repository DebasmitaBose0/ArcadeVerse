(() => {
  "use strict";

  const COLS = 6;
  const ROWS = 5;
  const CELL_COUNT = COLS * ROWS;
  const PLANTS = {
    fern: { name: "Fern", light: [1, 2], moisture: [2, 3], color: "leaf", companion: "orchid", icon: "fern" },
    orchid: { name: "Orchid", light: [2, 3], moisture: [1, 2], color: "rose", companion: "fern", icon: "orchid" },
    cactus: { name: "Cactus", light: [2, 3], moisture: [0, 1], color: "mint", icon: "cactus" },
    moss: { name: "Moss", light: [0, 1], moisture: [2, 3], color: "leaf", icon: "moss" },
    sunflower: { name: "Sunflower", light: [3, 3], moisture: [1, 2], color: "sun", icon: "sunflower" }
  };
  const ITEMS = [
    { id: "fern", name: "Fern", detail: "L1-2 M2-3 | Companion: Orchid", kind: "plant", icon: "fern" },
    { id: "orchid", name: "Orchid", detail: "L2-3 M1-2 | Companion: Fern", kind: "plant", icon: "orchid" },
    { id: "cactus", name: "Cactus", detail: "L2-3 M0-1 | Dry adapted", kind: "plant", icon: "cactus" },
    { id: "moss", name: "Moss", detail: "L0-1 M2-3 | Likes damp", kind: "plant", icon: "moss" },
    { id: "sunflower", name: "Sunflower", detail: "L3 M1-2 | Needs bright light", kind: "plant", icon: "sunflower" },
    { id: "water", name: "Water source", detail: "Moisture radius 1", kind: "fixture", icon: "water" },
    { id: "lamp", name: "Grow light", detail: "Light radius 1", kind: "fixture", icon: "lamp" },
    { id: "habitat", name: "Habitat arch", detail: "Buffers nearby stress", kind: "fixture", icon: "habitat" }
  ];
  const levels = [
    {
      title: "Fern Hollow", description: "Set up a stable fern garden and maintain plant health for two study days.",
      baseLight: 2, baseMoisture: 2, season: "Spring",
      weather: [{ name: "Mild", light: 0, moisture: 0 }, { name: "Cloudy", light: -1, moisture: 0 }],
      inventory: { fern: 2, water: 1 }, goals: { healthy: 2, comfort: 2 }, daysToWin: 2, maxDays: 5,
      hint: "Place both ferns in the middle rows. Keep their moisture at two or three and light at one or two."
    },
    {
      title: "Sunroom", description: "Grow bright-loving flowers through a cloudy spell.",
      baseLight: 2, baseMoisture: 2, season: "Early Summer",
      weather: [{ name: "Bright", light: 1, moisture: 0 }, { name: "Cloudy", light: -1, moisture: 0 }],
      inventory: { sunflower: 2, lamp: 1 }, goals: { healthy: 2, comfort: 2 }, daysToWin: 2, maxDays: 5,
      hint: "Sunflowers need the highest light setting. Put the grow light between them so it reaches both beds."
    },
    {
      title: "Moss Walk", description: "Keep a carpet of moss damp without flooding the whole bed.",
      baseLight: 1, baseMoisture: 1, season: "Mist Season",
      weather: [{ name: "Soft Rain", light: 0, moisture: 1 }, { name: "Dry Break", light: 0, moisture: 0 }],
      inventory: { moss: 3, water: 2 }, goals: { healthy: 3, comfort: 3 }, daysToWin: 2, maxDays: 5,
      hint: "Moss likes dim light and steady moisture. A water source can cover several nearby beds at once."
    },
    {
      title: "Orchid House", description: "Balance two companion species through a dry week.",
      baseLight: 2, baseMoisture: 2, season: "Dry Spring",
      weather: [{ name: "Clear", light: 0, moisture: 0 }, { name: "Dry Air", light: 0, moisture: -1 }],
      inventory: { fern: 2, orchid: 2, water: 1 }, goals: { healthy: 4, diversity: 2, comfort: 3 }, daysToWin: 2, maxDays: 6,
      hint: "Orchids and ferns are companions. Place them close together and keep the water source within one bed of each group."
    },
    {
      title: "Drought Glass", description: "Choose plants that can thrive with very little moisture.",
      baseLight: 3, baseMoisture: 0, season: "High Summer",
      weather: [{ name: "Dry Heat", light: 0, moisture: 0 }, { name: "Hot Wind", light: 0, moisture: 0 }],
      inventory: { cactus: 3, sunflower: 1 }, goals: { healthy: 3, comfort: 3 }, daysToWin: 3, maxDays: 6,
      hint: "Cacti are adapted to dry conditions and strong light. Sunflowers need moisture, so reserve water for one if you plant it."
    },
    {
      title: "Canopy Cloud", description: "Use habitat cover to help shade plants through changing light.",
      baseLight: 2, baseMoisture: 2, season: "Cloud Forest",
      weather: [{ name: "Filtered Sun", light: 0, moisture: 0 }, { name: "Deep Cloud", light: -1, moisture: 1 }],
      inventory: { fern: 2, moss: 2, habitat: 1 }, goals: { healthy: 4, diversity: 2, comfort: 3, habitat: 1 }, daysToWin: 2, maxDays: 6,
      hint: "Habitat arches soften one step of light or moisture stress for neighboring plants. Keep moss close to the arch."
    },
    {
      title: "Watergarden", description: "Maintain a mixed planting beside a rising humidity cycle.",
      baseLight: 2, baseMoisture: 2, season: "Monsoon",
      weather: [{ name: "Humid", light: 0, moisture: 1 }, { name: "Rainbreak", light: 0, moisture: 0 }],
      inventory: { fern: 2, orchid: 2, water: 1, lamp: 1, habitat: 1 }, goals: { healthy: 4, diversity: 2, comfort: 3, habitat: 1 }, daysToWin: 2, maxDays: 6,
      hint: "Orchids prefer less moisture than ferns. Use the habitat arch to buffer a nearby orchid and space the water feature carefully."
    },
    {
      title: "Season Wheel", description: "Prepare a resilient mixed biome for bright days and dry breaks.",
      baseLight: 2, baseMoisture: 2, season: "Late Summer",
      weather: [{ name: "Bright Dry", light: 1, moisture: -1 }, { name: "Cloudy Damp", light: -1, moisture: 1 }, { name: "Still Air", light: 0, moisture: 0 }],
      inventory: { fern: 2, cactus: 2, moss: 1, sunflower: 1, water: 1, lamp: 1, habitat: 1 },
      goals: { healthy: 5, diversity: 3, comfort: 4, habitat: 1 }, challenge: { label: "Keep five plants comfortable", comfort: 5 }, daysToWin: 2, maxDays: 7,
      hint: "Use the habitat arch to broaden comfort ranges. Group plants by needs, then place fixtures where more than one group can benefit."
    },
    {
      title: "Biodiversity Survey", description: "Keep a wide range of species comfortable through three weather patterns.",
      baseLight: 2, baseMoisture: 2, season: "Autumn",
      weather: [{ name: "Calm", light: 0, moisture: 0 }, { name: "Rainfall", light: -1, moisture: 1 }, { name: "Dry Wind", light: 1, moisture: -1 }],
      inventory: { fern: 2, orchid: 1, cactus: 1, moss: 1, sunflower: 1, water: 1, lamp: 1, habitat: 1 },
      goals: { healthy: 5, diversity: 4, comfort: 4, habitat: 1 }, challenge: { label: "Use all five species", diversity: 5 }, daysToWin: 3, maxDays: 8,
      hint: "Choose at least four different species. The habitat arch adds resilience while the lamp and water source cover more exact needs."
    },
    {
      title: "Biome in Balance", description: "Hold a diverse greenhouse steady through a full seasonal cycle.",
      baseLight: 2, baseMoisture: 2, season: "Season Turn",
      weather: [{ name: "Sunbreak", light: 1, moisture: -1 }, { name: "Rainfall", light: -1, moisture: 1 }, { name: "Mild", light: 0, moisture: 0 }],
      inventory: { fern: 2, orchid: 2, cactus: 2, moss: 1, sunflower: 1, water: 2, lamp: 2, habitat: 2 },
      goals: { healthy: 7, diversity: 4, comfort: 6, habitat: 2 }, challenge: { label: "Keep every plant healthy", healthy: 8, diversity: 5 }, daysToWin: 3, maxDays: 9,
      hint: "Build small climate zones instead of trying to give every plant identical conditions. Leave companion pairs together and use both habitat arches."
    }
  ];
  let level = levels[0];

  const state = {
    garden: new Map(),
    inventory: { ...level.inventory },
    selectedItem: null,
    erasing: false,
    selectedCell: null,
    day: 0,
    streak: 0,
    history: [],
    health: new Map(),
    preview: null,
    failed: false,
    completed: false,
    levelIndex: 0,
    unlocked: 1,
    completedLevels: new Set(),
    challengeLevels: new Set(),
    hostPaused: false,
    terminated: false
  };
  const dom = {
    grid: document.getElementById("garden-grid"),
    inventory: document.getElementById("inventory"),
    objectives: document.getElementById("objective-list"),
    levels: document.getElementById("level-selector"),
    title: document.getElementById("level-title"),
    description: document.getElementById("level-description"),
    number: document.getElementById("level-number"),
    day: document.getElementById("day-count"),
    best: document.getElementById("best-score"),
    season: document.getElementById("season-pill"),
    message: document.getElementById("garden-message"),
    preview: document.getElementById("climate-preview"),
    diversity: document.getElementById("diversity-score"),
    diversityFill: document.getElementById("diversity-fill"),
    hint: document.getElementById("hint-text"),
    toast: document.getElementById("toast")
  };
  const SAVE_KEY = "glasshouse-keeper-progress-v1";
  const SOUND_KEY = "glasshouse-keeper-muted-v1";
  const MOTION_KEY = "glasshouse-keeper-reduced-motion-v1";
  let muted = readBoolean(SOUND_KEY, false);
  let reducedMotion = readBoolean(MOTION_KEY, false);
  let audioContext = null;
  let toastTimer = 0;
  const audioTimers = new Set();
  const progress = loadProgress();
  state.unlocked = progress.unlocked;
  state.completedLevels = new Set(progress.completed.map((completed, index) => completed ? index : -1).filter((index) => index >= 0));
  state.challengeLevels = new Set(progress.challenges.map((completed, index) => completed ? index : -1).filter((index) => index >= 0));

  function indexOfCell(x, y) { return y * COLS + x; }
  function coordinates(index) { return { x: index % COLS, y: Math.floor(index / COLS) }; }
  function itemById(id) { return ITEMS.find((item) => item.id === id); }
  function clamp(value) { return Math.max(0, Math.min(3, value)); }
  function readBoolean(key, fallback) {
    try { return localStorage.getItem(key) === "true"; }
    catch (_) { return fallback; }
  }

  function loadProgress() {
    const fresh = { unlocked: 1, completed: Array(levels.length).fill(false), challenges: Array(levels.length).fill(false), bestDays: Array(levels.length).fill(null) };
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (!saved || typeof saved !== "object") return fresh;
      fresh.unlocked = Math.max(1, Math.min(levels.length, Number(saved.unlocked) || 1));
      if (Array.isArray(saved.completed)) fresh.completed = fresh.completed.map((_, index) => saved.completed[index] === true);
      if (Array.isArray(saved.challenges)) fresh.challenges = fresh.challenges.map((_, index) => saved.challenges[index] === true);
      if (Array.isArray(saved.bestDays)) {
        fresh.bestDays = fresh.bestDays.map((_, index) => {
          const value = Number(saved.bestDays[index]);
          return Number.isFinite(value) && value > 0 ? Math.floor(value) : null;
        });
      }
      return fresh;
    } catch (_) { return fresh; }
  }

  function saveProgress() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        unlocked: state.unlocked,
        completed: levels.map((_, index) => state.completedLevels.has(index)),
        challenges: levels.map((_, index) => state.challengeLevels.has(index)),
        bestDays: progress.bestDays
      }));
    } catch (_) {
      dom.message.textContent = "Progress could not be saved in this browser.";
    }
  }

  function svgFor(id) {
    const drawings = {
      fern: '<path class="object-stroke" d="M16 27V8m0 8c-5 0-8-3-8-8 5 0 8 3 8 8Zm0-4c0-5 3-8 8-8 0 5-3 8-8 8ZM11 21c-3 0-5-2-5-5 3 0 5 2 5 5Zm10-3c0-3 2-5 5-5 0 3-2 5-5 5Z"/>',
      orchid: '<path class="object-stroke" d="M16 27V16m0 4c-4 0-7-2-7-5m7 5c4 0 7-2 7-5"/><circle class="object-fill" cx="16" cy="10" r="4"/><circle class="object-stroke" cx="10" cy="10" r="3"/><circle class="object-stroke" cx="22" cy="10" r="3"/><circle class="object-stroke" cx="16" cy="5" r="3"/><circle class="object-stroke" cx="16" cy="15" r="3"/>',
      cactus: '<path class="object-stroke" d="M16 28V9c0-3 5-3 5 0v3m-5 3h-4v-4c0-3-5-3-5 0v8c0 3 2 5 5 5h4m0 4h9"/><path class="object-fill" d="M12 14h4v10h-4z"/>',
      moss: '<path class="object-fill" d="M5 25c-1-5 2-8 6-7 0-5 7-6 9-2 5-3 9 1 8 6 3 2 1 5-2 5H8c-2 0-3-1-3-2Z"/><path class="object-stroke" d="M7 27h19"/>',
      sunflower: '<path class="object-stroke" d="M16 27V16m0 7c-4 0-6-2-7-5m7 2c3 0 5-1 7-4"/><circle class="object-fill" cx="16" cy="10" r="4"/><path class="object-stroke" d="M16 3v2m0 10v2M9 10h2m10 0h2m-12-5 2 2m6 6 2 2m0-10-2 2m-6 6-2 2"/>',
      water: '<path class="object-stroke" d="M16 4C13 9 8 14 8 19a8 8 0 0 0 16 0c0-5-5-10-8-15Z"/><path class="object-stroke" d="M12 20c0 2 2 4 4 4"/>',
      lamp: '<circle class="object-stroke" cx="16" cy="14" r="5"/><path class="object-stroke" d="M16 3v3m0 16v3M5 14h3m16 0h3M8 6l2 2m12 12 2 2m0-16-2 2M10 20l-2 2M12 28h8"/>',
      habitat: '<path class="object-stroke" d="M6 27V16a10 10 0 0 1 20 0v11M4 27h24M11 27V17a5 5 0 0 1 10 0v10"/><path class="object-fill" d="M13 20h6v7h-6z"/>'
    };
    return `<svg viewBox="0 0 32 32" aria-hidden="true">${drawings[id] || ""}</svg>`;
  }

  function currentWeather(dayIndex) {
    return level.weather[dayIndex % level.weather.length];
  }

  function manhattan(a, b) {
    const first = typeof a === "number" ? coordinates(a) : a;
    const second = typeof b === "number" ? coordinates(b) : b;
    return Math.abs(first.x - second.x) + Math.abs(first.y - second.y);
  }

  function conditionsAt(cellIndex, dayIndex) {
    const weather = currentWeather(dayIndex);
    let light = level.baseLight + weather.light;
    let moisture = level.baseMoisture + weather.moisture;
    for (const [sourceIndex, item] of state.garden.entries()) {
      const distance = manhattan(cellIndex, sourceIndex);
      if (distance <= 1 && item.id === "water") moisture += 1;
      if (distance <= 1 && item.id === "lamp") light += 1;
    }
    return { light: clamp(light), moisture: clamp(moisture), weather };
  }

  function comfortFor(cellIndex, plantId, dayIndex) {
    const plant = PLANTS[plantId];
    const climate = conditionsAt(cellIndex, dayIndex);
    const resilient = Array.from(state.garden.entries()).some(([otherIndex, item]) => item.id === "habitat" && manhattan(cellIndex, otherIndex) <= 1);
    const lowOffset = resilient ? 1 : 0;
    const lightOk = climate.light >= plant.light[0] - lowOffset && climate.light <= plant.light[1] + lowOffset;
    const moistureOk = climate.moisture >= plant.moisture[0] - lowOffset && climate.moisture <= plant.moisture[1] + lowOffset;
    const neighbors = Array.from(state.garden.entries()).filter(([otherIndex, item]) =>
      item.kind === "plant" && otherIndex !== cellIndex && manhattan(cellIndex, otherIndex) === 1
    );
    const companion = Boolean(plant.companion && neighbors.some(([, item]) => item.id === plant.companion));
    const crowded = neighbors.length >= 3;
    return { climate, comfortable: lightOk && moistureOk, lightOk, moistureOk, resilient, companion, crowded, neighbors: neighbors.length };
  }

  function metrics(dayIndex) {
    const plantCells = Array.from(state.garden.entries()).filter(([, item]) => item.kind === "plant");
    const uniqueSpecies = new Set(plantCells.map(([, item]) => item.id));
    const comfort = plantCells.filter(([cellIndex, item]) => comfortFor(cellIndex, item.id, dayIndex).comfortable).length;
    const healthy = plantCells.filter(([cellIndex]) => (state.health.get(cellIndex) ?? 3) >= 3).length;
    const averageMoisture = plantCells.length
      ? plantCells.reduce((sum, [cellIndex]) => sum + conditionsAt(cellIndex, dayIndex).moisture, 0) / plantCells.length
      : 0;
    const habitat = Array.from(state.garden.values()).filter((item) => item.id === "habitat").length;
    return { plantCount: plantCells.length, healthy, diversity: uniqueSpecies.size, comfort, averageMoisture, habitat };
  }

  function inspectCell(cellIndex) {
    state.selectedCell = cellIndex;
    const { x, y } = coordinates(cellIndex);
    const climate = conditionsAt(cellIndex, state.day);
    const item = state.garden.get(cellIndex);
    const parts = [`Bed ${x + 1}, ${y + 1}: light ${climate.light}/3, moisture ${climate.moisture}/3.`];
    if (item && item.kind === "plant") {
      const fit = comfortFor(cellIndex, item.id, state.day);
      const health = state.health.get(cellIndex) ?? 3;
      const needs = PLANTS[item.id];
      parts.push(`${needs.name} health ${health}/5; prefers light ${needs.light[0]}-${needs.light[1]} and moisture ${needs.moisture[0]}-${needs.moisture[1]}; ${fit.comfortable ? "current conditions suit it" : "current conditions are outside its preferred range"}${fit.companion ? "; nearby companion helps" : ""}${fit.crowded ? "; nearby plants are crowded" : ""}.`);
    } else if (item) {
      parts.push(`${itemById(item.id).name} is affecting nearby beds.`);
    }
    dom.preview.textContent = parts.join(" ");
    renderGrid();
  }

  function makeCell(cellIndex) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "bed-cell";
    cell.disabled = state.hostPaused || state.terminated || state.failed;
    cell.dataset.cell = String(cellIndex);
    cell.setAttribute("role", "gridcell");
    cell.addEventListener("click", () => onCellClick(cellIndex));
    cell.addEventListener("keydown", (event) => onCellKey(event, cellIndex));
    return cell;
  }

  function renderGrid() {
    dom.grid.innerHTML = "";
    const climateDay = state.day;
    for (let cellIndex = 0; cellIndex < CELL_COUNT; cellIndex += 1) {
      const cell = makeCell(cellIndex);
      const item = state.garden.get(cellIndex);
      const climate = conditionsAt(cellIndex, climateDay);
      const { x, y } = coordinates(cellIndex);
      if (item) {
        cell.classList.add(item.kind === "plant" ? "plant-cell" : `${item.id}-cell`);
        cell.innerHTML = `${svgFor(item.id)}<span class="plant-name">${item.kind === "plant" ? PLANTS[item.id].name : itemById(item.id).name}</span><span class="condition-label">M${climate.moisture} L${climate.light}</span>`;
        const health = state.health.get(cellIndex) ?? 3;
        if (item.kind === "plant") {
          cell.classList.add(comfortFor(cellIndex, item.id, climateDay).comfortable ? "good-cell" : "poor-cell");
          cell.setAttribute("aria-label", `${PLANTS[item.id].name}, health ${health} out of 5, light ${climate.light} out of 3, moisture ${climate.moisture} out of 3. Column ${x + 1}, row ${y + 1}.`);
          cell.querySelector(".condition-label").textContent = `H${health} M${climate.moisture} L${climate.light}`;
        } else {
          cell.setAttribute("aria-label", `${itemById(item.id).name}. Column ${x + 1}, row ${y + 1}.`);
        }
      } else {
        cell.innerHTML = `<span class="condition-label">M${climate.moisture} L${climate.light}</span>`;
        cell.setAttribute("aria-label", `Empty bed, column ${x + 1}, row ${y + 1}. Light ${climate.light} out of 3, moisture ${climate.moisture} out of 3.`);
      }
      if (state.selectedCell === cellIndex) cell.classList.add("selected-cell");
      dom.grid.appendChild(cell);
    }
  }

  function renderInventory() {
    dom.inventory.innerHTML = "";
    ITEMS.forEach((item) => {
      const count = state.inventory[item.id] || 0;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `inventory-item${state.selectedItem === item.id && !state.erasing ? " selected" : ""}`;
      button.disabled = count <= 0 || state.hostPaused || state.terminated || state.failed;
      button.setAttribute("aria-pressed", String(state.selectedItem === item.id && !state.erasing));
      button.setAttribute("aria-label", `${item.name}, ${count} remaining. ${item.detail}.`);
      button.innerHTML = `${svgFor(item.id)}<span class="item-copy"><strong>${item.name}</strong><small>${item.detail}</small></span><b class="item-count">${count}</b>`;
      button.addEventListener("click", () => {
        if (button.disabled) return;
        state.selectedItem = item.id;
        state.erasing = false;
        document.getElementById("erase-button").setAttribute("aria-pressed", "false");
        dom.message.textContent = `${item.name} selected. Choose an open bed to place it.`;
        renderInventory();
      });
      dom.inventory.appendChild(button);
    });
  }

  function renderObjectives() {
    const current = metrics(state.day);
    const moistureGoal = level.goals.averageMoisture;
    const objectiveDefs = [
      { key: "healthy", label: `Healthy plants: ${current.healthy} / ${level.goals.healthy}`, met: current.healthy >= level.goals.healthy },
      { key: "diversity", label: `Species diversity: ${current.diversity} / ${level.goals.diversity || 1}`, met: current.diversity >= (level.goals.diversity || 1) },
      { key: "comfort", label: `Plants in preferred conditions: ${current.comfort} / ${level.goals.comfort || 0}`, met: current.comfort >= (level.goals.comfort || 0) },
      { key: "habitat", label: `Habitat features: ${current.habitat} / ${level.goals.habitat || 0}`, met: current.habitat >= (level.goals.habitat || 0), visible: level.goals.habitat > 0 },
      { key: "moisture", label: `Average moisture: ${current.averageMoisture.toFixed(1)} / ${moistureGoal ? `${moistureGoal[0]}-${moistureGoal[1]}` : ""}`, met: moistureGoal && current.averageMoisture >= moistureGoal[0] && current.averageMoisture <= moistureGoal[1], visible: Boolean(moistureGoal) }
    ];
    dom.objectives.innerHTML = "";
    objectiveDefs.filter((objective) => objective.key !== "diversity" || level.goals.diversity > 1)
      .filter((objective) => objective.key !== "comfort" || level.goals.comfort > 0)
      .filter((objective) => objective.visible !== false)
      .forEach((objective) => {
        const row = document.createElement("div");
        row.className = `objective-row${objective.met ? " met" : ""}`;
        row.textContent = objective.label;
        dom.objectives.appendChild(row);
      });
    if (level.challenge) {
      const challengeValues = Object.entries(level.challenge).filter(([key]) => key !== "label");
      const challengeMet = challengeValues.every(([key, target]) => current[key] >= target);
      const challengeRow = document.createElement("div");
      challengeRow.className = `objective-row${challengeMet ? " met" : ""}`;
      challengeRow.textContent = `Optional: ${level.challenge.label}`;
      dom.objectives.appendChild(challengeRow);
    }
    const dayRow = document.createElement("div");
    dayRow.className = `objective-row${state.streak >= level.daysToWin ? " met" : ""}`;
    dayRow.textContent = `Stable study days: ${state.streak} / ${level.daysToWin}`;
    dom.objectives.appendChild(dayRow);
    dom.diversity.textContent = `${current.diversity} species`;
    dom.diversityFill.style.width = `${Math.min(100, (current.diversity / 5) * 100)}%`;
  }

  function renderCampaign() {
    dom.levels.innerHTML = "";
    levels.forEach((campaignLevel, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `level-button${index === state.levelIndex ? " current" : ""}${index < state.unlocked ? " unlocked" : ""}${state.completedLevels.has(index) ? " complete" : ""}${state.challengeLevels.has(index) ? " challenge" : ""}`;
      button.textContent = String(index + 1).padStart(2, "0");
      button.disabled = index >= state.unlocked || state.hostPaused || state.terminated;
      button.title = button.disabled ? "Complete the previous garden to unlock" : `Garden ${index + 1}: ${campaignLevel.title}`;
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-current", index === state.levelIndex ? "step" : "false");
      button.addEventListener("click", () => loadLevel(index));
      dom.levels.appendChild(button);
    });
  }

  function render() {
    dom.title.textContent = level.title;
    dom.description.textContent = level.description;
    dom.number.textContent = `${String(state.levelIndex + 1).padStart(2, "0")} / ${String(levels.length).padStart(2, "0")}`;
    dom.day.textContent = `${state.day} / ${level.maxDays}`;
    dom.best.textContent = progress.bestDays[state.levelIndex] ? `${progress.bestDays[state.levelIndex]} DAYS` : "--";
    dom.season.textContent = `${level.season.toUpperCase()} · ${currentWeather(state.day).name.toUpperCase()}`;
    document.getElementById("undo-button").disabled = state.history.length === 0 || state.hostPaused || state.terminated;
    document.getElementById("advance-button").disabled = state.completed || state.hostPaused || state.terminated;
    document.getElementById("advance-button").textContent = state.completed ? "Study Complete" : state.failed ? "Restart Study" : "Advance Day";
    document.getElementById("motion-button").textContent = reducedMotion ? "Motion: Reduced" : "Motion: On";
    document.getElementById("motion-button").setAttribute("aria-pressed", String(reducedMotion));
    document.getElementById("sound-button").setAttribute("aria-pressed", String(muted));
    document.getElementById("sound-button").setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    document.getElementById("sound-button").innerHTML = muted
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Zm4 4 5 6m0-6-5 6"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Zm4 4c2 2 2 4 0 6m3-9c4 4 4 8 0 12"/></svg>';
    document.getElementById("erase-button").setAttribute("aria-pressed", String(state.erasing));
    document.getElementById("erase-button").disabled = state.hostPaused || state.terminated || state.failed;
    document.getElementById("reset-button").disabled = state.hostPaused || state.terminated;
    document.getElementById("hint-button").disabled = state.hostPaused || state.terminated;
    document.getElementById("help-button").disabled = state.hostPaused || state.terminated;
    document.getElementById("motion-button").disabled = state.hostPaused || state.terminated;
    renderGrid();
    renderInventory();
    renderObjectives();
    renderCampaign();
    updateClimatePreview();
  }

  function loadLevel(index) {
    if (state.hostPaused || state.terminated || index < 0 || index >= state.unlocked || index >= levels.length) return;
    state.levelIndex = index;
    level = levels[index];
    resetLevel();
    dom.message.textContent = `Garden ${index + 1} selected. Arrange the bed to match its study targets.`;
  }

  function saveUndo() {
    state.history.push({
      garden: Array.from(state.garden.entries()).map(([index, item]) => [index, { ...item }]),
      inventory: { ...state.inventory },
      health: Array.from(state.health.entries()),
      day: state.day,
      streak: state.streak,
      failed: state.failed,
      completed: state.completed
    });
    if (state.history.length > 80) state.history.shift();
  }

  function updateUndoButton() {
    document.getElementById("undo-button").disabled = state.history.length === 0;
  }

  function onCellClick(cellIndex) {
    if (state.hostPaused || state.terminated || state.failed) return;
    const current = state.garden.get(cellIndex);
    if (state.erasing) {
      if (current) {
        saveUndo();
        state.garden.delete(cellIndex);
        state.inventory[current.id] = (state.inventory[current.id] || 0) + 1;
        state.health.delete(cellIndex);
        updateUndoButton();
        render();
      }
      inspectCell(cellIndex);
      return;
    }
    if (!state.selectedItem || current) {
      inspectCell(cellIndex);
      return;
    }
    if ((state.inventory[state.selectedItem] || 0) <= 0) return;
    saveUndo();
    const item = itemById(state.selectedItem);
    state.garden.set(cellIndex, { id: item.id, kind: item.kind });
    state.inventory[item.id] -= 1;
    if (item.kind === "plant") state.health.set(cellIndex, 3);
    updateUndoButton();
    render();
    inspectCell(cellIndex);
    playTone(item.kind === "plant" ? 430 : 330, 0.05, "sine");
  }

  function onCellKey(event, cellIndex) {
    if (state.hostPaused || state.terminated) return;
    const { x, y } = coordinates(cellIndex);
    const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
    if (delta) {
      event.preventDefault();
      const nextX = Math.max(0, Math.min(COLS - 1, x + delta[0]));
      const nextY = Math.max(0, Math.min(ROWS - 1, y + delta[1]));
      dom.grid.querySelector(`[data-cell="${indexOfCell(nextX, nextY)}"]`)?.focus();
    } else if (event.key === "Delete" || event.key === "Backspace") {
      const item = state.garden.get(cellIndex);
      if (item) {
        event.preventDefault();
        saveUndo();
        state.garden.delete(cellIndex);
        state.inventory[item.id] = (state.inventory[item.id] || 0) + 1;
        state.health.delete(cellIndex);
        updateUndoButton();
        render();
      }
    }
  }

  function updateClimatePreview() {
    const current = metrics(state.day);
    const plants = Array.from(state.garden.entries()).filter(([, item]) => item.kind === "plant").length;
    const weather = currentWeather(state.day);
    dom.preview.textContent = plants
      ? `Forecast: ${weather.name}. ${current.comfort} of ${plants} plants are in range; average moisture ${current.averageMoisture.toFixed(1)} / 3.`
      : `Forecast: ${weather.name}. Place plants to inspect their light and moisture balance.`;
  }

  function advanceDay() {
    if (state.hostPaused || state.terminated) return;
    if (state.failed) {
      resetLevel();
      return;
    }
    if (state.completed) return;
    state.day += 1;
    for (const [cellIndex, item] of state.garden.entries()) {
      if (item.kind !== "plant") continue;
      const fit = comfortFor(cellIndex, item.id, state.day);
      const neighborPenalty = fit.crowded ? 1 : 0;
      const companionBonus = fit.companion ? 1 : 0;
      let growth = fit.comfortable ? 1 : (fit.lightOk || fit.moistureOk ? -1 : -2);
      growth += companionBonus - neighborPenalty;
      state.health.set(cellIndex, Math.max(0, Math.min(5, (state.health.get(cellIndex) ?? 3) + growth)));
    }
    const objective = metrics(state.day);
    const goalsMet = objective.healthy >= level.goals.healthy &&
      objective.diversity >= (level.goals.diversity || 1) &&
      objective.comfort >= (level.goals.comfort || 0) &&
      objective.habitat >= (level.goals.habitat || 0) &&
      (!level.goals.averageMoisture || (objective.averageMoisture >= level.goals.averageMoisture[0] && objective.averageMoisture <= level.goals.averageMoisture[1]));
    state.streak = goalsMet ? state.streak + 1 : 0;
    if (state.streak >= level.daysToWin) completeLevel();
    else if (state.day >= level.maxDays) {
      state.failed = true;
      dom.message.textContent = "This study ran out of days. Adjust the bed and restart the study.";
    } else {
      dom.message.textContent = goalsMet ? "The biome is balanced for today. Keep it stable." : "Some targets are out of balance. Adjust the garden before the next day.";
    }
    render();
    playTone(goalsMet ? 520 : 250, 0.08, goalsMet ? "sine" : "triangle");
  }

  function completeLevel() {
    state.completed = true;
    state.streak = level.daysToWin;
    state.completedLevels.add(state.levelIndex);
    if (!progress.bestDays[state.levelIndex] || state.day < progress.bestDays[state.levelIndex]) progress.bestDays[state.levelIndex] = state.day;
    const finalMetrics = metrics(state.day);
    if (level.challenge && Object.entries(level.challenge).filter(([key]) => key !== "label").every(([key, target]) => finalMetrics[key] >= target)) {
      state.challengeLevels.add(state.levelIndex);
    }
    state.unlocked = Math.min(levels.length, Math.max(state.unlocked, state.levelIndex + 2));
    saveProgress();
    dom.message.textContent = "Study complete. The garden held its balance through the seasonal cycle.";
    render();
    playSuccess();
    const bonus = state.challengeLevels.has(state.levelIndex) ? " Optional study also passed." : "";
    showToast(`${state.levelIndex + 1 < levels.length ? "Study complete. The next garden is unlocked." : "Campaign complete. The greenhouse is in balance."}${bonus}`);
  }

  function resetLevel() {
    if (state.hostPaused || state.terminated) return;
    state.garden.clear();
    state.inventory = { ...level.inventory };
    state.health.clear();
    state.day = 0;
    state.streak = 0;
    state.history = [];
    state.failed = false;
    state.completed = false;
    state.selectedItem = null;
    state.erasing = false;
    render();
    dom.message.textContent = "Bed cleared. Arrange a new garden before advancing the day.";
  }

  function undo() {
    if (state.hostPaused || state.terminated) return;
    const snapshot = state.history.pop();
    if (!snapshot) return;
    state.garden = new Map(snapshot.garden.map(([index, item]) => [index, { ...item }]));
    state.inventory = { ...snapshot.inventory };
    state.health = new Map(snapshot.health);
    state.day = snapshot.day;
    state.streak = snapshot.streak;
    state.failed = snapshot.failed;
    state.completed = snapshot.completed;
    render();
    dom.message.textContent = "Last bed placement restored.";
  }

  function playTone(frequency, duration, type) {
    if (muted || state.hostPaused || state.terminated) return;
    try {
      const AudioConstructor = window.AudioContext || window.webkitAudioContext;
      if (!AudioConstructor) return;
      if (!audioContext) audioContext = new AudioConstructor();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const start = audioContext.currentTime;
      oscillator.type = type || "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.045, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.01);
    } catch (_) {}
  }

  function playSuccess() {
    [392, 494, 587, 784].forEach((frequency, index) => {
      const timer = window.setTimeout(() => {
        audioTimers.delete(timer);
        playTone(frequency, 0.15, "sine");
      }, index * 100);
      audioTimers.add(timer);
    });
  }

  function teardown() {
    state.hostPaused = true;
    state.terminated = true;
    audioTimers.forEach((timer) => window.clearTimeout(timer));
    audioTimers.clear();
    window.clearTimeout(toastTimer);
    if (audioContext) {
      audioContext.close().catch(() => {});
      audioContext = null;
    }
  }

  function setHostPaused(paused) {
    if (state.terminated) return;
    state.hostPaused = paused;
    if (audioContext) {
      const operation = paused ? audioContext.suspend() : audioContext.resume();
      operation.catch(() => {});
    }
    render();
  }

  function showToast(message) {
    const toast = dom.toast;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2200);
  }

  document.getElementById("erase-button").addEventListener("click", (event) => {
    if (state.hostPaused || state.terminated) return;
    state.erasing = !state.erasing;
    state.selectedItem = null;
    event.currentTarget.setAttribute("aria-pressed", String(state.erasing));
    dom.message.textContent = state.erasing ? "Erase selected. Tap a placed tile to return it to stock." : "Choose a plant or feature, then tap an open bed.";
    renderInventory();
  });
  document.getElementById("advance-button").addEventListener("click", advanceDay);
  document.getElementById("undo-button").addEventListener("click", undo);
  document.getElementById("reset-button").addEventListener("click", resetLevel);
  document.getElementById("hint-button").addEventListener("click", () => {
    dom.hint.textContent = level.hint;
    playTone(600, 0.06, "sine");
  });
  document.getElementById("sound-button").addEventListener("click", (event) => {
    muted = !muted;
    event.currentTarget.setAttribute("aria-pressed", String(muted));
    event.currentTarget.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    try { localStorage.setItem(SOUND_KEY, String(muted)); } catch (_) {}
    if (!muted) playTone(520, 0.06, "sine");
  });
  document.getElementById("motion-button").addEventListener("click", (event) => {
    reducedMotion = !reducedMotion;
    document.body.classList.toggle("reduced-motion", reducedMotion);
    event.currentTarget.textContent = reducedMotion ? "Motion: Reduced" : "Motion: On";
    event.currentTarget.setAttribute("aria-pressed", String(reducedMotion));
    try { localStorage.setItem(MOTION_KEY, String(reducedMotion)); } catch (_) {}
  });
  document.getElementById("help-button").addEventListener("click", () => document.getElementById("help-dialog").showModal());
  document.getElementById("close-help").addEventListener("click", () => document.getElementById("help-dialog").close());
  document.getElementById("help-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || !event.data || typeof event.data !== "object") return;
    if (event.data.type === "ARCADEVERSE_PAUSE") setHostPaused(true);
    if (event.data.type === "ARCADEVERSE_RESUME") setHostPaused(false);
    if (event.data.type === "ARCADEVERSE_TEARDOWN") teardown();
  });
  window.addEventListener("pagehide", teardown);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) setHostPaused(true);
    else if (!state.terminated) setHostPaused(false);
  });
  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      undo();
    }
  });

  document.body.classList.toggle("reduced-motion", reducedMotion);
  render();
})();
