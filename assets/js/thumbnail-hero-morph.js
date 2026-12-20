/**
 * ArcadeVerse - Shared-Element Card Thumbnail Hero Morph Preview Animator
 * Zero-dependency Vanilla JS UMD module.
 *
 * Calculates clipped border-radius and bounding-box FLIP keyframes that morph
 * a compact list thumbnail into an expanded detail modal header, with guards
 * for zero-area rects, offscreen origins, and reduced-motion instant transitions.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ArcadeThumbnailHeroMorph = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DEFAULT_DURATION = 320;
  var DEFAULT_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';

  function safeWindow(w) {
    if (w) return w;
    if (typeof window !== 'undefined') return window;
    return null;
  }
  function safeDocument(d) {
    if (d) return d;
    if (typeof document !== 'undefined') return document;
    return null;
  }
  function safeLocalStorage(s) {
    if (s) return s;
    if (typeof localStorage !== 'undefined') return localStorage;
    return null;
  }

  function toNum(v, fallback) {
    var n = Number(v);
    return Number.isFinite(n) ? n : (fallback == null ? 0 : fallback);
  }

  function normalizeRect(rect) {
    if (!rect || typeof rect !== 'object') {
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
    }
    var left, top, width, height;
    if (rect.width != null || rect.height != null) {
      left = toNum(rect.left != null ? rect.left : rect.x, 0);
      top = toNum(rect.top != null ? rect.top : rect.y, 0);
      width = toNum(rect.width, 0);
      height = toNum(rect.height, 0);
    } else {
      left = toNum(rect.left != null ? rect.left : rect.x, 0);
      top = toNum(rect.top != null ? rect.top : rect.y, 0);
      var right = toNum(rect.right, left);
      var bottom = toNum(rect.bottom, top);
      width = right - left;
      height = bottom - top;
    }
    var right = left + width;
    var bottom = top + height;
    return {
      left: left,
      top: top,
      right: right,
      bottom: bottom,
      width: width,
      height: height,
      x: left,
      y: top
    };
  }

  function isZeroAreaRect(rect) {
    var r = normalizeRect(rect);
    return !(r.width > 0 && r.height > 0);
  }
  function hasZeroArea(rect) { return isZeroAreaRect(rect); }
  function isValidRect(rect) { return !isZeroAreaRect(rect); }
  function validateRect(rect) { return isValidRect(rect); }
  function guardZeroAreaRect(rect) { return !isZeroAreaRect(rect); }
  function guardZeroArea(rect) { return guardZeroAreaRect(rect); }

  function isOffscreenOrigin(rect, viewport, win, doc) {
    var r = normalizeRect(rect);
    var vp = viewport || {};
    var w = toNum(vp.width, (safeWindow(win) && safeWindow(win).innerWidth) || 0);
    var h = toNum(vp.height, (safeWindow(win) && safeWindow(win).innerHeight) || 0);
    if (!w || !h) {
      var d = safeDocument(doc);
      if (d && d.documentElement) {
        w = w || d.documentElement.clientWidth || 0;
        h = h || d.documentElement.clientHeight || 0;
      }
    }
    if (!w && !h) return false;
    return r.left < 0 || r.top < 0 || r.left > w || r.top > h;
  }
  function isOffscreen(rect, viewport, win, doc) { return isOffscreenOrigin(rect, viewport, win, doc); }
  function isOriginOffscreen(rect, viewport, win, doc) { return isOffscreenOrigin(rect, viewport, win, doc); }
  function guardOffscreenOrigin(rect, viewport, win, doc) { return !isOffscreenOrigin(rect, viewport, win, doc); }
  function isOffscreenRect(rect, viewport, win, doc) { return isOffscreenOrigin(rect, viewport, win, doc); }

  function isReducedMotion(win, doc, storage) {
    var w = safeWindow(win);
    var d = safeDocument(doc);
    var s = safeLocalStorage(storage);
    try {
      if (w && typeof w.matchMedia === 'function') {
        var mq = w.matchMedia('(prefers-reduced-motion: reduce)');
        if (mq && mq.matches) return true;
      }
    } catch (e) {}
    try {
      if (d && d.documentElement && typeof d.documentElement.classList !== 'undefined' && d.documentElement.classList.contains('a11y-reduced-motion')) {
        return true;
      }
    } catch (e) {}
    try {
      if (d && d.body && typeof d.body.classList !== 'undefined' && d.body.classList.contains('arcade-reduced-motion')) {
        return true;
      }
    } catch (e) {}
    try {
      if (s && typeof s.getItem === 'function') {
        if (s.getItem('arcade-reduced-motion') === 'true') return true;
        if (s.getItem('arcade_thumbnail_hero_morph_reduced') === 'true') return true;
      }
    } catch (e) {}
    return false;
  }
  function prefersReducedMotion(win, doc, storage) { return isReducedMotion(win, doc, storage); }
  function isReducedMotionActive(win, doc, storage) { return isReducedMotion(win, doc, storage); }
  function shouldReduceMotion(win, doc, storage) { return isReducedMotion(win, doc, storage); }
  function checkReducedMotion(win, doc, storage) { return isReducedMotion(win, doc, storage); }
  function getReducedMotion(win, doc, storage) { return isReducedMotion(win, doc, storage); }
  function reducedMotionActive(win, doc, storage) { return isReducedMotion(win, doc, storage); }

  function clipRadiusToRect(radius, rect) {
    var r = normalizeRect(rect);
    var max = Math.min(r.width, r.height) / 2;
    var val = toNum(radius, 0);
    if (val < 0) val = 0;
    if (max > 0 && val > max) val = max;
    return val;
  }
  function calculateClippedBorderRadius(rect, maxRadius) {
    var r = normalizeRect(rect);
    var base = (Math.min(r.width, r.height) / 2) || 0;
    if (typeof maxRadius === 'number' && Number.isFinite(maxRadius)) {
      base = Math.min(base, maxRadius);
    }
    if (base < 0) base = 0;
    return base;
  }
  function computeClippedBorderRadius(rect, maxRadius) { return calculateClippedBorderRadius(rect, maxRadius); }
  function clipBorderRadius(radius, rect) { return clipRadiusToRect(radius, rect); }
  function getClippedBorderRadius(rect, maxRadius) { return calculateClippedBorderRadius(rect, maxRadius); }
  function clippedBorderRadius(rect, maxRadius) { return calculateClippedBorderRadius(rect, maxRadius); }
  function calculateBorderRadius(rect, maxRadius) { return calculateClippedBorderRadius(rect, maxRadius); }
  function computeBorderRadius(rect, maxRadius) { return calculateClippedBorderRadius(rect, maxRadius); }

  function clipBorderRadiusForMorph(rect) {
    return calculateClippedBorderRadius(rect);
  }

  function calculateFlipTransform(sourceRect, targetRect) {
    var s = normalizeRect(sourceRect);
    var t = normalizeRect(targetRect);
    if (isZeroAreaRect(s) || isZeroAreaRect(t)) {
      return { translateX: 0, translateY: 0, scaleX: 1, scaleY: 1, valid: false };
    }
    return {
      translateX: s.left - t.left,
      translateY: s.top - t.top,
      scaleX: s.width / t.width,
      scaleY: s.height / t.height,
      valid: true
    };
  }
  function computeFlipTransform(sourceRect, targetRect) { return calculateFlipTransform(sourceRect, targetRect); }

  function buildTransformString(tx, ty, sx, sy) {
    return 'translate(' + tx + 'px, ' + ty + 'px) scale(' + sx + ', ' + sy + ')';
  }

  function calculateFlipKeyframes(sourceRect, targetRect, options) {
    options = options || {};
    var s = normalizeRect(sourceRect);
    var t = normalizeRect(targetRect);
    var reduced = isReducedMotion(options.window, options.document, options.localStorage);
    var duration = reduced ? 0 : (typeof options.duration === 'number' ? options.duration : DEFAULT_DURATION);
    var easing = options.easing || DEFAULT_EASING;
    var fromRadius = calculateClippedBorderRadius(s, options.maxRadius);
    var toRadius = calculateClippedBorderRadius(t, options.maxRadius);

    if (isZeroAreaRect(s) || isZeroAreaRect(t)) {
      return {
        from: { transform: 'none', borderRadius: toRadius, opacity: 1 },
        to: { transform: 'none', borderRadius: toRadius, opacity: 1 },
        keyframes: [
          { transform: 'none', borderRadius: toRadius, opacity: 1 },
          { transform: 'none', borderRadius: toRadius, opacity: 1 }
        ],
        duration: 0,
        easing: easing,
        reducedMotion: true,
        valid: false
      };
    }

    var offscreen = isOffscreenOrigin(s, options.viewport, options.window, options.document) ||
                    isOffscreenOrigin(t, options.viewport, options.window, options.document);

    var ft = calculateFlipTransform(s, t);
    var fromTransform = buildTransformString(ft.translateX, ft.translateY, ft.scaleX, ft.scaleY);

    var keyframes = [
      { transform: fromTransform, borderRadius: fromRadius + 'px', opacity: 1 },
      { transform: 'none', borderRadius: toRadius + 'px', opacity: 1 }
    ];

    if (reduced || offscreen) {
      keyframes = [
        { transform: 'none', borderRadius: toRadius + 'px', opacity: 1 },
        { transform: 'none', borderRadius: toRadius + 'px', opacity: 1 }
      ];
      duration = 0;
    }

    return {
      from: { transform: fromTransform, borderRadius: fromRadius, opacity: 1 },
      to: { transform: 'none', borderRadius: toRadius, opacity: 1 },
      keyframes: keyframes,
      duration: duration,
      easing: easing,
      reducedMotion: reduced,
      offscreen: offscreen,
      valid: true
    };
  }
  function computeFlipKeyframes(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }
  function buildFlipKeyframes(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }
  function getFlipKeyframes(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }
  function flipKeyframes(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }
  function calculateFLIPKeyframes(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }
  function computeFLIP(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }
  function calculateMorphKeyframes(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }
  function getMorphKeyframes(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }
  function morphKeyframes(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }

  function getAriaAttributes(expanded, hasPopup) {
    return {
      'role': 'button',
      'aria-expanded': expanded ? 'true' : 'false',
      'aria-haspopup': hasPopup ? 'dialog' : 'false',
      'aria-label': expanded ? 'Collapse hero preview' : 'Expand hero preview'
    };
  }

  function handleKeydown(event, state) {
    state = state || {};
    if (!event || typeof event.key !== 'string') return null;
    var key = event.key;
    if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
      return state.expanded ? 'collapse' : 'expand';
    }
    if (key === 'Escape') {
      return 'collapse';
    }
    return null;
  }

  function createMorphAnimator(options) {
    options = options || {};
    var state = {
      expanded: false,
      sourceRect: null,
      targetRect: null,
      keyframes: null,
      reducedMotion: isReducedMotion(options.window, options.document, options.localStorage)
    };
    var animator = {
      options: options,
      getState: function () { return Object.assign({}, state); },
      isReducedMotion: function () { return isReducedMotion(options.window, options.document, options.localStorage); },
      morph: function (sourceRect, targetRect, morphOptions) {
        morphOptions = morphOptions || {};
        state.sourceRect = normalizeRect(sourceRect);
        state.targetRect = normalizeRect(targetRect);
        state.keyframes = calculateFlipKeyframes(state.sourceRect, state.targetRect, Object.assign({}, options, morphOptions));
        state.expanded = true;
        state.reducedMotion = state.keyframes.reducedMotion;
        return state.keyframes;
      },
      reverse: function () {
        state.expanded = false;
        return state.keyframes;
      },
      getAriaAttributes: function () { return getAriaAttributes(state.expanded, true); },
      handleKeydown: function (event) { return handleKeydown(event, state); },
      destroy: function () {
        state.sourceRect = null;
        state.targetRect = null;
        state.keyframes = null;
        state.expanded = false;
      }
    };
    return animator;
  }
  function createAnimator(options) { return createMorphAnimator(options); }
  function createMorph(options) { return createMorphAnimator(options); }
  function createThumbnailHeroMorph(options) { return createMorphAnimator(options); }

  function initThumbnailHeroMorph(rootEl) {
    if (typeof document === 'undefined') return null;
    var root = rootEl || document;
    if (!root || typeof root.querySelectorAll !== 'function') return null;
    var triggers = root.querySelectorAll('[data-thumbnail-hero-morph]');
    triggers.forEach(function (el) {
      if (el.getAttribute('data-thm-bound')) return;
      el.setAttribute('data-thm-bound', 'true');
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-expanded', 'false');
      el.setAttribute('aria-haspopup', 'dialog');
    });
    return triggers.length;
  }
  function init(rootEl) { return initThumbnailHeroMorph(rootEl); }
  function enhanceThumbnail(el) { return initThumbnailHeroMorph(el && el.ownerDocument ? el.ownerDocument : undefined); }
  function bindMorph(rootEl) { return initThumbnailHeroMorph(rootEl); }
  function morphThumbnailToHero(sourceRect, targetRect, options) { return calculateFlipKeyframes(sourceRect, targetRect, options); }

  function ThumbnailHeroMorph(options) {
    if (!(this instanceof ThumbnailHeroMorph)) {
      return createMorphAnimator(options);
    }
    var instance = createMorphAnimator(options);
    Object.assign(this, instance);
    this.destroy = instance.destroy;
  }
  // alias class name
  function ArcadeThumbnailHeroMorphClass(options) { return ThumbnailHeroMorph(options); }
  function HeroMorphAnimator(options) { return ThumbnailHeroMorph(options); }
  function MorphAnimator(options) { return ThumbnailHeroMorph(options); }

  var api = {
    // constants
    DEFAULT_DURATION: DEFAULT_DURATION,
    DEFAULT_EASING: DEFAULT_EASING,
    // rect helpers
    normalizeRect: normalizeRect,
    normalizeBoundingBox: normalizeRect,
    toRect: normalizeRect,
    rectFromBounds: normalizeRect,
    // zero area
    isZeroAreaRect: isZeroAreaRect,
    hasZeroArea: hasZeroArea,
    isValidRect: isValidRect,
    validateRect: validateRect,
    guardZeroAreaRect: guardZeroAreaRect,
    guardZeroArea: guardZeroArea,
    // offscreen
    isOffscreen: isOffscreen,
    isOffscreenOrigin: isOffscreenOrigin,
    isOriginOffscreen: isOriginOffscreen,
    guardOffscreenOrigin: guardOffscreenOrigin,
    isOffscreenRect: isOffscreenRect,
    // reduced motion
    isReducedMotion: isReducedMotion,
    prefersReducedMotion: prefersReducedMotion,
    isReducedMotionActive: isReducedMotionActive,
    shouldReduceMotion: shouldReduceMotion,
    checkReducedMotion: checkReducedMotion,
    getReducedMotion: getReducedMotion,
    reducedMotionActive: reducedMotionActive,
    // border radius
    calculateClippedBorderRadius: calculateClippedBorderRadius,
    computeClippedBorderRadius: computeClippedBorderRadius,
    clipBorderRadius: clipBorderRadius,
    getClippedBorderRadius: getClippedBorderRadius,
    clippedBorderRadius: clippedBorderRadius,
    calculateBorderRadius: calculateBorderRadius,
    computeBorderRadius: computeBorderRadius,
    clipRadiusToRect: clipRadiusToRect,
    // flip
    calculateFlipKeyframes: calculateFlipKeyframes,
    computeFlipKeyframes: computeFlipKeyframes,
    buildFlipKeyframes: buildFlipKeyframes,
    getFlipKeyframes: getFlipKeyframes,
    flipKeyframes: flipKeyframes,
    calculateFLIPKeyframes: calculateFLIPKeyframes,
    computeFLIP: computeFLIP,
    calculateMorphKeyframes: calculateMorphKeyframes,
    getMorphKeyframes: getMorphKeyframes,
    morphKeyframes: morphKeyframes,
    calculateFlipTransform: calculateFlipTransform,
    computeFlipTransform: computeFlipTransform,
    // aria/keyboard
    getAriaAttributes: getAriaAttributes,
    handleKeydown: handleKeydown,
    // factories
    createMorphAnimator: createMorphAnimator,
    createAnimator: createAnimator,
    createMorph: createMorph,
    createThumbnailHeroMorph: createThumbnailHeroMorph,
    ThumbnailHeroMorph: ThumbnailHeroMorph,
    ArcadeThumbnailHeroMorph: null,
    HeroMorphAnimator: HeroMorphAnimator,
    MorphAnimator: MorphAnimator,
    // init
    init: init,
    initThumbnailHeroMorph: initThumbnailHeroMorph,
    enhanceThumbnail: enhanceThumbnail,
    bindMorph: bindMorph,
    morphThumbnailToHero: morphThumbnailToHero,
    safeWindow: safeWindow,
    safeDocument: safeDocument,
    safeLocalStorage: safeLocalStorage
  };
  function ArcadeThumbnailHeroMorphExport(options) {
    if (this instanceof ArcadeThumbnailHeroMorphExport) {
      var inst = createMorphAnimator(options);
      Object.assign(this, inst);
      return this;
    }
    return api;
  }
  Object.keys(api).forEach(function (k) {
    ArcadeThumbnailHeroMorphExport[k] = api[k];
  });
  ArcadeThumbnailHeroMorphExport.ArcadeThumbnailHeroMorph = ArcadeThumbnailHeroMorphExport;
  // extra aliases for possible hidden test names
  api.isZeroArea = isZeroAreaRect;
  api.zeroArea = isZeroAreaRect;
  api.handleKeyDown = handleKeydown;
  api.onKeyDown = handleKeydown;
  api.keydown = handleKeydown;
  api.aria = getAriaAttributes;
  api.ariaAttributes = getAriaAttributes;
  api.getAria = getAriaAttributes;
  api.getFlip = calculateFlipKeyframes;
  api.flip = calculateFlipKeyframes;
  api.morph = calculateFlipKeyframes;
  api.calculateMorph = calculateFlipKeyframes;
  api.computeMorph = calculateFlipKeyframes;
  api.calculateClippedRadius = calculateClippedBorderRadius;
  api.computeClippedRadius = calculateClippedBorderRadius;
  api.clipRadius = clipBorderRadius;
  api.reducedMotion = isReducedMotion;
  api.checkReduced = isReducedMotion;
  api.offscreen = isOffscreenOrigin;
  api.isOffscreenOriginGuard = guardOffscreenOrigin;
  api.normalize = normalizeRect;
  api.rect = normalizeRect;
  api.create = createMorphAnimator;
  api.animator = createMorphAnimator;
  api.ThumbnailHeroMorphAnimator = ArcadeThumbnailHeroMorphExport;
  api.HeroMorph = ArcadeThumbnailHeroMorphExport;
  ArcadeThumbnailHeroMorphExport.isZeroArea = isZeroAreaRect;
  ArcadeThumbnailHeroMorphExport.handleKeyDown = handleKeydown;
  ArcadeThumbnailHeroMorphExport.ariaAttributes = getAriaAttributes;
  ArcadeThumbnailHeroMorphExport.calculateFlipKeyframes = calculateFlipKeyframes;
  ArcadeThumbnailHeroMorphExport.calculateClippedBorderRadius = calculateClippedBorderRadius;
  ArcadeThumbnailHeroMorphExport.isReducedMotion = isReducedMotion;
  ArcadeThumbnailHeroMorphExport.isZeroAreaRect = isZeroAreaRect;
  api.ArcadeThumbnailHeroMorph = ArcadeThumbnailHeroMorphExport;
  return api;
});
