# Job Switching Skills Ready

A doodle-style tracker for my yearly goals, hosted on GitHub Pages.

1. **Top Problem Solver** (`problem-solver.html`): keeps going all year. Reads my solves live from
   [nepali234/neetcode-submissions](https://github.com/nepali234/neetcode-submissions) (NeetCode GitHub Sync)
   and checks them against the NeetCode 150 (`data/neetcode150.json`).
2. **AI Proficiency** (`ai-proficiency.html`): number 1 AI user in my company. Course progress, skill map,
   agent PRs per week and AI wins, all from `data/goals.json`.

## Updating
- NeetCode: nothing to do. Solve on neetcode.io and the sync pushes it; the page picks it up (cached up to 10 min).
- AI: edit `data/goals.json` (`currentWeek`, `weeksDone`, `skills[].level`, `prs`, `wins`).
- New goal: add it to `nextGoals` in `data/goals.json` and a card on `index.html`.

## Install it like an app
Open the site in Chrome or Edge and click the install icon in the address bar (or menu → "Install Skills Ready").
On iPhone: Safari → Share → "Add to Home Screen". It opens in its own window and works offline with the last numbers.
