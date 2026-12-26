---
name: New Playable Mini-Game
about: Propose or build an isolated vanilla HTML5 mini-game under games/<game-name_your-github-username>/
title: '[New Game]: <Game Title>'
labels: 'nsoc26, level3'
assignees: ''
---

## Problem
Describe the core game mechanic, controls, and visual goal.

## Scope (`games/<game-name_your-github-username>/`)
Build an original pure Vanilla HTML, CSS, and JavaScript game in its own isolated folder under `games/` (strictly 4 files only — NO `README.md`, extra binaries, or subfolders):

- `games/<game-name_your-github-username>/index.html` (SVG/Lucide icons only — zero Unicode emojis)
- `games/<game-name_your-github-username>/style.css`
- `games/<game-name_your-github-username>/game.js` (with `ARCADEVERSE_TEARDOWN` / pause / restart / How to Play overlay)
- `games/<game-name_your-github-username>/game.json`

> **Important:** Do NOT manually edit `assets/js/games-registry.js`, `index.html`, or `leaderboard.html` to register your game. Run `node scripts/validate-games.js --audit-hub --strict-assets` and `node scripts/build-registry.js --check` before opening a PR.

## Acceptance Criteria
- [ ] Folder contains strictly `index.html`, `style.css`, `game.js`, and `game.json`.
- [ ] Includes visible in-game How to Play instructions, keyboard/pointer controls, pause, and restart actions.
- [ ] `node scripts/validate-games.js` and `npm test` pass with 0 errors.
