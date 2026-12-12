const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  encodeVarint64,
  decodeVarint64,
  zigzagEncode64,
  zigzagDecode64,
  hexToBytes,
  decodeProtobufMessage
} = require("../assets/js/protobuf-varint-wire.js");

test("signed ZigZag roundtrips and 64-bit varint encoding", () => {
  for (const n of [0n, -1n, 1n, -2n, 2147483647n, -2147483648n, -1000000000000n]) {
    const encZ = zigzagEncode64(n);
    assert.equal(zigzagDecode64(encZ), n);
  }

  for (const v of [0n, 150n, 16384n, (1n << 60n) + 12345n]) {
    const buf = encodeVarint64(v);
    const dec = decodeVarint64(buf, 0);
    assert.equal(dec.value, v);
    assert.equal(dec.length, buf.length);
  }
});

test("nested length-delimited field extraction", () => {
  // field 1 varint 150 (08 96 01), field 3 LEN 3 containing field 1 varint 150 (1a 03 08 96 01)
  const bytes = hexToBytes("08 96 01 1a 03 08 96 01");
  const fields = decodeProtobufMessage(bytes);
  assert.equal(fields.length, 2);
  assert.equal(fields[0].fieldNumber, 1);
  assert.equal(fields[0].value, 150n);
  assert.equal(fields[1].fieldNumber, 3);
  assert.equal(fields[1].wireName, "LEN");
  assert.equal(fields[1].nested[0].fieldNumber, 1);
  assert.equal(fields[1].nested[0].value, 150n);
});

test("zero Unicode emojis in JS, CSS, and test files", () => {
  const files = [
    path.join(__dirname, "../assets/js/protobuf-varint-wire.js"),
    path.join(__dirname, "../assets/css/protobuf-varint-wire.css"),
    __filename
  ];
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${file}`);
  }
});
