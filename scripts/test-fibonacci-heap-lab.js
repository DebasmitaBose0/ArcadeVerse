const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  createFibonacciHeap,
  insert,
  extractMin,
  decreaseKey,
  getPotential
} = require("../assets/js/fibonacci-heap-lab.js");

test("min-heap invariant across randomized insert, decreaseKey, and extractMin stress sequence", () => {
  const heap = createFibonacciHeap();
  const nodes = [];
  for (let i = 0; i < 40; i++) {
    const key = ((i * 37) % 100) + 10;
    nodes.push({ node: insert(heap, key), key });
  }

  // Force consolidation
  const firstMin = extractMin(heap);
  assert.equal(firstMin, 10);

  // Decrease keys on surviving nodes to trigger cuts & cascading cuts
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].key > 10 && i % 3 === 0) {
      const newKey = Math.max(1, nodes[i].key - 25);
      decreaseKey(heap, nodes[i].node, newKey);
    }
  }

  const pot = getPotential(heap);
  assert.equal(pot.phi, pot.trees + 2 * pot.marks);

  let prev = -Infinity;
  while (heap.n > 0) {
    const cur = extractMin(heap);
    assert.ok(cur >= prev, `Min-heap invariant violated: ${prev} -> ${cur}`);
    prev = cur;
  }
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/fibonacci-heap-lab.js"),
    path.join(__dirname, "../assets/css/fibonacci-heap-lab.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
