# Job Switching Skills Ready: notes for any agent working here

## 2027 goals site (`2027/`, rebuilt Dec 28, 2026)
Separate from everything below: **https://nepali234.github.io/job-switch-ready/2027/**. One page, black, soft white, one muted green
(`--green`). Fonts: Inter Tight, and Kode Mono on the note. D3 and Three.js are self-hosted in `lib/`. Colors are at the top of `app.css`.
- **Sideways = goals, down = today's task.** First screen: "A note to self", typed out on every visit and every return: four promises
  (tap to strike), a small quote (one a day), his own quote in green, then the days left until 2028 roll in, inside an oval of
  rings that stands still and only drifts with the mouse. Nothing else may move on this screen while the note types. Stars sit behind every screen. Then one screen per
  goal: T-minus, flight path to the target, horizon, an astronaut falling into contour lines. Down opens the task and the grid.
- **Rejected, so don't bring it back:** many colors, bright or glowing green, saturated blue, bright white giant numbers, Earth photos,
  missiles, a sea or a full-screen map behind the note (too heavy), anything travelling along the path, a moving target, dot grids like Anduril's, scrambled "decoding" text, square buttons,
  a grid without visible lines, or any grid that merges, moves or replaces boxes. Show him a mock before a new look.
- **House of Wisdom** (`#wisdom`, between his goals and "Next goal"): one full passage in quotation marks that he reads himself. **Easy to read beats
  everything here.** Every line is fully bright and nothing in the text moves; only a faint dawn behind it follows his scroll (`floating()` in `app.js`).
  Rejected: a timed light that read it to him ("narration is useless"), and dots behind the words, big or small ("distracting"). The text is in
  `wisdom.js`. He finds passages hard when split up, so always keep the whole text in one place.
  **One passage at a time** (Dec 31, 2026): when he is done, he touches "Next: Epictetus" after the last line and the next one opens (`turnLeaf()`), then round again. Only that line turns the
  page, never the words themselves, so a stray touch cannot lose his place. The browser keeps which passage he is on (`wise-2027`). To add one, append it to `WISDOM`; keep the Marcus Aurelius one first.
  **Keep the book's own words, all of them**: he asked for the man's exact question, not a summary of it. The gray line above only says what came before the passage. **Green marks only the key phrases** (Dec 31, 2026: "not everywhere"), so the green alone reads as the main thread.
- **My day** (Dec 29, 2026) is its own page, right after the note to self (`dayPage()` in `app.js`). It first sat under the House of Wisdom, where he could not find it: he wants a page of its own. His words: he wakes up, presses a button that
  logs the time, writes his thoughts, done; and one button when the phone goes away and he goes to bed. He then added three taps: went to work, came back (both log the time) and gym (only the day).
  **The seven steps, in this order** (he set it Dec 30, 2026): Wake up, Deep work (morning), Gym, Leave for work, Come back, Deep work (evening), Sleep (`STEPS`).
  **On the page the words are him talking** (Dec 30, 2026: "Come back" read like an order, "that was supposed to be for me"): I'm up, Deep work, I trained, I'm off to work, I'm home, Deep work, Good night. Never commands.
  Say "Deep work", not "Study". Each session is `[from, to, "am" or "pm"]`: the step he pressed; older ones without the third part go by the time they started (`partOf()`).
  **One step on the screen at a time** (`stage()`): one picture, one small line, one big title. That is what SpaceX, Apple, Tesla, Neuralink and Palantir share, and he asked for that minimalism.
  **Never assume that one press means he started or ended another step** (his words). A press only ever changes its own step, the page stays on it, and he moves on with the arrows. Deep work runs until he presses Stop. After five minutes away the page may open on a step that fits the time (`stepFor()`), but that only shows it.
  **There is no button** (`act`, `light()`; Dec 30, 2026, "make it much much more stranger or simpler. I don't even need it"): the name of the step is what he touches. Not done, the big words are dim, and now and then light catches on them. A touch strikes them like a match (`spark()`, "at least let it have a little bit of spark"): light runs through the letters from his finger, a few tiny sparks fly, and the time appears underneath in green. A second touch stops deep work. Nothing else moves. Text here is set left like his other pages.
  Rejected before it: the white capsule ("very generic and off"), a targeting box of square corners ("boxy and unintuitive"), a round gunsight ("a bad idea"), a straight line of pieces ("a straight line is never the answer"), a hanging weight that taps a string, contour rings ("just circles"), a full moire of flowing lines ("way too much"), and an echo of the words that drifts ("too jarring").
  Rejected on the way here: seven circles in a row ("too many buttons stacked in a straight line"), a button that offers the next step by itself, and a list of rows with their own circles and pills ("doesn't follow the minimalist pattern").
  **My year** (the second half of the page, `yearPage()` and `wave()`) is the point of it all: the effort he put in all year. **One big number, one short verdict, one glowing wave across the year** (Dec 29, 2026), after SpaceX, Anduril and Palantir: black, one object,
  almost no words. Five words at the bottom choose what the wave is made of (all, deep work, gym = squat plus deadlift, work, sleep). A finger on the wave reads any week; letting go returns to now. It must be understood in one go: he hates pages of charts. Rejected: one bar a
  week in five charts ("too many bars, they don't tell you anything"), and a landscape of 365 dots with a line per month ("these are bad"). Below it, everything he wrote. The Start/Stop taps for deep work feed it. Logging Gym opens two slots, squat and deadlift only, one number each in lb ("That's it"). The House of Wisdom is personal: he adds to it himself, so don't connect My day to it (three ideas for that were rejected). He rejected a 24-hour ring, a schedule, targets and
  extra questions as "way too much". **The app always opens on the note to self**, never here: that is how he starts his day.
  No quote and no countdown here: the note to self has both, so he found them redundant. **The picture on it is a film of the flag going up** (`film.js`, `film/`): the footage from Iwo Jima
  by Marine Sgt. Bill Genaust, February 23, 1945, public domain, from Wikimedia Commons. It sits at the top of the page, small, in the page's own black and soft white, with its edges melting away. **The flag must end up in the middle of the page** (Dec 29, 2026: he disliked it
  off to the side): the view starts on the men and follows the flag to the center as it rises. That move, and the in-between frames that keep the slow rise smooth, are already in the pictures; the original frames are in git at 175824a.
  The first time each day it fades in and plays once (8.5 s for the rise, then the wave at the speed of life), then rests with the whole flag showing; touching the picture plays it again. Then the step, his note and one Undo, which takes back the step on the screen.
  Also rejected for buttons here: flat gray and sage round keys ("no impression"), and shiny domed keys with glow ("everything looks so off").
  Before restyling anything here, look at the other pages first. His phone screen is about 466x678.
  He rejected it full screen ("too enlarged... jarring... scared"), in brown and cream (didn't match the page), and with a button or a tap that makes it go away. It should feel inspiring in the morning.
  Rejected before it, so don't bring them back: a duty log ("mundane"), a contour picture in the middle of the page, a full-screen land to fly through, every minute as a grain of sand, a flag we drew ourselves, a whirling dervish that stays on the
  page ("very complex"), and anything that acts as a timer or a countdown.
  **His thoughts stay on his device** (`g27-journal` in localStorage). Never save them to this repo: the site makes everything in it public.
- **All-black My day after a reload** (Dec 29, 2026): the menu said "My day" but the row of screens was parked on the empty one beside it. `hold()`/`park()` in `app.js` put it back until he touches the page.
  Also no CSS mask on `.diary` (a page that scrolls). Test reloads in WebKit too, not only Chrome.
- **A swipe always ends on a whole screen** (Dec 29, 2026: a swipe back froze a third of the way, "disorientation"). An iPhone can drop a swipe when the page changes under the finger, so the note and My day are rebuilt only after it lands,
  and `land()` in `app.js` finishes a swipe that stopped between two screens. Folding or turning the phone keeps the same screen. A swipe that starts on a button works too.
- **Bug sweep, Dec 29, 2026.** Keep these true: a new day opens on the note even when the page stayed open overnight (`OPENED`); My day turns to the new date by itself while the app sits in his pocket (`freshen()`); a menu tap ends on the page he tapped,
  however slow the phone (`bound`); nothing scrolls the page while he is writing; `sw.js` never saves an error page over a good copy.
- **Leaving the app never changes his place** (Dec 31, 2026: he looked something up in another app and came back "to the different page than I came from"). Three things did it: the phone closed the page and only the goal was remembered,
  never the task page, the grid, the lists, an open box or My year; iOS resizes a page in the background for its app pictures; and the swipe up from the bottom edge can drag the page and never say the finger was lifted.
  In `app.js`: `spot()` writes down his whole place when he leaves, nothing may move the page while `away`, and `comeBack()` puts it back until his first touch. **Anything new that can be open or scrolled must be added to `spot()` and `reopen()`.**
  My day keeps its step unless he was really away five minutes. After 6 hours away, and on a new day, the app opens on the note to self. Run `tests/switching-apps.py` after touching any of this.
- **No habits in the grid** (Dec 29, 2026). He replaced "Daily habits" with **"Why it works"**: eight why-questions, each on a day that already reads that chapter.
  Every box is a concept from the books that he can explain with the book closed. Group names must be concrete ("Under the hood" was too vague).
- **Readings name real sections** (Dec 29, 2026). Never "first half", "second half" or "the rest of": say where to start and stop, using the names or numbers in
  the book's own table of contents (on each book's O'Reilly page).
- **The grid is always the full 9x9: 81 boxes.** Skills appear twice on purpose. **On phones a small 3x3 pad at the top is its only control** (Dec 30, 2026): all 81 boxes on one screen with
  nine names, and the pad moves the camera (`film()`, `goSee()` in `app.js`). A white frame on the pad shows what is on the screen. Press a square to go there, slide a finger to pan, press the lit square again (or "See all") for all 81. **Scrolling has no effect on the grid**: a
  version that went through the groups on scroll was his v1, and he asked for the pad instead. It must be evident without any words that the pad is the control: it is raised, the frame moves with the grid, and until he has used it once the frame closes in a little by itself (`padHint()`).
  Only the camera moves; boxes and lines never do. Above 940 px wide the whole grid fits and is readable, so there is no pad.
  **Folded iPhone Duo (466x678): keep controls out of the strip on the right, x 386 to 450, y 14 to 189.** The camera, clock and battery cover it at any scroll position (Dec 30, 2026: the pad was under it, "very hard to use"), so there the pad sits on the left. Rejected before: opening zoomed in on today's group.
- He uses Brave on a phone with Night Mode on, which repaints pages (Dark Reader). `darkreader-lock` in `index.html` asks it not to. Never use a
  dark text outline (`stroke`) for a halo: it turns white and buries the words. The chart labels use the `#halo` filter instead.
- **The AI task never moves by itself** (he asked for this, Dec 29, 2026). `planDay()` in `app.js` returns the first task he has not marked done, whatever the
  date. A finished one stays up until midnight, or until he taps "Start the next one". The dates in the plan only say how far behind or ahead he is.
- "Today" is always the date in **Seattle** (`iso()` in `boot.js`), never the device's time zone.
- Files: `boot.js` loads the data and starts everything. `store.js` = saving. `app.js` = the note, goal screens, task pages and swiping.
  `terrain.js` = contour lines and stars. `horizon.js`, `fall.js`, `astronaut.js` = horizon and astronaut (NASA model). `quotes.js` = 67 quotes
  (Stoics, war, peace, trying with grace, people who won and lost and what it taught them), each with a line on what was happening. **One a day** (`todaysQuote()` in `app.js`), the same all day and on
  every device, because he wants time to reflect; a new one on every visit was rejected. Every one was checked word for word against its source, so
  check new ones too. No religious quotes: no scripture, God or prayer. He wants depth: he rejected two sets with pretty one-liners. His benchmark is the
  Marcus Aurelius passage in the House of Wisdom ("such a banger"): it talks straight to him and says something hard.
- Home-screen icon: one soft white ring on black, heavier at the lower left (`icons/halo-*.png`). He rejected cowboys, a comet with stars, and detailed
  missiles: one plain shape only. Phones keep an old icon until he removes and re-adds the page.
- `data/goals.json` = AI goal name and deadline. `data/ai-agents.json` = its plan. `data/progress.json` = what he marked: `days`
  `{"ai-agents/<planned date of the task>": "<the day he marked it done>"}`, `boxes` `{"ai-agents/<box id>": "YYYY-MM-DD"}`, `vows` `{"ai": "YYYY-MM-DD"}` (kept promises), `goals`
  `{"<id>": {name, due, from}}` (goals he adds on the page). NeetCode ticks go to `../data/solved.json`, shared with the LeetCode tracker;
  its deadline is `leetcode.goalDate` in `../data/goals.json`. He writes these from the page, so pull first.
- Saving uses the same browser token as the old tracker (`gh-token`). Ticks wait in the browser until the published copy has them.
- **The plan starts Sunday, January 3, 2027** (he set this Jan 1, 2027; the days before were "the first test"). 85 tasks end March 28; the deadline is April 14, so 17 days are spare for missed days.
  Monday-to-Friday tasks are about an hour and the bigger ones sit on Saturdays and Sundays, so move tasks by whole weeks. Before the start date the pages say "starts January 3" and nobody is behind or ahead (`early()`).
  Book 2 stops after section 5.1: he cut nine days of training and fine-tuning on purpose. The boxes those chapters taught now come from books 1 and 3, so never add a box for a chapter he skips.
  `books` 5 and 6 are not books: 5 = three short articles (a day has `link`, a box has `where`), 6 = question days (a day has `ask`, the ids of five to seven old boxes he explains with the book closed). Every box is asked about once.
- **The LeetCode plan also starts January 3**: `planStart`, `planHave` (solved on that day) and `goalDate` in `../data/goals.json → leetcode`. 15 solved, then 2 a day, ends March 11; the deadline March 14 keeps his 3 spare days.
- **The deadlines are a coin flip on purpose, and the goal screens imply it without saying it** (Jan 1, 2027; his words: "it must be implied by design"). The small arrows are the pace that leaves a 50% chance, not the perfect plan.
  **The light on the horizon is the chance itself** (`chance()` in `app.js`, `light` in `horizon.js`): at 50% it looks the way it always did, brighter above, almost dark below. Momentum is his own green line and where its arrow points.
  The target turns green when he is on or above the 50% pace. **Never put it into words or numbers anywhere in the app**: no odds, no percentages, no "N days late", no "behind the plan" (those captions were taken out that day).
  `RATE` assumes 6 days in 7 (LeetCode: 2 a day and one extra problem on weekend days when behind). Check it with `tests/even-chance.py` if his real pace turns out different, or the line is no longer 50%.
  Mocks that lost: brackets that open wider when he is behind (ran into the date), the horizon as the line itself (his arrow went through the text and under the button), and dropping the dotted line to where he lands (harder to read at a glance).
- **Move the AI deadline**: change `deadline` in `goals.json` and the plan file, then re-spread `days`.
- After changing any JS or CSS, bump `?v=N` in `index.html` and `V` in `boot.js`.

---

**Dec 14, 2026: the homepage is now a LeetCode-only tracker** (Sayuj: "I just wanna do leetcode" and see where his pace takes him).
`index.html` = NeetCode 150 list with a "done" button per problem (saves today's date to `data/solved.json`), problems per day
and per week, pace (last 7 days ÷ 7), "where will I be" table at the checkpoints in `data/goals.json → leetcode`, and a
trajectory graph (solved so far, at-your-pace line, needed-to-hit-goal line). Goal = `leetcode.goal` by `leetcode.goalDate`.
The old goals homepage moved to `goals.html` (still works, linked from the footer). Everything below describes the old setup.

Sayuj's yearly-goals tracker. A hand-drawn ("doodle") static site on GitHub Pages:
**https://nepali234.github.io/job-switch-ready/** (installable as an app; works offline).
Started Dec 7, 2026. Sayuj wants to see *what's at stake right now* and a calendar of boxes he can fill in.

## The goals (as he named them)
1. **Top Problem Solver**: keeps going all year. NeetCode 150 first, then keep solving.
2. **AI Proficiency**: "number 1 AI user in my company". His 8-week AI course (repo `nepali234/ai-engineer-8wk`),
   agent PRs merged per week (goal 100/week), and AI wins.
More goals may come: `nextGoals` in `data/goals.json` + a card on `index.html`.

## The schedule (shown on the homepage)
- Weekdays alternate between NeetCode and AI. **Week A** starts Mon Dec 7, 2026: Mon NeetCode, Tue AI, Wed NeetCode,
  Thu AI, Fri NeetCode. **Week B** swaps the weekdays. **Saturday = NeetCode (~4 hrs), Sunday = AI project (~4-5 hrs).**
- **Dec 19, 2026: the LeetCode plan is 2 problems every single day** (AI days and Sundays too), in roadmap order. Weekly target: 14.
  **Restarted from Jan 3, 2027** (he asked Jan 1, 2027): from 15 solved that means interview-ready (92) on Feb 10 and all 150 by Mar 11, 2027.
  **The goal date is Mar 14, 2027**, which keeps his 3 spare days.
- AI days follow the course: **one course week = two calendar weeks** (5 lessons on the AI weekdays + 2 project Sundays),
  Dec 8, 2026 → Mar 28, 2027. The exact dates are `ai.course.weeks[].lessons` / `.sundays` in `data/goals.json` and must
  match `PLAN.md` in `nepali234/ai-engineer-8wk`. If the plan moves, update both. `aiPlanFor()` shows the lesson for a day.
- All of this is data in `data/goals.json → rotation`; the logic is `dayPlan()` in `assets/common.js`.

## Files
| File | What it is |
|---|---|
| `index.html` | LeetCode tracker (see top) |
| `goals.html` | Old homepage: today's job + this week's numbers, the week strip, the full-year calendar (Jan 1 has its own ★ card), milestones, goal cards |
| `problem-solver.html` | Tick boxes for all 150 NeetCode problems, weekly chart, year heatmap |
| `ai-proficiency.html` | AI course weeks, skill map, agent-PR chart, AI wins |
| `assets/common.js` | All shared logic: schedule, saving, progress math, rough.js drawing |
| `assets/doodle.css` | The notebook look (Caveat + Patrick Hand fonts, wobbly borders) |
| `data/goals.json` | Goals, rotation, calendar range, **milestones**, AI course/skills/PRs/wins |
| `data/solved.json` | NeetCode problems solved: `"solved": { "<neetcode-slug>": "YYYY-MM-DD" }`, plus `extra` for problems beyond the 150 |
| `data/days.json` | Scheduled days marked done: `"days": { "YYYY-MM-DD": true/false }` (`false` = explicitly not done) |
| `data/neetcode150.json` | The official NeetCode 150 list in roadmap order, with NeetCode's own slugs (pulled from neetcode.io, Dec 2026) |
| `sw.js`, `manifest.webmanifest`, `assets/icons/` | Installable-app bits |

## How state is saved (important)
- **The repo is the source of truth**: `data/solved.json` and `data/days.json`.
- A tick or day tap on the page is written to the browser (`localStorage`) instantly, then saved to the repo through
  the GitHub API **if saving is connected** (a fine-grained token Sayuj pasted into the page; it lives only in his browser,
  scoped to this repo, Contents read/write). A note in the bottom-right corner shows "✓ saved to GitHub" or what's pending.
- Each save is a commit like `Tracker: 1 NeetCode tick (2026-12-08)`. **Pull before you edit anything**, or you'll
  conflict with his clicks.
- Local entries that the published copy already has are dropped on load, so the browser copy never drifts.
- **Do not** bring back NeetCode's GitHub Sync (`neetcode-submissions`). He rejected it: it pushed failed attempts too
  and cluttered his GitHub. NeetCode progress is ticked by hand.

## Common jobs
- **"Update my NeetCode progress"**: look at his NeetCode page in Chrome (computer use, read-only view: the roadmap
  side panel shows a green check per solved problem). Add each newly solved problem to `data/solved.json` with the date
  he solved it (today if unsure; ask if it matters). Use the slug from `data/neetcode150.json` (NeetCode's slugs,
  e.g. `duplicate-integer`, not LeetCode's `contains-duplicate`).
- **After an AI course lesson** (the `ai-engineer-8wk` repo's CLAUDE.md sends you here): in `data/goals.json → ai.course`
  set `currentWeek`, `weeksDone`, and `skills[].level` to match that repo's `STATE.md`; mark the day done in
  `data/days.json` (`"YYYY-MM-DD": true`).
- **Log agent PRs**: append `{ "week": "<Monday YYYY-MM-DD>", "count": N }` to `ai.prs`.
- **Log an AI win**: add `{ "date", "title", "note" }` to the top of `ai.wins`.
- **Add or move a milestone**: edit `milestones` in `data/goals.json` (`date`, `label`, `icon`, `special: true` for a
  big one like Jan 1). They show on the calendar and in the countdown list automatically.
- **Change the schedule**: edit `rotation`; never hard-code days in the HTML.

## Rules for changes
- Keep the doodle style and keep it simple. Sayuj likes simple explanations and dislikes clutter.
- After changing `assets/*.js|css`, bump the `?v=N` on the `<script>`/`<link>` tags in all three pages **and** the
  `CACHE` name in `sw.js`, or installed copies keep old files.
- Day math: use `addDays` / `daysBetween` / `mondayOf` (calendar-safe); never add `24*60*60*1000` (breaks on DST).
- Validate JSON before committing (`python3 -m json.tool data/<file>.json`).
- Test in a headless browser before pushing (serve the folder, set timezone `America/Los_Angeles`, check the homepage,
  a tick, and a day tap). The rough.js CDN may be blocked in a sandbox; serve a local copy in the test.
- Pages deploys from `main` / root about a minute after a push. Check the live site after deploying.
- Commit as Sayuj (`nepali234@users.noreply.github.com`) with a clear message.
