# Rearchitecture, step 1: what is done, what is next, what was decided

The task: the same game to the last bit, in one layout, in named parts, with a check that keeps the parts apart (`docs/design/33-rearchitecture.md`, "Order", step 1). Done on the Windows laptop (Node 22.17.0, arm64). How to use what came of it: README.md, "For agents".

## Decided, and why

- **Golden records are kept for each kind of machine** (`golden/win32-arm64/`, `golden/darwin-arm64/`). Mac and Windows open the same world to the last bit. Then the economy parts, first in the prices outside (`econ.world`): seed 1 in month 46, seed 2 in month 30, seed 3 in month 24. Seed 3 ends the same again, the other two don't (seed 1: 17feb52c44dd here, ece22e958e39 there). People, jobs, homes, wage and cash are equal at the end of every year in all three. An earlier version of this note said they part in `start()`; that was wrong. By `golden maths`, `exp`, `log`, `sin`, `cos`, `tan`, `atan2`, `tanh`, powers of 1.2 and powers to whole numbers differ; `log2`, `sqrt`, `cbrt`, `hypot`, squares and `** 0.5` don't.
- **The Mac's record was made from the code before the formatting** (852e3e7), and the coordinator reports that the new layout agrees with it in all 23 lists without the pictures.
- **Building a `common` is not among the shapes.** `half()` in `life/building.mjs` never ends for that kit half built. Nobody can build one in play, so it is a fault to mend later and not part of this step.
- **The scripted player lives in `tools/golden/player.mjs`** and uses all 21 acts, letters and the player's own proposals. Where an act is refused it tries again a month later, up to nine times, and the refusal is written down too.
- **Only the prototype and what it imports is formatted**, the old experiments not: `sim/probes/` (but for `regions.mjs`, which `sim/players.mjs` uses), `view/spike/`, and in `experiments/buildings`, `experiments/planning`, `experiments/playthrough` and `docs/design/models` whatever the prototype doesn't import. Which that is, `filesOf()` in `tools/format.mjs` works out from the imports.
- **The patched planner needed no change.** `buildings/land.mjs` patches `planning/world.mjs`, `cover.mjs` and `cast.mjs` by exact text. The game imports none of the three, so they keep their old layout. Only old sheets call `planner()`.
- **Long comments are moved by our own second step**, since Prettier leaves them. A comment at the end of a line that got too long goes above what it stands behind. Program and comments are compared before a file is written.
- **Shaders keep their long lines.** They are strings, and their text is what the golden check holds still.
- **A part `shared` was added**, and "only from parts above" became a list for each part. The reasons are in the plan.
- **`test-keep` moved to the quick set** of the cold test: it is all sums and held the graphics card for five minutes.
- **Pictures are taken at rest.** The view is let settle until nothing changed for a second, then 64 frames are drawn on a fixed clock. The far view of Marrable differs a little from one start of the browser to the next (known from `view/SPEED-REPORT.md`), so far views are compared tile by tile. The desk's sheets are taken without the map behind them.
- **One fault was mended on the way:** leaving the page before the month's save was through could lose that save. `page/start/keep.mjs` waited for an answer that a closing page no longer gets. It is older than this step. It doesn't happen every time: on the laptop `page/test-start.mjs` caught it in the first runs of the old code and not in the last one. With the change that check passed in the three runs that reached it.

## Where the parts are knotted (170 exceptions, for steps 3 and 4)

`node tools/parts.mjs knots` prints them anew.

- ui asks rules 33 times, pack asks rules 25, picture asks pack 24, land asks pack 15, ui asks pack 13, rules ask ui 11, rules ask pack 11.
- `trade/offer-panel.mjs` weighs an offer, words it and sends it, all in one file. `trade/clauses.mjs`, `garside.mjs` and `letters.mjs` have words that do the rules' sums.
- `page/units.mjs` and `page/words.mjs` are used by the rules and the pack (19 imports).
- `world/region.mjs` is asked by everybody (18 imports): for step 3 it is the first thing to get a contract.
- `raise.mjs` knows every kit by name.

## What I would mend, not done here

- The core needs its own powers, logarithms and sines before a seed and a list of commands can be replayed on another machine.
- `half()` in `life/building.mjs` never ends for the kit `common`.
- Functions far too long to work on side by side: `open` in `view/index.mjs` (2,108 lines), `country` in `world/land.mjs` (1,245), `draw` in `kits/market-plan.mjs` (1,219), `house` in `houses.mjs` (1,081), `one` in the walk-up (983), `mount` in `trade/offer-panel.mjs` (954).
- `serve.mjs` cuts `node:` imports out of the code by a pattern. Files with a Node half should be split instead.
- `sim/shim.mjs` and `trade/shim.mjs` are nearly the same, number words up to twelve stand in five files, and `whilePlaying` in two.
- `page/test-paper.mjs` takes six and a half minutes of the browser set's time.

## What the checks said

- **Golden check, new layout against old, on the laptop:** the same in all 24 lists, pictures included. After the merge of step 2: economy the same, layout and parts good.
- **Quick set, new layout:** all good but `sim-1` and `sim-3`, each only in "a month is quick" (under 25 ms), a time limit. They were not run again.
- **Browser set, old layout, earlier the same day:** all good but `start`, which lost the last save. That is mended.
- **Browser set, new layout, with all eight processors taken by other work:** 12 of 21 passed. `start`, `days`, `build`, `paper`, `ways`, `absent`, `standing`, `jumps` and `life-life` did not.
- **Old and new in turn, in the same crowd**, before it was stopped:

| Test | Old | New |
|---|---|---|
| `start` | good | good |
| `ways` | 2 wrong | 1 wrong |
| `build` | 1 wrong, the half second | 1 wrong, the same |
| `life-life` | good | 1 wrong: 2.04 ms to draw, 2 allowed |
| `days` | good | 1 wrong: "a pause stops everything" |

- **`days` is open.** That check failed on the new copy in both runs and on the old one in neither. Its two pictures of the pause differ all over the map in fine detail, and in one cloud of smoke. The program is the same in both copies but for how the save is put away. Probably the last sharpening of a still picture (`refine()` in `view/index.mjs`, which goes by measured frame times) came late, between the two pictures. That isn't proven: run `page/test-days.mjs` on a quiet machine.
- **`paper`, `absent`, `standing` and `jumps` have no pair.** They passed on the old layout earlier in the day and failed on the new one in the crowd, so they prove nothing either way.
- **Not measured:** start and frame times of old against new. The laptop was too busy for times to mean anything.

## Next

1. The browser set on a quiet machine, `days`, `paper`, `absent`, `standing` and `jumps` above all.
2. Start and frame times, old (7aeef95) against new: `page/measure.mjs`, in turn, with `--of` for the other copy.
