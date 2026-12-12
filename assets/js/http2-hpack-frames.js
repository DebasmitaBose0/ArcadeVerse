(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeHttp2HpackFrames = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var FRAME_TYPES = {
    0: "DATA",
    1: "HEADERS",
    2: "PRIORITY",
    3: "RST_STREAM",
    4: "SETTINGS",
    5: "PUSH_PROMISE",
    6: "PING",
    7: "GOAWAY",
    8: "WINDOW_UPDATE",
    9: "CONTINUATION"
  };

  function parseHttp2FrameHeader(bytes) {
    if (!bytes || bytes.length < 9) throw new Error("Frame header requires 9 bytes");
    var length = (bytes[0] << 16) | (bytes[1] << 8) | bytes[2];
    var type = bytes[3];
    var flags = bytes[4];
    var streamId =
      ((bytes[5] & 0x7f) << 24) | (bytes[6] << 16) | (bytes[7] << 8) | bytes[8];
    return {
      length: length,
      type: type,
      typeName: FRAME_TYPES[type] || "UNKNOWN",
      flags: flags,
      streamId: streamId >>> 0
    };
  }

  function buildHttp2FrameHeader(length, type, flags, streamId) {
    var out = new Uint8Array(9);
    out[0] = (length >>> 16) & 0xff;
    out[1] = (length >>> 8) & 0xff;
    out[2] = length & 0xff;
    out[3] = type & 0xff;
    out[4] = flags & 0xff;
    var sid = streamId & 0x7fffffff;
    out[5] = (sid >>> 24) & 0x7f;
    out[6] = (sid >>> 16) & 0xff;
    out[7] = (sid >>> 8) & 0xff;
    out[8] = sid & 0xff;
    return out;
  }

  function encodeHpackInt(value, prefixBits, firstByteMask) {
    var maxPrefix = (1 << prefixBits) - 1;
    var mask = firstByteMask || 0;
    if (value < maxPrefix) {
      return new Uint8Array([mask | value]);
    }
    var out = [mask | maxPrefix];
    var rem = value - maxPrefix;
    while (rem >= 128) {
      out.push((rem % 128) + 128);
      rem = Math.floor(rem / 128);
    }
    out.push(rem);
    return new Uint8Array(out);
  }

  function decodeHpackInt(bytes, offset, prefixBits) {
    var pos = offset || 0;
    var maxPrefix = (1 << prefixBits) - 1;
    var val = bytes[pos] & maxPrefix;
    var len = 1;
    if (val < maxPrefix) {
      return { value: val, length: len };
    }
    var m = 0;
    while (pos + len < bytes.length) {
      var b = bytes[pos + len];
      len++;
      val += (b & 0x7f) * Math.pow(2, m);
      m += 7;
      if ((b & 0x80) === 0) break;
    }
    return { value: val, length: len };
  }

  // RFC 7541 Appendix B Huffman codes for common URL/header characters
  var HUFFMAN_TABLE = [
    [46, 0x17, 6], [47, 0x18, 6], [48, 0x0, 5], [49, 0x1, 5], [50, 0x2, 5],
    [97, 0x3, 5], [99, 0x4, 5], [101, 0x5, 5], [105, 0x6, 5], [111, 0x7, 5],
    [115, 0x8, 5], [116, 0x9, 5], [32, 0x14, 6], [37, 0x15, 6], [45, 0x16, 6],
    [51, 0x19, 6], [52, 0x1a, 6], [53, 0x1b, 6], [54, 0x1c, 6], [55, 0x1d, 6],
    [56, 0x1e, 6], [57, 0x1f, 6], [61, 0x20, 6], [65, 0x21, 6], [95, 0x22, 6],
    [98, 0x23, 6], [100, 0x24, 6], [102, 0x25, 6], [103, 0x26, 6], [104, 0x27, 6],
    [108, 0x28, 6], [109, 0x29, 6], [110, 0x2a, 6], [112, 0x2b, 6], [114, 0x2c, 6],
    [117, 0x2d, 6], [58, 0x5c, 7], [66, 0x5d, 7], [67, 0x5e, 7], [68, 0x5f, 7],
    [106, 0x74, 7], [107, 0x75, 7], [113, 0x76, 7], [118, 0x77, 7], [119, 0x78, 7],
    [120, 0x79, 7], [121, 0x7a, 7], [122, 0x7b, 7]
  ];

  function decodeHpackHuffman(bytes) {
    var bits = "";
    for (var i = 0; i < bytes.length; i++) {
      bits += bytes[i].toString(2).padStart(8, "0");
    }
    var out = "";
    var pos = 0;
    while (pos < bits.length) {
      var rem = bits.length - pos;
      if (rem < 5 || (rem <= 7 && bits.slice(pos) === "1".repeat(rem))) break;
      var matched = false;
      for (var k = 0; k < HUFFMAN_TABLE.length; k++) {
        var entry = HUFFMAN_TABLE[k];
        var len = entry[2];
        if (pos + len <= bits.length) {
          var code = parseInt(bits.slice(pos, pos + len), 2);
          if (code === entry[1]) {
            out += String.fromCharCode(entry[0]);
            pos += len;
            matched = true;
            break;
          }
        }
      }
      if (!matched) break;
    }
    return out;
  }

  // --- Browser UI ---
  var state = { modalEl: null };

  function renderFrame() {
    if (typeof document === "undefined") return;
    var hex = document.getElementById("h2h-hex").value.replace(/[^0-9a-fA-F]/g, "");
    var bytes = new Uint8Array(Math.floor(hex.length / 2));
    for (var i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    var out = document.getElementById("h2h-out");
    try {
      var hdr = parseHttp2FrameHeader(bytes);
      out.textContent = JSON.stringify(hdr, null, 2);
    } catch (err) {
      out.textContent = "Error: " + err.message;
    }
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    var modal = document.createElement("div");
    modal.className = "h2h-modal";
    modal.innerHTML =
      '<div class="h2h-panel">' +
      '  <div class="h2h-header">' +
      '    <h2 class="h2h-title">HTTP/2 Binary Frame &amp; HPACK Inspector</h2>' +
      '    <button class="h2h-close-btn" id="h2h-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="h2h-body">' +
      '    <input class="h2h-input" id="h2h-hex" value="00 00 18 01 05 00 00 00 01">' +
      '    <pre class="h2h-out" id="h2h-out"></pre>' +
      "  </div>" +
      '  <div class="h2h-stats"><span>9-Byte Frame Header</span><span>RFC 7541 HPACK Codec</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;

    document.getElementById("h2h-hex").addEventListener("input", renderFrame);
    document.getElementById("h2h-close-btn").addEventListener("click", closeModal);
    renderFrame();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    FRAME_TYPES: FRAME_TYPES,
    parseHttp2FrameHeader: parseHttp2FrameHeader,
    buildHttp2FrameHeader: buildHttp2FrameHeader,
    encodeHpackInt: encodeHpackInt,
    decodeHpackInt: decodeHpackInt,
    decodeHpackHuffman: decodeHpackHuffman,
    openModal: openModal,
    closeModal: closeModal
  };
});
