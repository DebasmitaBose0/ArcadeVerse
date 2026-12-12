(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeWebpRiffInspector = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function readFourCC(bytes, offset) {
    return String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
  }

  function parseVP8Dimensions(bytes, offset) {
    if (offset + 10 > bytes.length) return null;
    if (bytes[offset + 3] !== 0x9d || bytes[offset + 4] !== 0x01 || bytes[offset + 5] !== 0x2a) {
      return null;
    }
    var dv = new DataView(bytes.buffer, bytes.byteOffset + offset, 10);
    return {
      width: dv.getUint16(6, true) & 0x3fff,
      height: dv.getUint16(8, true) & 0x3fff
    };
  }

  function parseVP8LDimensions(bytes, offset) {
    if (offset + 5 > bytes.length || bytes[offset] !== 0x2f) return null;
    var dv = new DataView(bytes.buffer, bytes.byteOffset + offset + 1, 4);
    var bits = dv.getUint32(0, true);
    var width = (bits & 0x3fff) + 1;
    var height = ((bits >>> 14) & 0x3fff) + 1;
    var alpha = ((bits >>> 28) & 1) === 1;
    return { width: width, height: height, alpha: alpha };
  }

  function parseWebpRiff(bytes) {
    if (!bytes || bytes.length < 12) throw new Error("Buffer too small for RIFF header");
    var riff = readFourCC(bytes, 0);
    var webp = readFourCC(bytes, 8);
    if (riff !== "RIFF" || webp !== "WEBP") {
      throw new Error("Invalid RIFF/WEBP FourCC");
    }

    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var fileSize = dv.getUint32(4, true);
    var chunks = [];
    var pos = 12;

    while (pos + 8 <= bytes.length) {
      var fourcc = readFourCC(bytes, pos);
      var size = dv.getUint32(pos + 4, true);
      var dataOff = pos + 8;
      var padded = size + (size & 1);
      var info = null;
      if (fourcc === "VP8 ") info = parseVP8Dimensions(bytes, dataOff);
      else if (fourcc === "VP8L") info = parseVP8LDimensions(bytes, dataOff);
      else if (fourcc === "VP8X" && dataOff + 10 <= bytes.length) {
        var flags = bytes[dataOff];
        var cw = 1 + (bytes[dataOff + 4] | (bytes[dataOff + 5] << 8) | (bytes[dataOff + 6] << 16));
        var ch = 1 + (bytes[dataOff + 7] | (bytes[dataOff + 8] << 8) | (bytes[dataOff + 9] << 16));
        info = { width: cw, height: ch, alpha: (flags & 0x10) !== 0, anim: (flags & 0x02) !== 0 };
      }

      chunks.push({
        fourcc: fourcc,
        offset: pos,
        size: size,
        paddedSize: padded,
        info: info
      });
      pos = dataOff + padded;
    }

    return {
      riff: riff,
      webp: webp,
      fileSize: fileSize,
      chunks: chunks
    };
  }

  function buildSampleWebpBuffer() {
    var buf = new Uint8Array(26);
    var dv = new DataView(buf.buffer);
    "RIFF".split("").forEach(function (c, i) { buf[i] = c.charCodeAt(0); });
    dv.setUint32(4, 18, true);
    "WEBP".split("").forEach(function (c, i) { buf[8 + i] = c.charCodeAt(0); });
    "VP8L".split("").forEach(function (c, i) { buf[12 + i] = c.charCodeAt(0); });
    dv.setUint32(16, 5, true);
    buf[20] = 0x2f;
    var packed = (320 - 1) | ((240 - 1) << 14) | (1 << 28);
    dv.setUint32(21, packed >>> 0, true);
    buf[25] = 0x00; // odd-byte padding
    return buf;
  }

  // --- Browser UI ---
  var state = { modalEl: null, buf: null };

  function renderWebp() {
    if (typeof document === "undefined" || !state.buf) return;
    var out = document.getElementById("wri-out");
    try {
      var parsed = parseWebpRiff(state.buf);
      out.textContent = JSON.stringify(parsed, null, 2);
    } catch (err) {
      out.textContent = "Error: " + err.message;
    }
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    state.buf = buildSampleWebpBuffer();

    var modal = document.createElement("div");
    modal.className = "wri-modal";
    modal.innerHTML =
      '<div class="wri-panel">' +
      '  <div class="wri-header">' +
      '    <h2 class="wri-title">WebP RIFF Chunk &amp; VP8/VP8L Inspector</h2>' +
      '    <button class="wri-close-btn" id="wri-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="wri-body">' +
      '    <pre class="wri-out" id="wri-out"></pre>' +
      "  </div>" +
      '  <div class="wri-stats"><span>RIFF WEBP FourCC</span><span>Odd-Byte Chunk Padding</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;
    document.getElementById("wri-close-btn").addEventListener("click", closeModal);
    renderWebp();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    parseVP8Dimensions: parseVP8Dimensions,
    parseVP8LDimensions: parseVP8LDimensions,
    parseWebpRiff: parseWebpRiff,
    buildSampleWebpBuffer: buildSampleWebpBuffer,
    openModal: openModal,
    closeModal: closeModal
  };
});
