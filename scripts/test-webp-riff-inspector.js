const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  parseVP8Dimensions,
  parseWebpRiff,
  buildSampleWebpBuffer
} = require("../assets/js/webp-riff-inspector.js");

test("RIFF/WEBP FourCC validation, odd-byte padding, and VP8/VP8L bit unpacking", () => {
  const sample = buildSampleWebpBuffer();
  const parsed = parseWebpRiff(sample);
  assert.equal(parsed.riff, "RIFF");
  assert.equal(parsed.webp, "WEBP");
  assert.equal(parsed.chunks.length, 1);
  assert.equal(parsed.chunks[0].fourcc, "VP8L");
  assert.equal(parsed.chunks[0].size, 5);
  assert.equal(parsed.chunks[0].paddedSize, 6);
  assert.deepEqual(parsed.chunks[0].info, { width: 320, height: 240, alpha: true });

  // VP8 lossy sync code 0x9d 0x01 0x2a + 640x480 LE
  const vp8 = new Uint8Array(10);
  vp8[3] = 0x9d;
  vp8[4] = 0x01;
  vp8[5] = 0x2a;
  const dv = new DataView(vp8.buffer);
  dv.setUint16(6, 640, true);
  dv.setUint16(8, 480, true);
  assert.deepEqual(parseVP8Dimensions(vp8, 0), { width: 640, height: 480 });
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/webp-riff-inspector.js"),
    path.join(__dirname, "../assets/css/webp-riff-inspector.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
