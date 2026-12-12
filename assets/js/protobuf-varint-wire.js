(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeProtobufVarintWire = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var WIRE_TYPES = {
    0: "VARINT",
    1: "I64",
    2: "LEN",
    3: "SGROUP",
    4: "EGROUP",
    5: "I32"
  };

  function encodeVarint64(val) {
    var v = BigInt(val) & 0xffffffffffffffffn;
    var out = [];
    while (v >= 0x80n) {
      out.push(Number((v & 0x7fn) | 0x80n));
      v >>= 7n;
    }
    out.push(Number(v));
    return new Uint8Array(out);
  }

  function decodeVarint64(bytes, offset) {
    var pos = offset || 0;
    var res = 0n;
    var shift = 0n;
    var len = 0;
    while (pos + len < bytes.length && len < 10) {
      var b = BigInt(bytes[pos + len]);
      res |= (b & 0x7fn) << shift;
      len++;
      if ((b & 0x80n) === 0n) {
        return { value: res, length: len };
      }
      shift += 7n;
    }
    throw new Error("Truncated or overlong varint");
  }

  function zigzagEncode64(n) {
    var v = BigInt(n);
    return ((v << 1n) ^ (v >> 63n)) & 0xffffffffffffffffn;
  }

  function zigzagDecode64(u) {
    var v = BigInt(u);
    return (v >> 1n) ^ -(v & 1n);
  }

  function hexToBytes(hex) {
    var clean = String(hex || "").replace(/[^0-9a-fA-F]/g, "");
    var out = new Uint8Array(Math.floor(clean.length / 2));
    for (var i = 0; i < out.length; i++) {
      out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }

  function decodeProtobufMessage(bytes) {
    var fields = [];
    var pos = 0;
    while (pos < bytes.length) {
      var tagDec = decodeVarint64(bytes, pos);
      pos += tagDec.length;
      var tag = Number(tagDec.value);
      var fieldNumber = tag >>> 3;
      var wireType = tag & 7;
      var entry = {
        fieldNumber: fieldNumber,
        wireType: wireType,
        wireName: WIRE_TYPES[wireType] || "UNKNOWN"
      };

      if (wireType === 0) {
        var vDec = decodeVarint64(bytes, pos);
        pos += vDec.length;
        entry.value = vDec.value;
        entry.zigzag = zigzagDecode64(vDec.value);
      } else if (wireType === 1) {
        if (pos + 8 > bytes.length) throw new Error("Truncated I64");
        entry.bytes = bytes.slice(pos, pos + 8);
        pos += 8;
      } else if (wireType === 2) {
        var lenDec = decodeVarint64(bytes, pos);
        pos += lenDec.length;
        var byteLen = Number(lenDec.value);
        if (pos + byteLen > bytes.length) throw new Error("Truncated LEN");
        var slice = bytes.slice(pos, pos + byteLen);
        pos += byteLen;
        entry.bytes = slice;
        try {
          if (byteLen > 0) entry.nested = decodeProtobufMessage(slice);
        } catch (_e) {
          entry.nested = null;
        }
      } else if (wireType === 5) {
        if (pos + 4 > bytes.length) throw new Error("Truncated I32");
        entry.bytes = bytes.slice(pos, pos + 4);
        pos += 4;
      } else {
        throw new Error("Unsupported wire type " + wireType);
      }
      fields.push(entry);
    }
    return fields;
  }

  // --- Browser UI ---
  var state = { modalEl: null };

  function renderDecoded() {
    if (typeof document === "undefined") return;
    var hex = document.getElementById("pvw-hex").value;
    var out = document.getElementById("pvw-out");
    try {
      var bytes = hexToBytes(hex);
      var fields = decodeProtobufMessage(bytes);
      out.textContent = JSON.stringify(
        fields,
        function (_k, v) {
          return typeof v === "bigint" ? v.toString() : v;
        },
        2
      );
    } catch (err) {
      out.textContent = "Decode Error: " + err.message;
    }
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    var modal = document.createElement("div");
    modal.className = "pvw-modal";
    modal.innerHTML =
      '<div class="pvw-panel">' +
      '  <div class="pvw-header">' +
      '    <h2 class="pvw-title">Protobuf Wire-Format &amp; Varint Inspector</h2>' +
      '    <button class="pvw-close-btn" id="pvw-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="pvw-body">' +
      '    <input class="pvw-input" id="pvw-hex" value="08 96 01 12 07 74 65 73 74 69 6e 67">' +
      '    <pre class="pvw-out" id="pvw-out"></pre>' +
      "  </div>" +
      '  <div class="pvw-stats"><span>LEB128 Base-128 Varint</span><span>ZigZag sint32/sint64</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;

    document.getElementById("pvw-hex").addEventListener("input", renderDecoded);
    document.getElementById("pvw-close-btn").addEventListener("click", closeModal);
    renderDecoded();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    encodeVarint64: encodeVarint64,
    decodeVarint64: decodeVarint64,
    zigzagEncode64: zigzagEncode64,
    zigzagDecode64: zigzagDecode64,
    hexToBytes: hexToBytes,
    decodeProtobufMessage: decodeProtobufMessage,
    openModal: openModal,
    closeModal: closeModal
  };
});
