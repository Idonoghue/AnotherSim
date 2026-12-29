# 19 Planning experiment: three hands

Findings from 28 December 2026, in three rounds. Round two added fuller streets and better lots at any angle. Round three tests shared boundaries. Code and pictures are in [experiments/planning](../../experiments/planning). Everything here is **Proposed** unless marked otherwise.

**Take the test before you read on.** Open [who-drew-it.html](../../experiments/planning/out/who-drew-it.html) in a browser. This page gives the answers away.

## The question

[17](17-planning-and-building.md) says plans won't all look the same, because a person draws each one. So three invented Planning directors drew the same ground in five patterns each. Can you tell who drew what, and do you like looking at it?

**So far:** the drawings are easy to tell apart, by my eye. Your score and your taste are still missing, and they decide it.

![Drag, plan, build](../../experiments/planning/out/loop.webp)

You drag an area, the plan appears in SimCity 4's zoning colours, and it gets built. The houses, camera, sun and light all come from [16](16-building-generation.md).

## Round three · One boundary for both owners

**Proposed.** [Compare three close-ups](../../experiments/planning/out/parcel-review.html) or read [the engine notes and tests](20-planning-engine.md). The streets in each pair are identical. The outlines show where ownership changes. One example loses homes.

![The same three street layouts before and after cutting whole blocks](../../experiments/planning/out/parcel-review.png)

The [curves and holes test](../../experiments/planning/out/curves.html) follows a shared arc round a turning circle and shows how a factory site can split while two protected areas stay outside the titles. [The survey notes](20-planning-engine.md#curved-boundaries-and-holes) give the measurements and limits.

The [spline test](../../experiments/planning/out/splines.html) follows an S-shaped street through 26 lots and shows where the current street layout takes ground from a reserve.

The [world and document comparison](../../experiments/planning/out/world-plan.html) shows the later detour pass, a creek crossing and its approach grades. Switch to Bridge to inspect the proposed works in the terrain renderer.

The earlier cutter let a lot borrow a few occupied square metres. The new cutter divides the ground once. Even when a fence ends halfway along the neighbour's garden, both owners use the same line.

Keep the earlier drawings and tests as the comparison. The vector version is opt-in while we work out how to keep common gardens in superblocks and how to avoid reshuffling land during edits. The hands below describe the original presets. Their preferences can now be overridden.

## Round two: lots, buildings and streets

**You were right that only the grid was dense.** Round one laid rectangles along each street and wasted whatever didn't fit. Same streets, before and after:

![Lots before and after](../../experiments/planning/out/lots.webp)

| | Usable ground wasted, before | Now | Homes per hectare, before | Now |
|---|---|---|---|---|
| Grid | 20% | 5% | 14.4 | 18.4 |
| Curvilinear | 31% | 8% | 12.0 | 17.0 |
| Organic | 38% | 8% | 11.3 | 16.8 |
| Dendritic | 40% | 7% | 11.0 | 16.1 |

Averages over three sites and three planners. The grid still wins, by about 8% to 13% now, down from 17% to 24%. That is a fair price for a pattern to pay. If it reached zero, the grid would have no reason to exist.

**How the new lots work.** Follow the pavement round each block and look straight back from every metre of it. Share the ground so neighbours meet along one line. Keep each lot's area and let its shape change. Then run a short lane into any pocket no street reaches. Big pieces nobody can reach become shared ground.

### Buildings that take the lot's shape

![Square and fitted](../../experiments/planning/out/fit.webp)

Floor space over usable ground, all buildings four floors:

| | Narrow, square | Narrow, fitted | Broad, square | Broad, fitted |
|---|---|---|---|---|
| Grid | 1.51 | 1.52 | 1.99 | 2.11 |
| Curvilinear | 1.42 | 1.47 | 1.60 | 1.95 |
| Organic | 1.37 | 1.42 | 1.63 | 2.01 |
| Dendritic | 1.33 | 1.39 | 1.61 | 2.03 |

Narrow is about 9.5 m wide and 14 m deep. Broad is 28 m wide and 22 m deep.

- **Broad buildings gain a lot:** 22% to 26% more floor space off the grid, against 6% on it. That nearly closes the gap.
- **Narrow ones gain little:** 3% to 5%. For them the point is looks, because a curved street reads as one wall instead of a row of teeth.
- **The broad figures are a ceiling.** They fill the lot from side to side. Real buildings would leave light wells and yards.

**What this asks of the building kits in 16**, in order of value:

1. **A footprint as four or more corners**, not a width and a depth. The walk-up kit already has walls at any angle, and I reused them here.
2. **Broad kits first**: offices, mills, big apartment blocks.
3. **Corner buildings.** Junctions are the emptiest places in the dense pictures.
4. Detached houses can stay square. They have gardens to absorb the odd angles.

### What the plan shows

![Streets on the plan](../../experiments/planning/out/streets.webp)

![The plan on the ground](../../experiments/planning/out/ghost-close.webp)

- **No house shapes.** Lots are outlines for somebody else to fill. The one solid shape is a school, because the Administration builds it. The planner reserves its site before any lots are cut.
- **Streets in full**: lanes, pavements, verges, kerbside standing, medians, crossings, steps and surface. One list of strips per street draws the paper plan, the ghost and the finished street.
- **Seen from far off**, the plan drops to width and surface. Lane marks appear as you zoom in.

## The three hands

Each hand is about ten settings, such as street width, lot size and tolerated slope, a few rules of its own, and **one thing the director never gives up**.

| Director | Never gives up | Also |
|---|---|---|
| **Ines Falk** | The open gully | Terraces along the hill, steps where it is too steep, one climbing road |
| **Dov Amsel** | The old footpath | Narrow gravel lanes, small uneven lots |
| **Maud Kettering** (new) | The straight line from station to landmark | Wide streets with trees, a circle round the landmark, the brook in a pipe |

![All fifteen](../../experiments/planning/out/hands.webp)

Close up: [Falk](../../experiments/planning/out/close-falk.webp), [Amsel](../../experiments/planning/out/close-amsel.webp), [Kettering](../../experiments/planning/out/close-kettering.webp).

**Can they be told apart?** I scored 20 out of 20 on ground I hadn't seen, then 20 out of 20 again with only the street lines, all drawn at one width. I wrote the habits, so that shows they reach the page, not that a player will notice them.

## What it changed

**1. The planner matters as much as the pattern.** Averages over three sites:

| | Falk | Amsel | Kettering |
|---|---|---|---|
| Homes that fit, superblocks left out | 388 | 457 | 278 |
| Earth moved per home, on the hills | 259 m³ | 206 m³ | 479 m³ |
| Streets steeper than 10%, on the hills | 15% | 29% | 36% |
| Homes within 12 m of the brook | 0 | 0 | 10 |

Nobody is best at everything. Falk is gentle to climb and safe from floods, but uses steps where others put a street. When one street is blocked, her grids and curves lose between 5% and 59% of their homes to vehicles, depending on the site. The others lose 0 to 3%. That gives [a break](05-fates.md) something to punish in every hand.

**2. One pattern claim held up and one was wrong.**

| Pattern | Homes cut off by the worst single blockage | Ways in from the valley road |
|---|---|---|
| Grid | 10% | 5.1 |
| Curvilinear | 14% | 5.3 |
| Organic | 9% | 4.1 |
| Dendritic | **82%** | **2.4** |
| Superblock | 24% | 3.0 |

A branching plan really does hang on one street, which also makes it the easiest to seal. I had claimed that organic quarters can't be sealed. By streets alone they are easier to seal than a grid, so 17 now says something else.

**3. Houses can stand at any angle and still look like SimCity 4.** SimCity 4 kept to square tiles and eight street directions. In round one I redrew the plans under those rules:

![Any angle against tiles](../../experiments/planning/out/angles.webp)

Curved streets turn into zigzags. Falk's curves lose 8% to 22% of their homes, Amsel's organic plans 20% to 36%, and Kettering's curves about half. Grids that line up with the road lose almost nothing. My version translates a finished plan and doesn't design for tiles, so it makes the loss look worse than it need be.

**Settled: any angle.** The cost lands on the building sprites: a house turned 20° needs its own picture. The baker in 16 already makes one per building, at 13 to 33 ms each, so a 300-home district is 4 to 10 seconds of baking. Building it up over time would hide that. It works with the four fixed camera angles you settled on.

## Is it solid?

| Check | Result |
|---|---|
| 180 plans on 12 random sites | No crashes, and no thin plans |
| 163,000 lots on 15 sites, sparse and dense | No lot crosses itself. 40 small faults, such as two lots both claiming 12 to 16 m² |
| Same area, same director, twice | 45 of 45 identical |
| Move a corner of the area by 8 m | 0% to 3% of street length changes on average, 12% at worst |
| Time to draw a plan | Usually about 0.3 s, 0.7 s at worst. The better lots made it slower |

The lot check earned its place: the first version looked perfect in pictures while giving 2% of the ground to two owners at once.

Small changes don't scramble a plan, so nudging should feel safe. Drawing is fast enough to appear when you let go of the mouse, and too slow to follow it smoothly.

## Weak points

- **Cut banks look like cliffs** in these pictures. [26](26-ground-and-walls.md) replaces them with banks and walls.
- **There are no bridges in these pictures.** Where a street crosses the brook, it simply lies on the ground. [20](20-planning-engine.md) adds them.
- **Corners stay empty in dense quarters**, until there are buildings made for them.
- **Back gardens are plain.** They need sheds, washing and vegetable beds.
- **Shared ground is only grass so far.**
- **Kettering fits a third fewer homes.** Good if it is a trade the player sees, bad if it only makes her the wrong hire.
- **The dense quarters are all four or five floors of one kind.** Nothing here tests mixed heights, factories or towers.
- **The hands never disagree with the site.** Real directors would sometimes pick the wrong pattern. These draw whatever they are told.
- **Not tested:** whether dragging, nudging and refitting is fun. That needs something you can hold.

## How it works

1. Each hand lays down a direction for every point of ground: along the slope, along the road, or round the landmark.
2. Evenly spaced streets follow those directions.
3. Climbing roads and lanes take the cheapest route, counting slope.
4. Lines are joined into a network. The Administration's own site is reserved, then lots are cut from the pavement inward.
5. Only the ground under a building is levelled. Gardens follow the hill.

Steps 1 and 2 follow published work on street generation, listed in [08](08-research.md).

## Your decisions

1. **Your score**, and which plans you would want to live with.
2. **Should the building thread take on fitted footprints next?** I would start with broad blocks and corners.

## Run it

```
cd experiments/planning
node look.mjs north falk curvilinear 3 1400 1000 out/try.png
```

Sites are `north`, `knoll`, `meadow`, or `r1`, `r2` and so on for random ground. Directors are `falk`, `amsel` and `kettering`. The number is the zoom. `node sheet.mjs north` draws all fifteen on paper, `node check.mjs north` measures them, `node use.mjs` shows where the ground goes, `node density.mjs north` compares square and fitted buildings, `node lotcheck.mjs north` looks for faulty lots, `node wild.mjs 1 4` tries random ground, and `node page.mjs` rebuilds the test. It reads the building kits in `experiments/buildings` and changes nothing there. New houses show up here by themselves. Terraces, shops and flats come from `fit.mjs`, which borrows the kits' walls, windows and shopfronts.
