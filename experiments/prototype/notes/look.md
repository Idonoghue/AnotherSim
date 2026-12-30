# Look: where it stands (30 December 2026, morning)

**PASTURE PATCH, approved by the user, for the coordinator to put in:** `experiments/prototype/out/look/pasture.patch` (two files, buildings/ground-gl.mjs and relief.mjs; `git apply` from the top of the repository; applied cleanly to 312ebbf plus the uncommitted files of 09:42; no new drawings needed).

**NOTHING NEW IS INSTALLED.** Copies in out/look: n0 (shared files at 817fb87, untouched), **n1 (all broad-leaved trees, final)**, m1 (shared at e13e286 plus the patch: compiles and draws). c0 and c1 are the state before. Everything older can go.
- **TREES PATCH, approved and installed on 30 December:** out/look/trees.patch (buildings/greenery, orbit-shaders, cluster, glsl; view/index, town, pairs). Applies to e13e286. Needs all six drawings afresh.
- Films: out/look/trees-in-motion.mp4 and trees-a-year.mp4, made by motion.mjs (film) and reel.mjs.
- **motion.mjs <copy> measure .6** goes along fixed paths on a clock of its own and says how far plants jump from frame to frame beyond the camera's movement; numbers in motion-n0.json and motion-n1.json. Use it for anything that moves.
- How it works: `CROWNS` in greenery.mjs explains a kind's `crown: { ... }`. Each tree's own shade hides in the last digits of its leaves' brightness (`shaded`, `whose` in orbit-shaders.mjs). Tufts thin out leaf by leaf (part after the point of card.z, cluster.mjs). Twigs must not pay for leaf work: keep the two paths apart, they cost 1 to 2 ms when they were not.
- In view/: snow and frost come and go over a second when the calendar turns (`lie`, index.mjs); the near model begins at 6.2 drawn pixels a metre, not 5 (town.mjs); a pair of cards takes the mean brightness (pairs.mjs).
- Not right: see the last report.

## Earlier

**INSTALLED at 03:48** from out/look/joint: hedges, field walls, night, shadows, ponds, Country's farms and region (983 fields, 656 buildings in region 1), six drawings. Replaced files are in out/look/replaced. Tests on the shared files: out/look/after.log. All pass but one of Life's (carts keep clear, 18). STOPPED THERE: the coordinator freezes and pushes, then merges the ASUS branch, then the speed thread has the card.
- **out/look/tree is out of date. Before any `sync.sh out`, start it again from the installed files.** out/look/last is the installed state.
- After installing I mended one line in the shared buildings/orbit-shaders.mjs (GROWN_DEPTH): cores of crowns cast no shadow (brightness under .24), the lump that stands for a whole tree in the rough map and for the sky does (.3 and up). Without it trees had no shadow while the hour is moved.
- Enlarging the material table in the middle of a picture (`stretch()` in view/town.mjs) let go of the target, and a frame lost everything drawn after it. It takes the target up again now.
- out/look/oak is the one oak, pictures only. The coordinator on it: still a heap of domes. One broad crown with an uneven skin, big flat layers running into each other; and it must show at 5 px a metre.

Next, after the speed work: 1. pasture grain (camouflage at 15 px/m). 2. The farm's light and full models differ (below). 3. Lane teeth, white streaks, black specks, winter hedges at 4 px/m, garden hedges with smooth slabs. 4. The oak, when the user has seen it. 5. Fields followed live inside a place.
- Light and full farm, out/look/change-1.6, -3, -6.png: curved iron roofs have dark ribs and holes in the light one and are smooth in the full one; moss on slate only in the light one; garden wall copings dark, then pale. The change takes about half a second and no frame over 19 ms.

New in this installation
- Sixteen pictures a fragment shader at the most (many Windows cards; this Mac's Chrome too). `later()` in view/gl.mjs stops with their names if one has more. FULL AT SIXTEEN: `ground` and `litWater`; the lit passes have 13, 14 with the ASUS branch. Count them: `node gpu.mjs node out/look/samplers.mjs joint <folder with the drawings>`.
- Hedges are plants (`hedge` in KINDS, buildings/greenery.mjs), set by `hedgerows()` in world/green.mjs: six sorts from clipped to let go, near and far weights, thickets at corners, gaps from `field.gate`. The bar is gone. Sheepfolds have full stone walls.
- Square shadows: the dark cores of crowns (SOLID) were drawn as plain polygons into the sun's map. GROWN_DEPTH in orbit-shaders.mjs leaves them out now.
- Night: more windows early in the evening, windows and lamps brighter from far off (`mix(2.6, 1., ...)` by zoom).
- Ponds brown and dark (water.mjs); cottage gardens out in the country have close grass (`yardStrips()` in world/level.mjs, `pave: 'verge'`).


How I work: a scratch copy, out/look/tree. `out/look/sync.sh in` brings everybody else's files in and **merges** what others changed in files we share (three ways, against out/look/last), `diff` shows what isn't installed, `out` does `in`, installs mine and draws the six places again (run it through gpu.mjs; `out nobake` leaves the drawings). It stops at a conflict and takes nothing.
Tools in out/look: shots.mjs (views), trees-look.mjs (every kind of tree in rows, `TURNS=` for a full circle), stuff-look.mjs (the materials in the churchyard at Cray), turns.sh (installed and copy measured in turn), tris.mjs (triangles of every plant), sheet.mjs, pair.mjs.

## Done, by what is installed: see the last report
1. **Materials** canvas, cloth, bark, wicker, hide, heap, rough, pots: buildings/stuff.mjs, round.mjs. README, "Nothing may look low-poly".
2. **Trees** (buildings/greenery.mjs, cluster.mjs): `skeleton()` gives every tree a flared, leaning trunk, heavy limbs, a branch into every bough, small ones to the rim; `wood: {...}` in TREES is the figure of each kind; `form()`/`figure()` make every one of them different. Bare twigs are cards on the small branches. Small branches and twigs are gone when the leaves are out. A card thins out as it turns its edge to the eye (`facing` in CUT, cluster.mjs), in the shadows too.
3. **Winter** (relief.mjs, season.mjs `weatherOf`): bleached grass, mud, wet lanes, puddles, frost, snow. The sort of ground is read a little to one side, another in every frame (`stir`), or dark lanes get teeth.
4. **Fields**: no squares any more (CLUMP, TUFT in ground-gl.mjs, only in the game).
5. **Night of 1904** (sky.mjs `L.rooms`, night.mjs, town.mjs WHO): see below.
6. **No rows under houses**: PLOT in world/scape.mjs; the baker counts (`stats.rows`) and stops if there are any.
7. Stage: movers.prepare() and the smoke's layer come before the picture is begun (`layers()`).

## Lit windows, for Surfaces
In buildings/orbit-shaders.mjs, `#ifdef REGION`, `if (type == 15 && Lx.z > 0. ...`. Glass is a material of type `glass`; view/town.mjs puts who lives there into `occ` (m1.z) when a building is loaded: 1 house, 2 villa, 3 shop, 4 inn, 5 works, 6 dark at night; 0 is glass that never lights. `rooms` = share of windows lit now [downstairs, upstairs, inn, works], from L.rooms in view/sky.mjs. `seed` tells one window from another, `floor(id.z >> 16)` one house from another; upstairs is higher than 2.9 m above the floor. What a room gives is `glowing`: draw depth, sash, curtain by moving that light about inside the pane, but leave its sum, and leave `cloth` (behind a curtain) dimmer and redder.
Electric light later: `POWER` in view/night.mjs.

## Next
- Lane teeth, pasture grain, then the crowns of the other kinds if the user likes the oak.
- Country's far farms (merged in the joint copy, but fields aren't followed live yet): what it needs is in out/country/for-look-*.patch and next/world/level.mjs; also a field's `crop` and `kind` followed live inside a place's window, orchards as saplings that grow. **Country's own scape.mjs has the line with `beds` too.**
- The last look at the whole: every hour and season at Marrable, Holm, Stennet; costs again; the 67 ms frame in test-years.

## Known faults
- Woods in winter cost more than before: Stennet at 2 px/m, December, best of three in turn 23.6 ms against 17.4 (commit c47f399); June 18.7 against 16.3. Marrable and Cray are level.
- Enlarged at 9 px/m, lane edges still have small teeth in winter. The jitter of the sort map only softened them.
- Enlarged at 15 px/m, pasture is flat patches of two or three greens like camouflage: no squares, but no grain either.
- Some limbs and trunks have a white streak: not looked into yet. Black specks in summer crowns.
- kits/flat-check.mjs doesn't look at trees. Garden hedges drawn with line() show smooth dark slabs at 15 px/m.
- The river's banks have a wet rim near places only. Shadows of trees hardly show on the dark water.
- `hide` patches hardly show on small things.
- Never run on Windows.
