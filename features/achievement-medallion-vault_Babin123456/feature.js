(function (global) {
  'use strict';
  var FEATURE_ID = 'achievement-medallion-vault';
  var STORAGE_KEY = 'arcadeverse_feat_achievement-medallion-vault_v1';
  function createState(initial) {
    var s = Object.assign({ open: true, count: 0, updatedAt: 0 }, initial || {});
    return {
      get: function () { return Object.assign({}, s); },
      toggle: function () { s.open = !s.open; s.updatedAt = Date.now(); return s.open; },
      increment: function () { s.count += 1; s.updatedAt = Date.now(); return s.count; },
      reset: function () { s.open = true; s.count = 0; s.updatedAt = Date.now(); return Object.assign({}, s); }
    };
  }
  function loadState() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) { return null; }
  }
  function saveState(st) {
    try {
      if (global.localStorage) global.localStorage.setItem(STORAGE_KEY, JSON.stringify(st.get()));
    } catch (_err) {}
  }
  function init() {
    if (typeof document === 'undefined') return null;
    var root = document.querySelector('[data-feature="' + FEATURE_ID + '"]');
    if (!root) return null;
    var store = createState(loadState());
    var btnToggle = root.querySelector('#' + FEATURE_ID + '-toggle');
    var btnReset = root.querySelector('#' + FEATURE_ID + '-reset');
    var body = root.querySelector('#' + FEATURE_ID + '-body');
    function render() {
      var snap = store.get();
      if (body) body.hidden = !snap.open;
    }
    function onToggle() { store.toggle(); saveState(store); render(); }
    function onReset() { store.reset(); saveState(store); render(); }
    function destroy() {
      if (btnToggle) btnToggle.removeEventListener('click', onToggle);
      if (btnReset) btnReset.removeEventListener('click', onReset);
      if (global.removeEventListener) global.removeEventListener('ARCADEVERSE_TEARDOWN', destroy);
    }
    if (btnToggle) btnToggle.addEventListener('click', onToggle);
    if (btnReset) btnReset.addEventListener('click', onReset);
    if (global.addEventListener) global.addEventListener('ARCADEVERSE_TEARDOWN', destroy);
    render();
    return { destroy: destroy, state: store };
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { FEATURE_ID: FEATURE_ID, createState: createState, init: init };
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
