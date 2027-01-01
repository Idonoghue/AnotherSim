# Rearchitecture, step 1: what is done, what is next, what was decided

The task: the same game to the last bit, in one layout, in named parts, with a check that keeps the parts apart (`docs/design/33-rearchitecture.md`, "Order", step 1). Done on the Windows laptop (Node 22.17.0, arm64). How to use what came of it: README.md, "For agents".

## Decided, and why

- **Golden records are kept for each kind of machine** (`golden/win32-arm64/` …). The economy is not the same on Windows and on the Mac: seed 1 after 120 months gives 17feb52c44 here and ece22e958e there. They part before the first month, in `start()`. Powers, logarithms and the like come from the platform's C library and differ in the last digit; `golden maths` lists each function, so the Mac's first run will name the ones that do.
- **The Mac has no record of the old layout yet.** To make one that proves something there: check out the last commit before the formatting, `golden.mjs record`, then come back and `golden.mjs check`.
- **Building a `common` is not among the shapes.** `half()` in `life/building.mjs` never ends for that kit half built. Nobody can build one in play, so it is a fault to mend later and not part of this step.
- **The scripted player lives in `tools/golden/player.mjs`** and uses all 21 acts, letters and the player's own proposals. Where an act is refused it tries again a month later, up to nine times, and the refusal is written down too.
- **Only the prototype and what it imports is formatted**, the old experiments not: `sim/probes/` (but for `regions.mjs`, which `sim/players.mjs` uses), `view/spike/`, and in `experiments/buildings`, `experiments/planning`, `experiments/playthrough` and `docs/design/models` whatever the prototype doesn't import. Which that is, `filesOf()` in `tools/format.mjs` works out from the imports.
- **The patched planner needed no change.** `buildings/land.mjs` patches `planning/world.mjs`, `cover.mjs` and `cast.mjs` by exact text. The game imports none of the three, so they keep their old layout. Only old sheets call `planner()`.
- **Long comments are moved by our own second step**, since Prettier leaves them. A comment at the end of a line that got too long goes above what it stands behind. Program and comments are compared before a file is written.
- **Shaders keep their long lines.** They are strings, and their text is what the golden check holds still.
- **A part `shared` was added**, and "only from parts above" became a list for each part. The reasons are in the plan.
- **`test-keep` moved to the quick set** of the cold test: it is all sums and held the graphics card for five minutes.
