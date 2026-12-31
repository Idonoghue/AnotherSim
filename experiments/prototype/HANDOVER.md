# Handover, 30 December 2026

For whoever coordinates the next round. The first run is finished: one region, 1904, playable in a browser from plain Node. **Whether the everyday economy is fun has not been judged.** The user kept away from real play until this was done, and starts the next round with a recorded playtest.

`README.md` is the contract between the parts and says how each join works. This page says where things stand. `notes/` holds each job's own working notes, copied as they were; paths in them that begin with `out/` exist only on the Mac they were written on.

## What the user said comes next

1. A recorded playtest, then their critique of play, look and UI, together with their requirements for scope and structure.
2. A lighter **web demo**: this early 20th century UI, the vanilla assets, rural UK terrain, the lightest graphics settings, "a hard final date". Not settled: whether that is the last year of the game or a release date. Ask.
3. A full **desktop version**: wider periods and places, a starting region and settings one can choose, and wide moddability (assets, events, behaviour, UI, scenarios). They expect nearly a full rewrite, in clearly divided segments with explicit contracts. They call this a vague guess: argue with it, from the code.

Advice already given, not yet answered: sort the feedback first; settle the few large questions of play in this prototype; plan the structure with the whole list in hand; do most of the polish afterwards. Open: is the demo built from today's code or from the new?

## Rules that stand

- Few words, plain, no schedules. Push back with evidence. Don't front-load planning.
- No language model in the game, no designed opening, and it must never seem to balance itself.
- Everything comes from rules, nothing is placed by hand. Nothing low-poly: read `.claude/skills/not-low-poly` first. Letters: `.claude/skills/period-letters`.
- Anything that changes the look is shown to the user before it goes in, with its worst part enlarged; anything seen in motion, as a short film.
- In a pause everything stands still.
- `saves/` is the user's: never touch it. Their server runs on port 1904: leave it alone.
- The repository is public: no saves, secrets or reference photos.
- The coordinator may push tested states to `first-playable` without asking. Not `main`, no force pushes.

## Approved: ask before changing

Roofs of slate, tile, shingle and corrugated iron; brick; market stalls; winter trees; summer trees as in this version (all twelve kinds follow the oak); letters' ink and handwriting; the desk; quiet roof tints; the new windows; pasture grain; the softer picture while months fly; simpler trees below 1.3 px a metre.

## Testing and pushing

1. Freeze: put the files into a tree with an index of their own (`GIT_INDEX_FILE`, `git read-tree HEAD`, `git add`, `git write-tree`) and unpack it with `git archive` into an empty folder. Nothing shared is touched.
2. `node experiments/prototype/tools/cold-test.mjs <unpacked folder>/experiments/prototype <log folder> quick`, then the same with `browser`, on Mac, Linux and Windows. 36 checks. `test-hard` reports two problems on purpose. From nothing, the first browser test also draws the six places.
3. Commit exactly that tree, push, then copy the new drawings into `out/`.

- Before every commit: `node experiments/prototype/tools/format.mjs`, then `parts.mjs` and `golden.mjs check` beside it. README.md, "For agents", says what they do.
- After changing a file listed in `world/stamp.mjs`: `node world/make.mjs 1 ready`, or every new machine surveys the region again (`tools/ready-check.mjs` finds out).
- Everything that opens Chrome goes through `node gpu.mjs`, one at a time.
- Windows rules are in `SPEED-WINDOWS.md`, measurements in `SPEED-REPORT.md`. The Windows laptop has slow Qualcomm graphics: at most sixteen pictures a shader, and long shaders cost starting time.
- `tools/spots.mjs` photographs places in an unpacked copy.

## Keep the jobs short

The last piece of work took far too long, and the user asked why. Measured: about nine tenths of it was waiting for pictures, timings and tests, and the wait per step rose fivefold from the first round to the last.

- One goal to a brief, and say beforehand what cost is good enough. Don't chase a millisecond that is no larger than the difference between two runs of the same thing.
- One small picture a try; the full set once, at the end.
- Show the user as soon as it looks right. Costs and tests come after.
- The coordinator's full tests take the graphics card for about 20 minutes: not while somebody is drawing.
- In new code, one tree or one house must be viewable without loading a town.

## Known to be wrong

**Look.** The noon wood at 5 px a metre still runs together. A few October elm tufts are round close up. The step to simpler trees at 1.3 px is a little stronger than before, and so is the settling after a stop at 9 px. In winter a few hundred pixels of the wood and gardens differ from before, cause unknown. Brewery and foundry slightly plain. Lettering on shop boards is pale dashes at 20 px. Edges of buildings are razor-straight. Two leaves over the fence (villa 402, shop 315). Black gaps behind the stepped gable of shop b114. Houses seen from another village use the older light model. Lanes have small teeth in winter at 9 px.

**World and life.** An owner's sign stays until the building is next drawn after his works shuts. One field point grazes a lane on seed 1. People stepping round each other is close to its limit of 3 per cent. The eaves brackets of an Italian villa hang in the air while it goes up.

**Play.** Four kinds of risky bargain gain £180 to £250 on average when an owner is pushed to his limit. Loan offers don't move when haggled over. In blind tests the user still told 14 to 16 of 20 letters from real ones; no more tests until the whole game has been played.

**Speed.** The largest thing left is the woods at 1080p on the Windows laptop, about 30 ms a frame in June at the widest view, measured before the new trees. The new trees were timed on the Mac only (level, December 0.4 ms dearer); the user said not to worry about Windows timing for now. Odd gaps of about 50 ms at 1080p. For 60 frames a second there, grass and ground could be traced at a lower resolution: the user hasn't decided. Never tried in Firefox or Safari.
