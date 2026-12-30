# Speed on Windows: brief for the thread on the ASUS

You are the performance thread on the user's Windows laptop. Work on your own through the night, one item after another, until the user writes to you. They are asleep: don't stop to ask, choose the careful way and note what you chose.

**The game:** AnotherSim, a region of 1904 in a browser (WebGL 2, plain Node, nothing to install). It has only ever run on a Mac. What it does on this laptop is what the user wants to know, and to have improved.

## Begin
1. Make a branch `speed-asus` from `origin/first-playable`, in a worktree of its own if the main checkout has other work in it.
2. Read `experiments/prototype/README.md` (who owns what, what is finished, "Nothing may look low-poly") and `.claude/skills/not-low-poly/SKILL.md`.
3. Start it: `node experiments/prototype/page/serve.mjs --trial`, with `--port` if 1904 is taken. `--trial` keeps tests away from the user's saved games. The address with the desk is `/?paper=1`.
4. The tests are `node gpu.mjs node page/test-play.mjs` and its neighbours, from `experiments/prototype`. `page/drive.mjs` looks for Chrome; if it doesn't find it on Windows, mend that first.

## In this order
1. **Make it run.** Paths, child processes, line ends, file locks, ports, the browser's path. Mend what breaks. Then push, so that the user can play in the morning.
2. **Measure.** Processor, graphics card (the built-in one or a separate one: which does the browser really use?), memory, screen, plugged in or on battery. Then milliseconds a frame at 1280 x 720 and 1920 x 1080, in Marrable, Holm and Stennet, close, middle and far, June and December, still and moving, and while months pass. Also the first start, the travel between places, and graphics memory. Say how each was measured, and measure in turns: numbers wander by a fifth from run to run.
3. **Improve the worst first**, whatever the measurements say it is. Known from the Mac: woods in winter (Stennet, December, 23.6 ms against 17.4 before the new trees; the shadows of the twigs are a suspect, not proved), gaps of 50 to 67 ms while months pass, about 45 ms when a big zoom makes a new ring of ground, 100 to 120 ms early in a walk from a cold start, and a long first start.
4. Go on down the list. When the large things are done, take the small ones.

## Rules
- **The picture stays the same.** Compare pictures from the same views before and after, enlarged. No cheaper look for a better number. Tracing grass and ground at a lower resolution to reach 60 frames at 1080p is the user's decision: measure what it would gain if you like, but don't put it in.
- Finished by the user's word, not to be changed: roofs, brick, market stalls, winter trees.
- On the Mac other threads are working on trees, hedges, farms, building walls, people and the desk. To keep merging easy, make small commits, one subject each, and keep to: `experiments/buildings/orbit-*.mjs`, `gpu*.mjs`, `relief.mjs`, `experiments/prototype/view/`, `page/serve.mjs`, `page/prepare.mjs`, `page/drive.mjs`, `world/bake.mjs`, `gpu.mjs`. Anything else only if Windows needs it, and say so in the commit.
- **Commit and push to `speed-asus` only.** Never to `first-playable` or `main`, no force pushes, no pull request. The coordinator on the Mac merges. The repository is public: no saves, secrets or reference photos.
- Never touch the folder `experiments/prototype/saves/`. Stop only programs you started yourself.
- Change nothing in Windows' own settings (power plan, drivers, graphics preferences, sleep). Note what would help instead.

## Tell the Mac
Keep `experiments/prototype/SPEED-REPORT.md` up to date on your branch and push it with every step: the machine, a table of numbers before and after, what was changed, what is still slow, and what the coordinator should know. That file is how the two machines talk: read `origin/first-playable` now and then, and merge it into your branch when it has moved.
