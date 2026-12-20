# Wardrobe Callboard

A dresser assignment checker for short theatre quick-change sequences. Enter fixed costume cues, skill requirements, staffing counts, dresser availability and stage-crossing time. It finds an exact assignment or shows a small set of cues that cannot all be covered. A roster can look adequate at a glance while two cues still compete for the same people.

## Run on Windows

**Browser only:** download or clone the repository, then double-click `dist\index.html`. No web server, internet access, database, Python, or API credentials are needed. Changes stay in the page until you reload; export saves a JSON snapshot, not an importable project file.

**Develop/test:** install Node.js 20 or later. In PowerShell from the project folder:

```powershell
node --test
node build.mjs
start .\dist\index.html
```

No npm or Python packages are required. Edit `src/page.html`, `src/style.css`, `src/ui.js` or `src/solver.mjs`, then run the build again. The builder embeds the code and styles in one portable HTML file. All sample names and timings are fictional.

## 40-second demo

1. **Load rehearsal.** The Coat swap needs Ivo and Cel together (20–40s, stage left). Mara covers the Harness reset on the right while both are busy, and Ivo has enough time to cross for the Glove fitting. The app reports **All 3 cues covered**.
2. **Show collision.** The added Cape fitting needs a Fit dresser at 38–48s; Ivo and Cel are both busy at 38–40s. Only **Coat swap** and **Cape fitting** appear in the conflict set. Remove the last cue and click **Check plan** to restore the plan.
3. For another failure, set the first cue's end to 20 and click **Check plan**. The app rejects the zero-length slot and disables download. Restore the sample and click **Download check (JSON)**; it includes the input plan, status, and assigned names.

## How the check works

Each cue occupies an interval with start included and end excluded. A dresser must cover the full interval, match the skill label (case-insensitive), and not overlap another assigned cue. Moving between different stage sides requires the configured minimum gap; back-to-back changes on the same side are permitted. Every member of a two-dresser crew must match the cue's skill.

The engine enumerates eligible crews per cue, then searches permutations of those choices, picking the most constrained remaining cue first. A memoized dead-end signature uses remaining cue indexes and the masks of already-used dressers that conflict with each remaining cue. When no assignment exists, it repeatedly removes a cue if the remaining set is still infeasible. The final conflict set is inclusion-minimal; it need not have the fewest members among all possible conflict sets. That conflict description applies to the set shown, not to the entire running order.

Tests cover examples, crew and travel boundaries, availability, invalid input, and 480 seeded cases compared with an independent exhaustive enumerator. The demo is bounded to 12 cues, 7 dressers, 0–3600 seconds and up to two staff per cue. Over the search budget the UI reports the check as inconclusive, never a false conflict. Availability is one interval per dresser, cue times are fixed, and no attempt is made to model unions, rehearsal breaks, actual safety, positioning off-stage or staffing beyond the supplied plan. It is a planning aid, not a live cueing or safety system.

AI-generated portfolio project with fictional scenarios. Use it as a working demonstration, not as a claim of independent authorship or real theatre production experience.

