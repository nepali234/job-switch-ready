# Job Switching Skills Ready

**2027 goals:** https://nepali234.github.io/job-switch-ready/2027/ (goals, deadlines, one deliverable per day, and the 9x9 grid). Files in `2027/`.

**Homepage = LeetCode tracker:** click *done* on a NeetCode 150 problem; the page shows problems per day/week, your pace,
and where that pace puts you (table + trajectory graph). Old goals page: `goals.html`.

A doodle-style tracker for my yearly goals, hosted on GitHub Pages.

1. **Top Problem Solver** (`problem-solver.html`): keeps going all year. Tick problems off by hand against the
   NeetCode 150 (`data/neetcode150.json`). Ticks live in the browser; `data/solved.json` holds marks saved in the repo.
2. **AI Proficiency** (`ai-proficiency.html`): number 1 AI user in my company. Course progress, skill map,
   agent PRs per week and AI wins, all from `data/goals.json`.

For agents: see [CLAUDE.md](CLAUDE.md).

## Updating
- NeetCode: tick the box on the Top Problem Solver page after a problem is accepted. Days: tap a day on the homepage.
  With saving connected (corner note → set up once), every tick and tap is saved to `data/solved.json` / `data/days.json`.
- AI: edit `data/goals.json` (`currentWeek`, `weeksDone`, `skills[].level`, `prs`, `wins`).
- New goal: add it to `nextGoals` in `data/goals.json` and a card on `index.html`.

## Install it like an app
Open the site in Chrome or Edge and click the install icon in the address bar (or menu → "Install Skills Ready").
On iPhone: Safari → Share → "Add to Home Screen". It opens in its own window and works offline with the last numbers.
