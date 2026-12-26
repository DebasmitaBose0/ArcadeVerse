(function (root, factory) {
  const preloader = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = preloader;
  } else if (root.document) {
    root.ArcadeBootPreloader = preloader;
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', () => preloader.init(root), { once: true });
    } else {
      preloader.init(root);
    }
  }
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';

  const PREFERENCE_KEY = 'arcadeverse_boot_skip_intro';
  const DEFAULT_TIMEOUT = 2200;
  let activeMount;

  function readPreference(window) {
    try {
      return window.localStorage.getItem(PREFERENCE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  function writePreference(window, skip) {
    try {
      if (skip) window.localStorage.setItem(PREFERENCE_KEY, 'true');
      else window.localStorage.removeItem(PREFERENCE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  function createTimeline(tasks, { timeout = DEFAULT_TIMEOUT, onProgress = () => {}, onStop = () => {} } = {}) {
    const controller = new AbortController();
    let phase = 'idle';
    let settled = 0;
    let unavailable = 0;
    let timer;
    let reason;

    function getState() {
      return { phase, settled, unavailable, total: tasks.length, reason };
    }

    function stop(cause = 'skipped') {
      if (phase !== 'running') return;
      phase = 'finished';
      reason = cause;
      clearTimeout(timer);
      controller.abort();
      onStop(getState());
    }

    function settle(failed) {
      if (phase !== 'running') return;
      settled += 1;
      if (failed) unavailable += 1;
      onProgress(getState());
      if (settled === tasks.length) stop('complete');
    }

    function start() {
      if (phase !== 'idle') return false;
      phase = 'running';
      onProgress(getState());
      if (!tasks.length) {
        stop('complete');
        return true;
      }
      if (phase !== 'running') return true;
      timer = setTimeout(() => stop('timeout'), timeout);
      for (const task of tasks) {
        Promise.resolve()
          .then(() => phase === 'running' ? task(controller.signal) : undefined)
          .then(() => settle(false), () => settle(true));
      }
      return true;
    }

    return { start, stop, getState };
  }

  function waitForPage(window, signal) {
    if (window.document.readyState === 'complete') return Promise.resolve();
    return new Promise(resolve => {
      window.addEventListener('load', resolve, { once: true, signal });
    });
  }

  function loadCrestImage(window, signal) {
    const image = new window.Image();
    return new Promise((resolve, reject) => {
      image.addEventListener('load', resolve, { once: true, signal });
      image.addEventListener('error', reject, { once: true, signal });
      signal.addEventListener('abort', () => image.removeAttribute('src'), { once: true });
      image.src = new URL('assets/public/brand-logo.webp', window.document.baseURI).href;
    });
  }

  function createView(document) {
    const container = document.createElement('section');
    container.className = 'av-boot';
    container.setAttribute('aria-label', 'ArcadeVerse startup');
    container.innerHTML = [
      '<div class="av-boot-panel">',
      '<svg class="av-boot-crest" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">',
      '<path d="M32 3 57 16v32L32 61 7 48V16Z"/>',
      '<path class="av-boot-scan" d="M12 32h40"/>',
      '<path d="m20 43 12-24 12 24m-19-9h14"/>',
      '</svg>',
      '<p class="av-boot-title">ArcadeVerse</p>',
      '<progress class="av-boot-progress" value="0" aria-label="Startup progress"></progress>',
      '<p class="av-boot-status" aria-live="polite" aria-atomic="true">Loading arcade resources</p>',
      '<div class="av-boot-controls">',
      '<label><input type="checkbox" data-av-boot-preference> Skip future intros</label>',
      '<button type="button" data-av-boot-skip>Skip intro</button>',
      '</div></div>'
    ].join('');
    return container;
  }

  function init(window) {
    if (activeMount) return activeMount;
    const document = window.document;
    if (!document || !document.body || document.hidden || readPreference(window)) return null;
    const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const prefersLessMotion = () => motion?.matches ||
      document.documentElement.classList.contains('a11y-reduced-motion') ||
      document.body.classList.contains('arcade-reduced-motion');
    if (prefersLessMotion()) return null;

    const tasks = [signal => waitForPage(window, signal), signal => loadCrestImage(window, signal)];
    if (document.fonts?.ready) tasks.push(() => document.fonts.ready);
    const view = createView(document);
    const progress = view.querySelector('progress');
    const status = view.querySelector('.av-boot-status');
    const skip = view.querySelector('[data-av-boot-skip]');
    const preference = view.querySelector('[data-av-boot-preference]');
    const listeners = new AbortController();
    const { signal } = listeners;
    const timeline = createTimeline(tasks, {
      onProgress({ settled, total }) {
        progress.max = total;
        progress.value = settled;
        if (settled) status.textContent = 'Checked ' + settled + ' of ' + total + ' startup resources';
      },
      onStop() {
        listeners.abort();
        motionObserver?.disconnect();
        if (view.contains(document.activeElement)) {
          const main = document.querySelector('main[tabindex="-1"]') || document.getElementById('main-content');
          main?.focus({ preventScroll: true });
        }
        view.remove();
        // A completed intro is never replayed on the same document.
      }
    });
    function syncMotion() {
      if (prefersLessMotion()) timeline.stop('reduced-motion');
    }
    const motionObserver = typeof window.MutationObserver === 'function'
      ? new window.MutationObserver(syncMotion) : null;
    motionObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    motionObserver?.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    motion?.addEventListener('change', syncMotion, { signal });
    skip.addEventListener('click', () => timeline.stop('skipped'), { signal });
    preference.addEventListener('change', () => {
      if (!writePreference(window, preference.checked)) {
        preference.checked = false;
        status.textContent = 'This browser could not save your preference.';
      }
    }, { signal });
    view.addEventListener('keydown', event => {
      if (event.key === 'Escape') timeline.stop('skipped');
    }, { signal });
    document.addEventListener('focusin', event => {
      if (!view.contains(event.target)) timeline.stop('continued');
    }, { signal });
    window.addEventListener('pagehide', () => timeline.stop('unloaded'), { once: true, signal });
    window.addEventListener('ARCADEVERSE_TEARDOWN', () => timeline.stop('destroyed'), { once: true, signal });

    document.body.appendChild(view);
    activeMount = {
      stop: () => timeline.stop('skipped'),
      destroy: () => timeline.stop('destroyed'),
      getState: timeline.getState
    };
    timeline.start();
    return activeMount;
  }

  return { PREFERENCE_KEY, createTimeline, readPreference, writePreference, init };
});
