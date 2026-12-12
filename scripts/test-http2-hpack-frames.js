const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  parseHttp2FrameHeader,
  buildHttp2FrameHeader,
  encodeHpackInt,
  decodeHpackInt,
  decodeHpackHuffman
} = require("../assets/js/http2-hpack-frames.js");

test("RFC 7541 HPACK integer prefix bit-packing, Huffman decoding, and 24-bit frame header", () => {
  const enc1337 = encodeHpackInt(1337, 5, 0);
  assert.deepEqual(Array.from(enc1337), [31, 154, 10]);
  assert.equal(decodeHpackInt(enc1337, 0, 5).value, 1337);

  const enc10 = encodeHpackInt(10, 5, 0);
  assert.deepEqual(Array.from(enc10), [10]);
  assert.equal(decodeHpackInt(enc10, 0, 5).value, 10);

  // RFC 7541 C.4.1: "www.example.com"
  const huffBytes = new Uint8Array([
    0xf1, 0xe3, 0xc2, 0xe5, 0xf2, 0x3a, 0x6b, 0xa0, 0xab, 0x90, 0xf4, 0xff
  ]);
  assert.equal(decodeHpackHuffman(huffBytes), "www.example.com");

  const hdrBytes = buildHttp2FrameHeader(16384, 1, 0x05, 13);
  const parsed = parseHttp2FrameHeader(hdrBytes);
  assert.equal(parsed.length, 16384);
  assert.equal(parsed.typeName, "HEADERS");
  assert.equal(parsed.flags, 5);
  assert.equal(parsed.streamId, 13);
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/http2-hpack-frames.js"),
    path.join(__dirname, "../assets/css/http2-hpack-frames.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
