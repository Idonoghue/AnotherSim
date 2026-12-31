# Rearchitecture, step 1: what is done, what is next, what was decided

The task: the same game to the last bit, formatted, in named parts, with a check that keeps the parts apart (`docs/design/33-rearchitecture.md`, "Order", step 1). Done on the Windows laptop (Node 22.17.0, arm64).

## Done

- `tools/cold-test.mjs` takes the place of `cold-test.sh` and runs on Mac, Linux and Windows. The checks are the same ones. The quick set runs side by side; one that fails in company is run once more alone, and that result counts, because some of them time things.
- `tools/ready-check.mjs` could not import from a drive letter; it can now.
- `tools/golden.mjs record|check` with `maths economy player shapes things drawings shaders`. Recorded on the unchanged code of fe9ad7a, and a second run agreed in every line (23 lists).

## Next

- `golden pictures`, then the timings before anything is changed.
- B: formatting. C: the parts.

## Decided, and why

- **Golden records are kept for each kind of machine** (`golden/win32-arm64/` …). The economy is not the same on Windows and on the Mac: seed 1 after 120 months gives 17feb52c44 here and ece22e958e there. They part before the first month, in `start()`. Powers, logarithms and the like come from the platform's C library and differ in the last digit; `golden maths` lists each function, so the Mac's first run will name the ones that do.
- **Building a `common` is not among the shapes.** `half()` in `life/building.mjs` never ends for that kit half built. Nobody can build one in play, so it is a fault to mend later and not part of this step.
- **The scripted player lives in `tools/golden/player.mjs`** and uses all 21 acts, letters and the player's own proposals. Where an act is refused it tries again a month later, up to nine times, and the refusal is written down too.
