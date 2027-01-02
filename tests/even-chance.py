"""Is the row of small arrows on the goal screens really a 50% chance? And is the light on the horizon honest?
Plays the rest of each plan thousands of times and compares it with chance() in 2027/app.js. Run: python3 tests/even-chance.py [days a week, default 6]"""
import datetime as D, json, math, pathlib, random, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
read = lambda p: json.loads((ROOT / p).read_text())
WEEK = float(sys.argv[1]) if len(sys.argv) > 1 else 6
lc, ai = read("data/goals.json")["leetcode"], read("2027/data/ai-agents.json")
due = next(g["deadline"] for g in read("2027/data/goals.json")["goals"] if g["id"] == "ai-agents")
day = D.date.fromisoformat
solved = read("data/solved.json")["solved"]
probs = [p for c in read("data/neetcode150.json")["categories"] for p in c["problems"]]
order = sorted(probs, key=lambda p: solved.get(p["slug"], "9999"))  # solved first, then the order he will meet them
COST = {"Easy": .6, "Medium": 1, "Hard": 1.7}  # a guess: a hard problem takes more of the day
mean = sum(COST[p["diff"]] for p in order[lc["planHave"]:]) / (150 - lc["planHave"])

def shows_up(r, n):  # a run of days: good and bad streaks, and nobody knows his exact pace
    q = min(.99, max(.05, r.gauss(WEEK / 7, .06))); on = r.random() < q
    for _ in range(n):
        yield on
        on = r.random() < (q + .3 * (1 - q) if on else .7 * q)

def nc(today, have, r):
    left = (day(lc["goalDate"]) - today).days + 1; bank = 0
    for k, on in enumerate(shows_up(r, left)):
        d = today + D.timedelta(k)
        if on: bank += 2 + (d.weekday() >= 5 and have < lc["planHave"] + 2 * (d - day(lc["planStart"])).days)
        while have < 150 and bank >= COST[order[have]["diff"]] / mean - 1e-9: bank -= COST[order[have]["diff"]] / mean; have += 1
    return have >= 150

def agents(today, have, r): return have + sum(shows_up(r, (day(due) - today).days + 1)) >= len(ai["days"])

def chance(have, total, left, rate): return 1 / (1 + math.exp(-1.7 * (have - total + rate * left) / (rate * math.sqrt(.22 * left + (.06 * left) ** 2))))

for name, play, total, rate, start, end, floor in (("LeetCode", nc, 150, 2, day(lc["planStart"]), day(lc["goalDate"]), lc["planHave"]), ("AI agents", agents, len(ai["days"]), 6 / 7, day(ai["days"][0]["date"]), day(due), 0)):
    print(f"{name}, {WEEK:g} days a week\n  morning of   on the line   really    the light says")
    for k in range(0, (end - start).days - 6, 14):
        t = start + D.timedelta(k); left = (end - t).days + 1; have = max(floor, round(total - rate * left)); r = random.Random(k)
        print(f"  {t:%b %d}       {have:4d}         {sum(play(t, have, r) for _ in range(3000)) / 3000:4.0%}      {chance(have, total, left, rate):4.0%}")
