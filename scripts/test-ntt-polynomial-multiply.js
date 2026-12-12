const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  MOD,
  ntt,
  multiplyPolynomials
} = require("../assets/js/ntt-polynomial-multiply.js");

test("INTT(NTT(a)) == a and exact equivalence with naive O(n^2) convolution", () => {
  const vec = [1, 2, 3, 4, 5, 6, 7, 8];
  const roundTrip = ntt(ntt(vec, false), true);
  assert.deepEqual(roundTrip, vec);

  const a = [12, 34, 56, 78, 90, 11];
  const b = [9, 8, 7, 6, 5];

  const naive = new Array(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      naive[i + j] = (naive[i + j] + a[i] * b[j]) % MOD;
    }
  }

  const fast = multiplyPolynomials(a, b);
  assert.deepEqual(fast, naive);
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/ntt-polynomial-multiply.js"),
    path.join(__dirname, "../assets/css/ntt-polynomial-multiply.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
