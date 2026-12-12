(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeTomlLexerParser = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function stripComment(line) {
    var inStr = false;
    var q = "";
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (inStr) {
        if (ch === q && line[i - 1] !== "\\") inStr = false;
      } else if (ch === '"' || ch === "'") {
        inStr = true;
        q = ch;
      } else if (ch === "#") {
        return line.slice(0, i);
      }
    }
    return line;
  }

  function splitKeyPath(str) {
    var out = [];
    var cur = "";
    var inQ = false;
    var q = "";
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (inQ) {
        if (ch === q) inQ = false;
        else cur += ch;
      } else if (ch === '"' || ch === "'") {
        inQ = true;
        q = ch;
      } else if (ch === ".") {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim() !== "" || out.length > 0) out.push(cur.trim());
    return out;
  }

  function splitTopLevel(str, delim) {
    var res = [];
    var cur = "";
    var depth = 0;
    var inStr = false;
    var q = "";
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (inStr) {
        cur += ch;
        if (ch === q && str[i - 1] !== "\\") inStr = false;
      } else {
        if (ch === '"' || ch === "'") {
          inStr = true;
          q = ch;
          cur += ch;
        } else if (ch === "[" || ch === "{") {
          depth++;
          cur += ch;
        } else if (ch === "]" || ch === "}") {
          depth--;
          cur += ch;
        } else if (ch === delim && depth === 0) {
          if (cur.trim()) res.push(cur.trim());
          cur = "";
        } else {
          cur += ch;
        }
      }
    }
    if (cur.trim()) res.push(cur.trim());
    return res;
  }

  function parseValue(raw, lineNum) {
    var s = raw.trim();
    if (s === "true") return true;
    if (s === "false") return false;
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      return s.slice(1, -1);
    }
    if (s.startsWith("[") && s.endsWith("]")) {
      var inner = s.slice(1, -1).trim();
      if (!inner) return [];
      return splitTopLevel(inner, ",").map(function (it) {
        return parseValue(it, lineNum);
      });
    }
    if (s.startsWith("{") && s.endsWith("}")) {
      var obj = {};
      var body = s.slice(1, -1).trim();
      if (!body) return obj;
      splitTopLevel(body, ",").forEach(function (pair) {
        var eq = pair.indexOf("=");
        if (eq === -1) throw { line: lineNum, col: 1, message: "Invalid inline table" };
        setPath(obj, splitKeyPath(pair.slice(0, eq)), parseValue(pair.slice(eq + 1), lineNum), lineNum);
      });
      return obj;
    }
    if (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/.test(s)) {
      return s;
    }
    var num = s.replace(/_/g, "");
    if (/^[+-]?\d+$/.test(num)) return parseInt(num, 10);
    if (/^[+-]?\d+\.\d+$/.test(num)) return parseFloat(num);
    throw { line: lineNum, col: 1, message: "Invalid value: " + s };
  }

  function setPath(target, parts, val, lineNum) {
    var cur = target;
    for (var i = 0; i < parts.length - 1; i++) {
      var k = parts[i];
      if (cur[k] === undefined) cur[k] = {};
      else if (typeof cur[k] !== "object" || Array.isArray(cur[k])) {
        throw { line: lineNum, col: 1, message: "Key conflict at " + k };
      }
      cur = cur[k];
    }
    var last = parts[parts.length - 1];
    if (Object.prototype.hasOwnProperty.call(cur, last)) {
      throw { line: lineNum, col: 1, message: "Duplicate key " + last };
    }
    cur[last] = val;
  }

  function parseTOMLv1(input) {
    var root = {};
    var curTable = root;
    var definedTables = new Set();
    var errors = [];
    var lines = String(input || "").split(/\r?\n/);

    for (var i = 0; i < lines.length; i++) {
      var lineNum = i + 1;
      var line = stripComment(lines[i]).trim();
      if (!line) continue;
      try {
        if (line.startsWith("[[") && line.endsWith("]]")) {
          var ap = splitKeyPath(line.slice(2, -2));
          var cA = root;
          for (var a = 0; a < ap.length - 1; a++) {
            if (!cA[ap[a]]) cA[ap[a]] = {};
            cA = cA[ap[a]];
          }
          var ak = ap[ap.length - 1];
          if (!Array.isArray(cA[ak])) cA[ak] = [];
          var item = {};
          cA[ak].push(item);
          curTable = item;
        } else if (line.startsWith("[") && line.endsWith("]")) {
          var tp = splitKeyPath(line.slice(1, -1));
          var fullKey = tp.join(".");
          if (definedTables.has(fullKey)) {
            throw { line: lineNum, col: 1, message: "Table redefinition: [" + fullKey + "]" };
          }
          definedTables.add(fullKey);
          var cT = root;
          for (var t = 0; t < tp.length; t++) {
            if (!cT[tp[t]]) cT[tp[t]] = {};
            cT = cT[tp[t]];
          }
          curTable = cT;
        } else {
          var eq = line.indexOf("=");
          if (eq === -1) throw { line: lineNum, col: 1, message: "Missing '='" };
          setPath(curTable, splitKeyPath(line.slice(0, eq)), parseValue(line.slice(eq + 1), lineNum), lineNum);
        }
      } catch (err) {
        errors.push({ line: err.line || lineNum, col: err.col || 1, message: err.message || String(err) });
      }
    }
    return { ok: errors.length === 0, data: root, errors: errors };
  }

  // --- Browser UI ---
  var state = { modalEl: null };

  function updateView() {
    if (typeof document === "undefined") return;
    var res = parseTOMLv1(document.getElementById("tlp-editor").value);
    document.getElementById("tlp-json").textContent = JSON.stringify(res.data, null, 2);
    var diag = document.getElementById("tlp-diag");
    diag.textContent = res.ok ? "Valid TOML v1.0" : "Line " + res.errors[0].line + ": " + res.errors[0].message;
  }

  function openModal() {
    if (typeof document === "undefined" || state.modalEl) return;
    var modal = document.createElement("div");
    modal.className = "tlp-modal";
    modal.innerHTML =
      '<div class="tlp-panel">' +
      '  <div class="tlp-header">' +
      '    <h2 class="tlp-title">TOML v1.0 Lexer &amp; Parser Lab</h2>' +
      '    <button class="tlp-close-btn" id="tlp-close-btn" aria-label="Close">x</button>' +
      "  </div>" +
      '  <div class="tlp-body">' +
      '    <textarea class="tlp-editor" id="tlp-editor">title = "ArcadeVerse"\na.b.c = 42\n[server]\nport = 8080\n[[items]]\nname = "one"\n[[items]]\nname = "two"</textarea>' +
      '    <pre class="tlp-json" id="tlp-json"></pre>' +
      "  </div>" +
      '  <div class="tlp-stats"><span id="tlp-diag">Ready</span><span>TOML v1.0 Spec</span></div>' +
      "</div>";

    document.body.appendChild(modal);
    state.modalEl = modal;
    document.getElementById("tlp-editor").addEventListener("input", updateView);
    document.getElementById("tlp-close-btn").addEventListener("click", closeModal);
    updateView();
  }

  function closeModal() {
    if (state.modalEl && state.modalEl.parentNode) {
      state.modalEl.parentNode.removeChild(state.modalEl);
    }
    state.modalEl = null;
  }

  return {
    parseTOMLv1: parseTOMLv1,
    openModal: openModal,
    closeModal: closeModal
  };
});
