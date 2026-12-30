# Speed on the Mac, night of 30 December 2026

Brief: out/brief-speed-2.md. My tools and copies are in out/speed2: `ref` is the shared state of bb4599d, `v3`, `t3` and `b3` are mine after steps 1, 2 and 3, `b0` is 312ebbf with step 2. The files as they were before each installation: `was-1`, `was-2`, `was-3`.

## Installed

### 1. Gaps while months pass (07:00, on top of bb4599d): view/index, light, town, fields
**Cause.** Three kinds of background work cost far more than the pacing believed, so up to 20 ms of it went into single frames.
- One of the 64 steps of sky light took 7.4 ms, and was counted as 1.6. Nearly 6 of them were this thread, asking each of 1,495 squares about each of 87 plant models. The same loop ran in every picture.
- When a month turned, every ground tile with a field on it was painted again, whether its fields looked different or not, up to 20 tiles a frame.
- The pacing stopped learning while the still picture was at its finest, so at 1080p it went on at full pace for good.

**Changes.**
- `Town.draw`: plants are gathered by square from one flat list (`runsOf()`). Same plants, same order.
- `Land.sow`: only fields whose look changes (`changed()`), and only tiles they really reach into (`reaches()`, by their corners, not their box).
- Missing tiles come before tiles that only want painting again. Of the second kind about 3 ms a frame, while time runs or the camera moves.
- Costs are measured ones. What a slice took too much is made up in the next frame. The pace is learnt only from frames without background work (`share()`), and rises when many buildings are waiting.

**Numbers** (M1, other jobs running, `ref` and mine in turn)

| | before | after |
|---|---|---|
| Sky light worked out again, whole place / near set | 474 / 334 ms | 198 / 140 ms |
| One step of it, this thread | 5.8 / 4.3 ms | 0.9 / 0.5 ms |
| Tiles painted again over a year of months, in sight at 2.6 px/m | 1,694 | 1,110 |
| 1080p, speed 3, two years: gaps over 34 ms | 3 and 5, worst 67 | 1, 2 and 1, worst 50 |
| 1080p, speed 2, a year: gaps over 34 ms | 3 and 1, worst 50 | 1, 0 and 1, worst 50 |
| 1080p, speed 1, twelve turns of the month | 0, worst 34 | 2, worst 67 |
| 720p, speeds 3 and 2 | worst 33 | worst 17 |
| This thread at 720p, typical / slowest 1 in 100, speed 3 | 3.2 / 17.6 ms | 2.5 / 12.4 ms |

**The same picture.** 18 views (three places, three zooms, June and December, 11:30, 720p): 17 not a pixel different. The first, Marrable near in June, differs in 6,072 pixels because the camera stands 3 billionths of a metre elsewhere; pinned to a millimetre it is the same too. The stored ground after each of twelve months against all of it painted afresh: colour and cover equal to the bit (ring-check.mjs).

**Not reached.** At 1080p a full picture costs this Mac about 22 ms by itself, so with nothing else going on 37% of frames already take two beats (33 ms). The odd 50 is left, 0 to 2 a run. The two at speed 1 came in frames that carried no background work; I don't know their cause.

**A question for the user, not touched:** when the camera rests, the picture goes to its finest size, and it stays there while months fly past, because only the camera takes it back. That's why 1080p runs at 30 to 60 frames. Going back to the working size while time runs fast would be smoother and softer.

### 2. Jumps and the walk (09:00, on 312ebbf): view/index, work
**Cause.** While the map covers the picture, a place was loaded as gently as if somebody were looking at it. And the 42 houses that a new game always changes in Marrable were raised one after another in one worker, after everything else.

**Changes.** Three paces: a place on show, the map on show, nothing on show (`pace_()` in `load()`). Changed houses are begun as soon as the ground is known, by the worker and up to two helpers, which go home after 15 idle seconds (`crew()` in work.mjs). They are set down over several frames. At a first start the card works on one lot of light while the next is written.

| 1080p, from the click on the map to the place on show | before tonight | with step 1 | with the ASUS's first seconds | now |
|---|---|---|---|---|
| Stennet | 1.66 s | 1.14 | 1.45 | 0.87 |
| Marrable | 2.3 s | 1.8 | 2.2 | 1.12 |
| Holm Weir | 1.69 s | 1.15 | 1.45 | 0.80 |

- After the place shows: no gap over 34 ms in most jumps, 50 now and then after the first.
- Walk Holm to Marrable from a cold start at 720p: one frame of 33 ms, none longer, before and after. At 1080p 2 to 7 gaps of 50 ms, nearly all in the first three seconds, while a new ring of ground is being filled and the card is full.
- With the processor slowed four times: worst step on the walk 67 ms. (One of 217 that I had made myself is gone: all houses set down in one frame.)
- Same picture: 18 of 18 views to the pixel.
- The 45 to 120 ms of the brief no longer appear on this Mac. The ASUS has to say whether its 172 is gone.

### 3 and 4. First start and light farms (09:25): view/town, distant (new); world/bake, far (new), ready-1; buildings/land, round, parcels; page/serve, prepare

| | before | now |
|---|---|---|
| Six drawings alone | 24.7 s | 14.0 with two at once (measured with the old code) |
| All six there at a first start, with the region surveyed anew | 47.1 and 43.5 s | 31.0 and 35.7 |
| Processor time for Marrable's | 10.9 to 11.4 s | 8.7 to 9.2 |
| The country whole, ordinary start | 17.8 and 16.8 s | 6.1 and 6.4 |

- `near()`, `footing()`, `settle()`, `normals()`, `toSeg()`: same numbers to the last bit, without strings, lists and needless Math.hypot. All six drawings are the same byte for byte, and so are all 656 light models. Raising a house in play gets quicker by it too.
- The server draws two places at once if there are 6 processors and 7 GB or more. Marrable itself is hardly later for it.
- The light models are kept in `out/far-1.bin` (31 MB, not in the repository), made after the six places. The worker takes what still matches to the letter (year, building, plot, ground) and raises the rest. Shops and inns are always raised, for their signs go by the street. In a later year of a saved game the file doesn't match and all is as before.
- Pictures: 22 of 24 views to the pixel. Gant's End and Lowmere at 1.2 px/m differ faintly, mean below 1 of 255; the old state differs from itself there just as much. Why, I haven't looked into.
- **The shipped region had gone stale**: 312ebbf changed raise.mjs, which the stamp covers, so new machines surveyed again (about 15 s here). Renewed. It goes stale with every change to raise.mjs: `node world/make.mjs 1 ready`. Written in the README.

**What farms cost in the picture** (farmcost.mjs, 1080p, near Cray): 0.8 to 1.6 ms of 20 to 27 at every zoom from 1 to 14 px/m. Nothing to gain.

### 5. The month's reckoning: looked at only
9.5 to 10 ms in the middle, 15 to 19 for the slowest 1 in 20, in Node on a busy machine. A third of it is owners weighing offers (`hear()` in trade/offers.mjs, `years()` and `path()` in mind.mjs); the rest is spread thin. It falls into one frame a month and costs none its beat at 720p here.

## Tried in vain
- Helpers at the very first start: about 0.1 s, because they have to load the kits first. They pay in jumps and loaded games.
- Spreading the work evenly, 4.5 ms a frame: more frames took two beats (647 against 583 of about 1,250), and 44 buildings were still waiting after two years. A frame that is late anyway should carry much.

## Tools (out/speed2, each through `node ../../gpu.mjs node ...`)
gaps.mjs (gaps while months pass, with what was going on), slices.mjs (cost of each kind of background slice), parts.mjs (where a sky step goes), ring-check.mjs, walk.mjs (walk and jumps), compare.mjs (two folders of pictures), where.mjs (marks the pixels that differ), trees.sh (a private copy), first.mjs (a true first start), bakes.mjs, same.sh (drawings byte for byte), farms.mjs, farmcost.mjs, month.mjs, prof.mjs.

## Next
- The gaps of 50 ms at 1080p while a new ring of ground is filled.
- `years()` in trade/mind.mjs, if the ASUS still has its 23 ms.
- The faint differences at Gant's End and Lowmere from one run to the next.
- Drawings made after the game's first reckoning (`sim.start`) would spare Marrable its 42 changed houses at every start. Touches page/main, serve and bake: a question for the coordinator.
