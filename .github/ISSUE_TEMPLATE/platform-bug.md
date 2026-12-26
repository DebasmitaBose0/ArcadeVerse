---
name: Platform Core Fix / Existing Feature Upgrade
about: Report a bug or propose an architectural improvement to existing core files or an existing features/ module
title: '[Architecture/Bug]: <Short summary>'
labels: 'nsoc26, level2'
assignees: ''
---

## Problem
Describe the bug or architectural issue, where it occurs, and how to reproduce it.

## Affected Files (Current Codebase Layout)
List the exact files involved in the current repository layout:
- Existing standalone features live in `features/<feature-slug>_<github>/` (`feature.js`, `feature.css`, `feature.json`, `test.js`)
- Core hub scripts/styles live in `assets/js/`, `assets/css/`, and root `.html` pages
- Automated regression checks live in `scripts/tests/` (do NOT create redundant numbered `scripts/tests/test-issue-*.js` scripts or manually edit `assets/js/games-registry.js`)

## Acceptance Criteria
- [ ] Root cause fixed without duplicating files outside `features/` or creating loose files in root/`scripts/`.
- [ ] Works across Desktop (`1280x800`), Mobile (`390x844`), and Light/Dark themes with zero console errors.
- [ ] `npm test`, `node scripts/validate-features.js`, and `node scripts/validate-games.js` pass cleanly.
