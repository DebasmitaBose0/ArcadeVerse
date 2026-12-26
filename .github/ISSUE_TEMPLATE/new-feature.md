---
name: New Standalone Feature / Logic Module
about: Propose or build a modular platform feature under features/<feature-slug>_<your-github-username>/
title: '[Feature/Tools]: <Short descriptive title>'
labels: 'nsoc26, level3'
assignees: ''
---

## Problem
Describe what platform capability, tool, UI/UX widget, VFX lab, or audio/a11y helper is missing and why users/contributors need it.

## Proposed Architecture (`features/<feature-slug>_<your-github-username>/`)
All new standalone features, tools, labs, animations, and utility logic MUST live strictly inside a dedicated folder under `features/` (see `FEATURES.md`):

- `features/<feature-slug>_<your-github-username>/feature.json` (Required: `title`, `category`, `description`, `author`, `github`, `target`, `enabled: true`; add `"autoload": true` if auto-loaded into the hub by `assets/js/features-loader.js`)
- `features/<feature-slug>_<your-github-username>/feature.js` (Pure Vanilla JS UMD module exposing `init()` and clean `destroy()` / `stop()` teardown)
- `features/<feature-slug>_<your-github-username>/feature.css` (Optional theme-aware CSS3 supporting Dark, `[data-theme="light"]`, reduced-motion, and `390x844` mobile)
- `features/<feature-slug>_<your-github-username>/feature.html` (Optional pure HTML5 preview/markup)
- `features/<feature-slug>_<your-github-username>/test.js` (`node:test` + `node:assert/strict` unit & lifecycle teardown tests)

> **Important:** Do NOT create loose files under `assets/js/`, `assets/css/`, `scripts/test-*.js`, or the root directory, and do NOT manually edit `assets/js/games-registry.js` or root HTML pages for standalone features.

## Acceptance Criteria
- [ ] Module lives cleanly inside `features/<feature-slug>_<your-github-username>/` with valid `feature.json`.
- [ ] Zero external CDNs, zero Google Fonts imports, and zero Unicode emojis (SVG/Lucide icons only).
- [ ] Respects `prefers-reduced-motion: reduce`, Light/Dark theme tokens, and exposes `destroy()`/`stop()` teardown.
- [ ] `node scripts/validate-features.js`, `node --test features/<feature-slug>_<your-github-username>/test.js`, and `node scripts/build-registry.js --check` pass with 0 errors.
