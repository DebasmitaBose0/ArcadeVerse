(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeSqliteBtreePageLab = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SQLITE_MAGIC = "SQLite format 3\0";

  function readVarint64(bytes, offset) {
    var pos = offset || 0;
    var val = 0n;
    var len = 0;
    for (var i = 0; i < 9; i++) {
      var b = BigInt(bytes[pos + i]);
      len++;
      if (i === 8) {
        val = (val << 8n) | b;
        break;
      }
      val = (val << 7n) | (b & 0x7fn);
      if ((b & 0x80n) === 0n) break;
    }
    return { value: val, length: len };
  }

  function encodeVarint64(val) {
    var v = BigInt(val);
    if (v <= 0x7fn) return new Uint8Array([Number(v)]);
    var parts = [Number(v & 0x7fn)];
    v >>= 7n;
    while (v > 0n) {
      parts.push(Number((v & 0x7fn) | 0x80n));
      v >>= 7n;
    }
    parts.reverse();
    return new Uint8Array(parts);
  }

  function serialTypeByteLength(st) {
    if (st === 0 || st === 8 || st === 9) return 0;
    if (st === 1) return 1;
    if (st === 2) return 2;
    if (st === 3) return 3;
    if (st === 4) return 4;
    if (st === 5) return 6;
    if (st === 6 || st === 7) return 8;
    if (st >= 12) return st % 2 === 0 ? (st - 12) / 2 : (st - 13) / 2;
    return 0;
  }

  function decodeSerialValue(bytes, offset, st) {
    var len = serialTypeByteLength(st);
    if (st === 0) return null;
    if (st === 8) return 0;
    if (st === 9) return 1;
    if (st >= 1 && st <= 6) {
      var n = 0;
      for (var i = 0; i < len; i++) n = n * 256 + bytes[offset + i];
      return n;
    }
    if (st === 7) {
      var dv = new DataView(bytes.buffer, bytes.byteOffset + offset, 8);
      return dv.getFloat64(0, false);
    }
    if (st >= 13 && st % 2 === 1) {
      var s = "";
      for (var j = 0; j < len; j++) s += String.fromCharCode(bytes[offset + j]);
      return s;
    }
    return bytes.slice(offset, offset + len);
  }

  function generateSampleSqlitePage() {
    var buf = new Uint8Array(512);
    var view = new DataView(buf.buffer);
    for (var i = 0; i < SQLITE_MAGIC.length; i++) {
      buf[i] = SQLITE_MAGIC.charCodeAt(i);
    }
    view.setUint16(16, 512, false);
    buf[18] = 1;
    buf[19] = 1;
    view.setUint32(28, 1, false);
    view.setUint32(56, 1, false);

    buf[100] = 0x0d; // Table leaf
    view.setUint16(103, 2, false);
    view.setUint16(105, 460, false);

    // Cell 0 at 480
    view.setUint16(108, 480, false);
    buf[480] = 7;
    buf[481] = 1;
    buf[482] = 3;
    buf[483] = 1;
    buf[484] = 17;
    buf[485] = 42;
    buf[486] = 79; // 'O'
    buf[487] = 75; // 'K'

    // Cell 1 at 460
    view.setUint16(110, 460, false);
    buf[460] = 7;
    buf[461] = 2;
    buf[462] = 3;
    buf[463] = 1;
    buf[464] = 17;
    buf[465] = 99;
    buf[466] = 68; // 'D'
    buf[467] = 66; // 'B'

    return buf;
  }

  function parseSqlitePage(bytes) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var magic = "";
    for (var i = 0; i < 16; i++) magic += String.fromCharCode(bytes[i]);
    var pageSize = view.getUint16(16, false);
    var pageType = bytes[100];
    var cellCount = view.getUint16(103, false);
    var cells = [];

    for (var c = 0; c < cellCount; c++) {
      var ptr = view.getUint16(108 + c * 2, false);
      var pos = ptr;
      var payLen = readVarint64(bytes, pos);
      pos += payLen.length;
      var rowid = readVarint64(bytes, pos);
      pos += rowid.length;
      var recStart = pos;
      var hdrLen = readVarint64(bytes, pos);
      var hdrEnd = recStart + Number(hdrLen.value);
      pos += hdrLen.length;
      var sts = [];
      while (pos < hdrEnd) {
        var st = readVarint64(bytes, pos);
        sts.push(Number(st.value));
        pos += st.length;
      }
      var valPos = hdrEnd;
      var values = [];
      for (var k = 0; k < sts.length; k++) {
        values.push(decodeSerialValue(bytes, valPos, sts[k]));
        valPos += serialTypeByteLength(sts[k]);
      }
      cells.push({
        index: c,
        offset: ptr,
        endOffset: valPos,
        rowid: Number(rowid.value),
        serialTypes: sts,
        values: values
      });
    }

    return {
      magic: magic,
      validMagic: magic === SQLITE_MAGIC,
      pageSize: pageSize,
      pageType: pageType,
      cells: cells
    };
  }

  // --- Browser UI ---
  var state = { modalEl: null, buf: null, selectedCell: 0 };

  function renderPage() {
    if (typeof document === "undefined" || !state.buf) return;
    var parsed = parseSqlitePage(state.buf);
    var cell = parsed.cells[state.selectedCell] || null;
    var hexEl = document.getElementById("sbp-hex");
    if (hexEl) {
      var html = "";
      for (var i = 0; i < state.buf.length; i++) {
        var bHex = state.buf[i].toString(16).padStart(2, "0");
        var inCell = cell && i >= cell.offset && i < cell.endOffset;
        html += '<span class="' + (inCell ? "sbp-hl" : "") + '">' + bHex + "</span> ";
        if ((i + 1) % 16 === 0) html += "\n";
      }
      hexEl.innerHTML = html;
    }
    var statsEl = document.getElementById("sbp-stats-text");
    if (statsEl && cell) {
      statsEl.textContent =
        "RowID: " + cell.rowid + " | Values: " + JSON.stringify(cell.values);
    }
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    state.buf = generateSampleSqlitePage();
    var parsed = parseSqlitePage(state.buf);

    var modal = document.createElement("div");
    modal.className = "sbp-modal";
    var btns = parsed.cells
      .map(function (c) {
        return '<button class="sbp-btn" data-c="' + c.index + '">Cell #' + c.index + " (RowID " + c.rowid + ")</button>";
      })
      .join("");

    modal.innerHTML =
      '<div class="sbp-panel">' +
      '  <div class="sbp-header">' +
      '    <h2 class="sbp-title">SQLite B-Tree Page &amp; Serial-Type Lab</h2>' +
      '    <button class="sbp-close-btn" id="sbp-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="sbp-body">' +
      '    <pre class="sbp-hex" id="sbp-hex"></pre>' +
      '    <div class="sbp-controls">' + btns + "</div>" +
      "  </div>" +
      '  <div class="sbp-stats"><span id="sbp-stats-text">Ready</span><span>SQLite format 3</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;

    modal.querySelectorAll(".sbp-btn[data-c]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.selectedCell = parseInt(btn.getAttribute("data-c"), 10);
        renderPage();
      });
    });
    document.getElementById("sbp-close-btn").addEventListener("click", closeModal);
    renderPage();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    SQLITE_MAGIC: SQLITE_MAGIC,
    readVarint64: readVarint64,
    encodeVarint64: encodeVarint64,
    serialTypeByteLength: serialTypeByteLength,
    generateSampleSqlitePage: generateSampleSqlitePage,
    parseSqlitePage: parseSqlitePage,
    openModal: openModal,
    closeModal: closeModal
  };
});
