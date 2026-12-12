(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeFibonacciHeapLab = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function createNode(key) {
    var node = {
      key: key,
      degree: 0,
      mark: false,
      parent: null,
      child: null,
      left: null,
      right: null
    };
    node.left = node;
    node.right = node;
    return node;
  }

  function createFibonacciHeap() {
    return {
      min: null,
      n: 0
    };
  }

  function addToRootList(heap, node) {
    node.parent = null;
    if (!heap.min) {
      node.left = node;
      node.right = node;
      heap.min = node;
    } else {
      node.left = heap.min;
      node.right = heap.min.right;
      heap.min.right.left = node;
      heap.min.right = node;
      if (node.key < heap.min.key) {
        heap.min = node;
      }
    }
  }

  function removeFromList(node) {
    if (node.right === node) return null;
    node.left.right = node.right;
    node.right.left = node.left;
    return node.right;
  }

  function insert(heap, key) {
    var node = createNode(key);
    addToRootList(heap, node);
    heap.n++;
    return node;
  }

  function linkTrees(y, x) {
    removeFromList(y);
    y.parent = x;
    if (!x.child) {
      x.child = y;
      y.left = y;
      y.right = y;
    } else {
      y.left = x.child;
      y.right = x.child.right;
      x.child.right.left = y;
      x.child.right = y;
    }
    x.degree++;
    y.mark = false;
  }

  function getRootList(heap) {
    var list = [];
    if (!heap.min) return list;
    var cur = heap.min;
    do {
      list.push(cur);
      cur = cur.right;
    } while (cur !== heap.min);
    return list;
  }

  function consolidate(heap) {
    var maxDeg = Math.floor(Math.log2(Math.max(1, heap.n))) + 3;
    var A = new Array(maxDeg + 1).fill(null);
    var roots = getRootList(heap);

    for (var i = 0; i < roots.length; i++) {
      var x = roots[i];
      var d = x.degree;
      while (A[d]) {
        var y = A[d];
        if (x.key > y.key) {
          var tmp = x;
          x = y;
          y = tmp;
        }
        linkTrees(y, x);
        A[d] = null;
        d++;
      }
      A[d] = x;
    }

    heap.min = null;
    for (var j = 0; j < A.length; j++) {
      if (A[j]) {
        addToRootList(heap, A[j]);
      }
    }
  }

  function extractMin(heap) {
    var z = heap.min;
    if (!z) return null;

    if (z.child) {
      var children = [];
      var c = z.child;
      do {
        children.push(c);
        c = c.right;
      } while (c !== z.child);

      for (var i = 0; i < children.length; i++) {
        addToRootList(heap, children[i]);
      }
    }

    var nextRoot = removeFromList(z);
    heap.n--;
    if (!nextRoot) {
      heap.min = null;
    } else {
      heap.min = nextRoot;
      consolidate(heap);
    }
    return z.key;
  }

  function cut(heap, x, y) {
    if (x.right === x) {
      y.child = null;
    } else {
      if (y.child === x) y.child = x.right;
      removeFromList(x);
    }
    y.degree--;
    x.mark = false;
    addToRootList(heap, x);
  }

  function cascadingCut(heap, y) {
    var z = y.parent;
    if (z) {
      if (!y.mark) {
        y.mark = true;
      } else {
        cut(heap, y, z);
        cascadingCut(heap, z);
      }
    }
  }

  function decreaseKey(heap, x, newKey) {
    if (newKey > x.key) return false;
    x.key = newKey;
    var y = x.parent;
    if (y && x.key < y.key) {
      cut(heap, x, y);
      cascadingCut(heap, y);
    }
    if (heap.min && x.key < heap.min.key) {
      heap.min = x;
    }
    return true;
  }

  function getPotential(heap) {
    var roots = getRootList(heap);
    var marks = 0;
    function countMarks(node) {
      if (node.mark) marks++;
      if (node.child) {
        var c = node.child;
        do {
          countMarks(c);
          c = c.right;
        } while (c !== node.child);
      }
    }
    for (var i = 0; i < roots.length; i++) {
      countMarks(roots[i]);
    }
    return {
      trees: roots.length,
      marks: marks,
      phi: roots.length + 2 * marks
    };
  }

  // --- Browser UI ---
  var state = {
    modalEl: null,
    heap: null
  };

  function renderHeap() {
    if (typeof document === "undefined" || !state.heap) return;
    var canvas = document.getElementById("fhl-canvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    var roots = getRootList(state.heap);
    var stepX = w / Math.max(1, roots.length + 1);

    function drawTree(node, x, y, spread) {
      ctx.fillStyle = node === state.heap.min ? "#0284c7" : node.mark ? "#d97706" : "#1e293b";
      ctx.strokeStyle = node === state.heap.min ? "#38bdf8" : "#475569";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(node.key), x, y);

      if (node.child) {
        var kids = [];
        var c = node.child;
        do {
          kids.push(c);
          c = c.right;
        } while (c !== node.child);

        for (var i = 0; i < kids.length; i++) {
          var kx = x + (i - (kids.length - 1) * 0.5) * spread;
          var ky = y + 48;
          ctx.strokeStyle = "#334155";
          ctx.beginPath();
          ctx.moveTo(x, y + 14);
          ctx.lineTo(kx, ky - 14);
          ctx.stroke();
          drawTree(kids[i], kx, ky, spread * 0.6);
        }
      }
    }

    for (var r = 0; r < roots.length; r++) {
      drawTree(roots[r], stepX * (r + 1), 36, 44);
    }

    var pot = getPotential(state.heap);
    var statsEl = document.getElementById("fhl-stats-text");
    if (statsEl) {
      statsEl.textContent =
        "n=" +
        state.heap.n +
        " | t(H)=" +
        pot.trees +
        " | m(H)=" +
        pot.marks +
        " | Phi=" +
        pot.phi;
    }
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    state.heap = createFibonacciHeap();
    [12, 5, 24, 8, 19, 3, 15].forEach(function (k) {
      insert(state.heap, k);
    });

    var modal = document.createElement("div");
    modal.className = "fhl-modal";
    modal.innerHTML =
      '<div class="fhl-panel">' +
      '  <div class="fhl-header">' +
      '    <h2 class="fhl-title">Fibonacci Heap &amp; Amortized Potential Lab</h2>' +
      '    <button class="fhl-close-btn" id="fhl-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="fhl-body">' +
      '    <canvas id="fhl-canvas" width="520" height="260"></canvas>' +
      '    <div class="fhl-controls">' +
      '      <button class="fhl-btn fhl-btn-primary" id="fhl-ins-btn">Insert Random Key</button>' +
      '      <button class="fhl-btn" id="fhl-ext-btn">Extract Min (Consolidate)</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="fhl-stats"><span id="fhl-stats-text">Ready</span><span>Phi(H) = t(H) + 2*m(H)</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;

    document.getElementById("fhl-ins-btn").addEventListener("click", function () {
      insert(state.heap, Math.floor(Math.random() * 90) + 1);
      renderHeap();
    });
    document.getElementById("fhl-ext-btn").addEventListener("click", function () {
      extractMin(state.heap);
      renderHeap();
    });
    document.getElementById("fhl-close-btn").addEventListener("click", closeModal);
    renderHeap();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    createFibonacciHeap: createFibonacciHeap,
    insert: insert,
    extractMin: extractMin,
    decreaseKey: decreaseKey,
    getPotential: getPotential,
    openModal: openModal,
    closeModal: closeModal
  };
});
