(() => {
  "use strict";

  const WIDTH = 7;
  const HEIGHT = 5;
  const TOOLS = [
    { type: "wire", label: "Wire", detail: "Straight trace" },
    { type: "elbow", label: "Elbow", detail: "Turn trace" },
    { type: "tee", label: "Junction", detail: "Three-way" },
    { type: "splitter", label: "Splitter", detail: "Four-way" },
    { type: "switch", label: "Switch", detail: "Toggle route" },
    { type: "relay", label: "Relay", detail: "Delay pulse" },
    { type: "blocker", label: "Blocker", detail: "Stop signal" }
  ];
  const COLORS = ["#47e8ef", "#ffbf69", "#ed79f5", "#73f1b2"];
  const state = {
    pieces: new Map(),
    selected: "wire",
    erasing: false,
    moves: 0,
    activeCell: null,
    completed: false,
    level: 0,
    simulation: null,
    tick: -1,
    running: false,
    resumeAfterHost: false
  };
  const elements = {
    grid: document.getElementById("circuit-grid"),
    rack: document.getElementById("component-rack"),
    targets: document.getElementById("target-list"),
    levels: document.getElementById("level-selector"),
    title: document.getElementById("level-title"),
    description: document.getElementById("level-description"),
    number: document.getElementById("level-number"),
    moves: document.getElementById("move-count"),
    best: document.getElementById("best-score"),
    status: document.getElementById("run-status"),
    hint: document.getElementById("hint-text"),
    stepReadout: document.getElementById("step-readout"),
    toast: document.getElementById("toast")
  };

  const level = {
    title: "Signal Calibration",
    description: "Route a pulse from the source to the receiver.",
    sources: [{ x: 0, y: 2, dir: "E", color: COLORS[0], label: "Cyan carrier" }],
    targets: [{ x: 6, y: 2, accepts: [COLORS[0]], label: "Relay station" }],
    hint: "Start with a straight wire in the middle row. The source sends its pulse east.",
    walls: []
  };

  const directions = ["N", "E", "S", "W"];
  const vectors = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
  const opposite = { N: "S", E: "W", S: "N", W: "E" };
  let simulationTimer = 0;

  function key(x, y) { return `${x},${y}`; }
  function rotatePort(port, turns) { return directions[(directions.indexOf(port) + turns + 4) % 4]; }

  function portsFor(piece) {
    if (!piece || piece.type === "blocker") return [];
    if (piece.type === "wire" || piece.type === "relay") {
      return piece.rotation % 2 === 0 ? ["N", "S"] : ["E", "W"];
    }
    if (piece.type === "elbow") return ["N", "E"].map((port) => rotatePort(port, piece.rotation));
    if (piece.type === "tee") return ["N", "E", "W"].map((port) => rotatePort(port, piece.rotation));
    if (piece.type === "splitter") return directions.slice();
    if (piece.type === "switch") return piece.rotation % 2 === 0 ? ["N", "S"] : ["E", "W"];
    return [];
  }

  function svgFor(piece, special) {
    const cx = 16, cy = 16, reach = 12;
    let paths = "";
    const ports = special === "source" ? ["E"] : special === "receiver" ? ["W"] : portsFor(piece);
    ports.forEach((port) => {
      const [dx, dy] = vectors[port];
      paths += `<path class="trace" d="M ${cx + dx * reach} ${cy + dy * reach} L ${cx} ${cy}"/>`;
    });
    paths += `<circle class="trace-node" cx="${cx}" cy="${cy}" r="3.2"/>`;
    if (piece && piece.type === "switch") paths += `<path d="M 11 16h10" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/>`;
    if (piece && piece.type === "relay") paths += `<circle cx="16" cy="16" r="6" fill="none" stroke="currentColor" stroke-width="1.4"/>`;
    if (piece && piece.type === "blocker") paths += `<path d="M 10 10 22 22M 22 10 10 22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;
    return `<svg viewBox="0 0 32 32" aria-hidden="true">${paths}</svg>`;
  }

  function createCell(x, y) {
    const cell = document.createElement("button");
    cell.className = "cell";
    cell.type = "button";
    cell.dataset.x = String(x);
    cell.dataset.y = String(y);
    cell.setAttribute("role", "gridcell");
    cell.setAttribute("aria-label", `Empty circuit cell, column ${x + 1}, row ${y + 1}`);
    cell.addEventListener("click", (event) => onCellClick(event, x, y));
    cell.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      rotatePiece(x, y);
    });
    cell.addEventListener("keydown", (event) => onGridKey(event, x, y));
    return cell;
  }

  function renderGrid() {
    elements.grid.innerHTML = "";
    for (let y = 0; y < HEIGHT; y += 1) {
      for (let x = 0; x < WIDTH; x += 1) {
        const cell = createCell(x, y);
        if (level.walls.some(([wx, wy]) => wx === x && wy === y)) {
          cell.classList.add("wall");
          cell.textContent = "×";
          cell.setAttribute("aria-label", `Blocked cell, column ${x + 1}, row ${y + 1}`);
        } else {
          const source = level.sources.find((item) => item.x === x && item.y === y);
          const target = level.targets.find((item) => item.x === x && item.y === y);
          const piece = state.pieces.get(key(x, y));
          if (source) {
            cell.classList.add("source");
            cell.style.setProperty("--signal-color", source.color);
            cell.innerHTML = `${svgFor(null, "source")}<span class="cell-label">SRC</span>`;
            cell.setAttribute("aria-label", `${source.label} source, sends ${source.dir}`);
          } else if (target) {
            cell.classList.add("receiver");
            cell.innerHTML = `${svgFor(null, "receiver")}<span class="cell-label">RX</span>`;
            cell.setAttribute("aria-label", `${target.label} receiver`);
          } else if (piece) {
            cell.innerHTML = `${svgFor(piece)}<span class="cell-label">${piece.type.toUpperCase()}</span>`;
            if (piece.type === "blocker") cell.classList.add("wall");
            cell.setAttribute("aria-label", `${piece.type} component, rotation ${piece.rotation * 90} degrees. Click to rotate, Delete to erase.`);
            if (state.selected === piece.type && !state.erasing) cell.classList.add("selected-tool");
          }
        }
        const events = state.simulation && state.simulation.byTick.get(state.tick);
        const activeEvent = events && events.find((item) => item.x === x && item.y === y);
        if (activeEvent) {
          cell.classList.add(activeEvent.kind === "blocked" ? "blocked" : "active", "signal-now");
          cell.style.setProperty("--signal-color", activeEvent.color);
          if (activeEvent.kind === "blocked") cell.setAttribute("aria-label", `${cell.getAttribute("aria-label")}. Signal blocked here.`);
        }
        const targetState = state.simulation && state.simulation.targetStates.get(key(x, y));
        if (targetState && targetState.complete && state.tick >= targetState.latestTick) cell.classList.add("complete");
        elements.grid.appendChild(cell);
      }
    }
  }

  function renderRack() {
    elements.rack.innerHTML = "";
    TOOLS.forEach((tool) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `rack-item${state.selected === tool.type && !state.erasing ? " selected" : ""}`;
      button.setAttribute("aria-pressed", String(state.selected === tool.type && !state.erasing));
      button.innerHTML = `${svgFor({ type: tool.type, rotation: 0 })}<span>${tool.label}</span><small>${tool.detail}</small>`;
      button.addEventListener("click", () => {
        state.selected = tool.type;
        state.erasing = false;
        document.getElementById("remove-tool").setAttribute("aria-pressed", "false");
        renderRack();
        renderGrid();
        document.getElementById("grid-instruction").textContent = `${tool.label} selected. Click an empty cell to place it.`;
      });
      elements.rack.appendChild(button);
    });
  }

  function renderTargets() {
    elements.targets.innerHTML = "";
    level.targets.forEach((target, index) => {
      const row = document.createElement("div");
      row.className = "target-row";
      const color = target.accepts[0];
      const arrivals = state.simulation && state.simulation.targetStates.get(key(target.x, target.y));
      const complete = arrivals && arrivals.complete && state.tick >= arrivals.latestTick;
      if (complete) row.classList.add("complete");
      row.innerHTML = `<i class="target-indicator" style="--target-color:${color}"></i><span>${target.label}</span><small>${index + 1} / ${level.targets.length}</small>`;
      if (complete) row.querySelector("small").textContent = "SIGNAL LOCKED";
      elements.targets.appendChild(row);
    });
  }

  function render() {
    elements.title.textContent = level.title;
    elements.description.textContent = level.description;
    elements.number.textContent = `${String(state.level + 1).padStart(2, "0")} / 12`;
    elements.moves.textContent = String(state.moves);
    if (!state.simulation) {
      elements.status.textContent = "READY";
      elements.status.className = "status-pill";
      elements.stepReadout.textContent = "No signal run";
    }
    document.getElementById("step-button").disabled = !state.simulation || state.tick >= state.simulation.maxTick;
    document.getElementById("step-back-button").disabled = !state.simulation || state.tick <= 0;
    renderGrid();
    renderRack();
    renderTargets();
    renderLevels();
  }

  function renderLevels() {
    elements.levels.innerHTML = "";
    for (let index = 0; index < 12; index += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `level-button${index === state.level ? " current" : ""}`;
      button.textContent = String(index + 1).padStart(2, "0");
      button.disabled = index !== 0;
      button.title = index === 0 ? "Level 1: Signal Calibration" : "Locked level";
      elements.levels.appendChild(button);
    }
  }

  function onCellClick(event, x, y) {
    if (level.sources.some((source) => source.x === x && source.y === y) || level.targets.some((target) => target.x === x && target.y === y)) return;
    if (level.walls.some(([wx, wy]) => wx === x && wy === y)) return;
    const position = key(x, y);
    const existing = state.pieces.get(position);
    if (event.detail > 1 && existing) {
      rotatePiece(x, y);
      return;
    }
    if (state.erasing) {
      if (existing) {
        state.pieces.delete(position);
        state.moves += 1;
        invalidateRun();
        render();
      }
      return;
    }
    if (existing) {
      rotatePiece(x, y);
      return;
    }
    state.pieces.set(position, { type: state.selected, rotation: 0 });
    state.moves += 1;
    invalidateRun();
    render();
  }

  function rotatePiece(x, y) {
    const piece = state.pieces.get(key(x, y));
    if (!piece) return;
    piece.rotation = (piece.rotation + 1) % 4;
    state.moves += 1;
    invalidateRun();
    render();
  }

  function onGridKey(event, x, y) {
    const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
    if (delta) {
      event.preventDefault();
      const nx = Math.max(0, Math.min(WIDTH - 1, x + delta[0]));
      const ny = Math.max(0, Math.min(HEIGHT - 1, y + delta[1]));
      elements.grid.querySelector(`[data-x="${nx}"][data-y="${ny}"]`)?.focus();
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      state.erasing = true;
      onCellClick({ detail: 1 }, x, y);
    } else if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      rotatePiece(x, y);
    }
  }

  function invalidateRun() {
    stopSimulationTimer();
    state.running = false;
    state.completed = false;
    state.activeCell = null;
    state.simulation = null;
    state.tick = -1;
    elements.status.textContent = "READY";
    elements.status.className = "status-pill";
    elements.stepReadout.textContent = "No signal run";
    document.getElementById("step-button").disabled = true;
    document.getElementById("step-back-button").disabled = true;
    document.getElementById("run-button").textContent = "Run Signal";
  }

  function stopSimulationTimer() {
    if (simulationTimer) window.clearInterval(simulationTimer);
    simulationTimer = 0;
  }

  function addEvent(byTick, item) {
    if (!byTick.has(item.tick)) byTick.set(item.tick, []);
    const bucket = byTick.get(item.tick);
    if (!bucket.some((existing) => existing.x === item.x && existing.y === item.y && existing.color === item.color && existing.kind === item.kind)) bucket.push(item);
  }

  function traceSignals() {
    const byTick = new Map();
    const targetStates = new Map();
    let maxTick = 0;
    const queue = [];

    level.sources.forEach((source, sourceIndex) => {
      addEvent(byTick, { x: source.x, y: source.y, color: source.color, tick: 0, kind: "active" });
      const [dx, dy] = vectors[source.dir];
      queue.push({ x: source.x + dx, y: source.y + dy, incoming: opposite[source.dir], color: source.color, tick: 1, sourceIndex });
    });

    const bestArrival = new Map();
    let operations = 0;
    while (queue.length && operations < 2500) {
      queue.sort((a, b) => a.tick - b.tick);
      const node = queue.shift();
      operations += 1;
      if (node.tick > 120 || node.x < 0 || node.y < 0 || node.x >= WIDTH || node.y >= HEIGHT) continue;
      const position = key(node.x, node.y);
      const target = level.targets.find((item) => item.x === node.x && item.y === node.y);
      if (target) {
        const accepts = target.accepts || [node.color];
        const correct = accepts.includes(node.color);
        addEvent(byTick, { x: node.x, y: node.y, color: node.color, tick: node.tick, kind: correct ? "active" : "blocked" });
        if (correct) {
          if (!targetStates.has(position)) targetStates.set(position, { arrivals: new Map(), required: accepts.slice() });
          const arrivals = targetStates.get(position).arrivals;
          if (!arrivals.has(node.color) || arrivals.get(node.color) > node.tick) arrivals.set(node.color, node.tick);
        }
        maxTick = Math.max(maxTick, node.tick);
        continue;
      }

      const piece = state.pieces.get(position);
      if (!piece) {
        addEvent(byTick, { x: node.x, y: node.y, color: node.color, tick: node.tick, kind: "blocked" });
        maxTick = Math.max(maxTick, node.tick);
        continue;
      }
      const ports = portsFor(piece);
      if (!ports.includes(node.incoming)) {
        addEvent(byTick, { x: node.x, y: node.y, color: node.color, tick: node.tick, kind: "blocked" });
        maxTick = Math.max(maxTick, node.tick);
        continue;
      }

      const visitKey = `${position}|${node.incoming}|${node.color}|${node.sourceIndex}`;
      if (bestArrival.has(visitKey) && bestArrival.get(visitKey) <= node.tick) continue;
      bestArrival.set(visitKey, node.tick);
      addEvent(byTick, { x: node.x, y: node.y, color: node.color, tick: node.tick, kind: "active" });
      maxTick = Math.max(maxTick, node.tick);
      const delay = piece.type === "relay" ? 1 : 0;
      ports.filter((port) => port !== node.incoming).forEach((port) => {
        const [dx, dy] = vectors[port];
        const nx = node.x + dx;
        const ny = node.y + dy;
        if (nx < 0 || ny < 0 || nx >= WIDTH || ny >= HEIGHT) {
          addEvent(byTick, { x: node.x, y: node.y, color: node.color, tick: node.tick + 1 + delay, kind: "blocked" });
          maxTick = Math.max(maxTick, node.tick + 1 + delay);
        } else {
          queue.push({ x: nx, y: ny, incoming: opposite[port], color: node.color, tick: node.tick + 1 + delay, sourceIndex: node.sourceIndex });
        }
      });
    }

    let latestTick = 0;
    let solved = true;
    level.targets.forEach((target) => {
      const position = key(target.x, target.y);
      const result = targetStates.get(position);
      const required = target.accepts || [];
      const complete = Boolean(result && required.every((color) => result.arrivals.has(color)));
      const arrivals = result ? Array.from(result.arrivals.values()) : [];
      const targetLatest = arrivals.length ? Math.max(...arrivals) : 0;
      if (!complete) solved = false;
      latestTick = Math.max(latestTick, targetLatest);
      targetStates.set(position, { arrivals: result ? result.arrivals : new Map(), required, complete, latestTick: targetLatest });
    });
    maxTick = Math.max(maxTick, latestTick, 1);
    return { byTick, targetStates, maxTick, solved, latestTick };
  }

  function finishSignalRun() {
    stopSimulationTimer();
    state.running = false;
    document.getElementById("run-button").textContent = "Run Again";
    state.completed = state.simulation.solved;
    elements.status.textContent = state.completed ? "ALL TARGETS LOCKED" : "SIGNAL ROUTE INCOMPLETE";
    elements.status.className = `status-pill ${state.completed ? "complete" : "warning"}`;
    showToast(state.completed ? "Circuit complete. Every required signal arrived." : "Some targets did not receive the required signal.");
  }

  function startSignalRun() {
    if (state.running) {
      stopSimulationTimer();
      state.running = false;
      document.getElementById("run-button").textContent = "Resume Signal";
      elements.status.textContent = "SIGNAL PAUSED";
      return;
    }
    stopSimulationTimer();
    if (!state.simulation || state.tick >= state.simulation.maxTick) {
      state.simulation = traceSignals();
      state.tick = 0;
    }
    state.running = true;
    state.completed = false;
    elements.status.textContent = "SIGNAL RUNNING";
    elements.status.className = "status-pill";
    document.getElementById("run-button").textContent = "Pause Signal";
    const interval = document.body.classList.contains("reduced-motion") ? 120 : 420;
    simulationTimer = window.setInterval(() => {
      state.tick += 1;
      elements.stepReadout.textContent = `Step ${state.tick} / ${state.simulation.maxTick}`;
      renderGrid();
      renderTargets();
      if (state.tick >= state.simulation.maxTick) finishSignalRun();
      updateStepControls();
    }, interval);
    elements.stepReadout.textContent = `Step 0 / ${state.simulation.maxTick}`;
    renderGrid();
    renderTargets();
    updateStepControls();
  }

  function updateStepControls() {
    document.getElementById("step-button").disabled = !state.simulation || state.tick >= state.simulation.maxTick;
    document.getElementById("step-back-button").disabled = !state.simulation || state.tick <= 0;
  }

  function moveSimulationStep(delta) {
    if (!state.simulation) return;
    stopSimulationTimer();
    state.running = false;
    document.getElementById("run-button").textContent = "Resume Signal";
    state.tick = Math.max(0, Math.min(state.simulation.maxTick, state.tick + delta));
    elements.stepReadout.textContent = `Step ${state.tick} / ${state.simulation.maxTick}`;
    renderGrid();
    renderTargets();
    updateStepControls();
    if (state.tick >= state.simulation.maxTick) finishSignalRun();
  }

  document.getElementById("remove-tool").addEventListener("click", (event) => {
    state.erasing = !state.erasing;
    event.currentTarget.setAttribute("aria-pressed", String(state.erasing));
    event.currentTarget.classList.toggle("selected", state.erasing);
    document.getElementById("grid-instruction").textContent = state.erasing ? "Erase mode selected. Click a placed part to remove it." : "Choose a component, then click an empty grid cell to place it.";
    renderRack();
  });

  document.getElementById("reset-button").addEventListener("click", () => {
    state.pieces.clear();
    state.moves = 0;
    invalidateRun();
    render();
  });
  document.getElementById("run-button").addEventListener("click", startSignalRun);
  document.getElementById("step-button").addEventListener("click", () => moveSimulationStep(1));
  document.getElementById("step-back-button").addEventListener("click", () => moveSimulationStep(-1));
  document.getElementById("hint-button").addEventListener("click", () => { elements.hint.textContent = level.hint; });
  document.getElementById("help-button").addEventListener("click", () => document.getElementById("help-dialog").showModal());
  document.getElementById("close-help").addEventListener("click", () => document.getElementById("help-dialog").close());
  document.getElementById("help-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  window.addEventListener("pagehide", stopSimulationTimer);
  window.addEventListener("message", (event) => {
    if (!event.data || typeof event.data !== "object") return;
    const type = event.data.type;
    if (type === "ARCADEVERSE_PAUSE" || type === "ARCADEVERSE_TEARDOWN") {
      state.resumeAfterHost = type === "ARCADEVERSE_PAUSE" && state.running;
      stopSimulationTimer();
      state.running = false;
      document.getElementById("run-button").textContent = "Resume Signal";
    } else if (type === "ARCADEVERSE_RESUME") {
      if (state.resumeAfterHost) {
        state.resumeAfterHost = false;
        startSignalRun();
      }
    }
  });

  let toastTimer = 0;
  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => elements.toast.classList.remove("show"), 2200);
  }

  render();
})();
