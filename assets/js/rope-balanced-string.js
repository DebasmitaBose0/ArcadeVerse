(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeRopeBalancedString = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function makeLeaf(text) {
    return {
      isLeaf: true,
      text: text,
      weight: text.length,
      length: text.length
    };
  }

  function makeBranch(left, right) {
    if (!left || left.length === 0) return right;
    if (!right || right.length === 0) return left;
    return {
      isLeaf: false,
      left: left,
      right: right,
      weight: left.length,
      length: left.length + right.length
    };
  }

  function fromString(str, chunkSize) {
    var s = String(str || "");
    var cSize = chunkSize || 8;
    if (s.length === 0) return makeLeaf("");
    if (s.length <= cSize) return makeLeaf(s);
    var mid = Math.floor(s.length / 2);
    return makeBranch(fromString(s.slice(0, mid), cSize), fromString(s.slice(mid), cSize));
  }

  function toString(node) {
    if (!node) return "";
    if (node.isLeaf) return node.text;
    return toString(node.left) + toString(node.right);
  }

  function indexAt(node, idx) {
    if (!node || idx < 0 || idx >= node.length) return "";
    var cur = node;
    var i = idx;
    while (!cur.isLeaf) {
      if (i < cur.weight) {
        cur = cur.left;
      } else {
        i -= cur.weight;
        cur = cur.right;
      }
    }
    return cur.text[i];
  }

  function concat(left, right) {
    return makeBranch(left, right);
  }

  function split(node, idx) {
    if (!node) return [makeLeaf(""), makeLeaf("")];
    if (idx <= 0) return [makeLeaf(""), node];
    if (idx >= node.length) return [node, makeLeaf("")];

    if (node.isLeaf) {
      return [makeLeaf(node.text.slice(0, idx)), makeLeaf(node.text.slice(idx))];
    }

    if (idx < node.weight) {
      var lSplit = split(node.left, idx);
      return [lSplit[0], concat(lSplit[1], node.right)];
    } else if (idx > node.weight) {
      var rSplit = split(node.right, idx - node.weight);
      return [concat(node.left, rSplit[0]), rSplit[1]];
    } else {
      return [node.left, node.right];
    }
  }

  function insertText(node, idx, str) {
    var parts = split(node, idx);
    return concat(concat(parts[0], fromString(str, 8)), parts[1]);
  }

  function deleteText(node, start, len) {
    var p1 = split(node, start);
    var p2 = split(p1[1], len);
    return concat(p1[0], p2[1]);
  }

  // --- Browser UI ---
  var state = {
    modalEl: null,
    history: [],
    rope: null
  };

  function renderRope() {
    if (typeof document === "undefined" || !state.rope) return;
    var canvas = document.getElementById("rbs-canvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    function drawNode(node, x, y, dx) {
      if (!node) return;
      if (!node.isLeaf) {
        ctx.strokeStyle = "#334155";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - dx, y + 52);
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx, y + 52);
        ctx.stroke();
        drawNode(node.left, x - dx, y + 52, dx * 0.5);
        drawNode(node.right, x + dx, y + 52, dx * 0.5);
      }

      ctx.fillStyle = node.isLeaf ? "#0284c7" : "#1e293b";
      ctx.strokeStyle = node.isLeaf ? "#38bdf8" : "#475569";
      ctx.beginPath();
      ctx.roundRect(x - 24, y - 12, 48, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(node.isLeaf ? '"' + node.text + '"' : "w:" + node.weight, x, y);
    }

    drawNode(state.rope, w * 0.5, 28, w * 0.24);

    var statsEl = document.getElementById("rbs-stats-text");
    if (statsEl) {
      statsEl.textContent = 'Text: "' + toString(state.rope) + '" | Undo Depth: ' + state.history.length;
    }
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    state.rope = fromString("ARCADE-ROPE", 4);
    state.history = [state.rope];

    var modal = document.createElement("div");
    modal.className = "rbs-modal";
    modal.innerHTML =
      '<div class="rbs-panel">' +
      '  <div class="rbs-header">' +
      '    <h2 class="rbs-title">Immutable Binary Rope Text-Buffer Lab</h2>' +
      '    <button class="rbs-close-btn" id="rbs-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="rbs-body">' +
      '    <canvas id="rbs-canvas" width="520" height="250"></canvas>' +
      '    <div class="rbs-controls">' +
      '      <button class="rbs-btn rbs-btn-primary" id="rbs-ins-btn">Insert "JS" at 6</button>' +
      '      <button class="rbs-btn" id="rbs-del-btn">Delete 2 chars at 2</button>' +
      '      <button class="rbs-btn" id="rbs-undo-btn">Undo</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="rbs-stats"><span id="rbs-stats-text">Ready</span><span>O(log n) Split / Concat</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;

    document.getElementById("rbs-ins-btn").addEventListener("click", function () {
      state.history.push(state.rope);
      state.rope = insertText(state.rope, Math.min(6, state.rope.length), "JS");
      renderRope();
    });
    document.getElementById("rbs-del-btn").addEventListener("click", function () {
      if (state.rope.length >= 2) {
        state.history.push(state.rope);
        state.rope = deleteText(state.rope, Math.min(2, state.rope.length - 2), 2);
        renderRope();
      }
    });
    document.getElementById("rbs-undo-btn").addEventListener("click", function () {
      if (state.history.length > 0) {
        state.rope = state.history.pop();
        renderRope();
      }
    });
    document.getElementById("rbs-close-btn").addEventListener("click", closeModal);
    renderRope();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    fromString: fromString,
    toString: toString,
    indexAt: indexAt,
    concat: concat,
    split: split,
    insertText: insertText,
    deleteText: deleteText,
    openModal: openModal,
    closeModal: closeModal
  };
});
