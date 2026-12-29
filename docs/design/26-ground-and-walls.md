# 26 Ground and walls

**Proposed · 28 December 2026.** [See both hills before and after](../../experiments/planning/out/world-plan.html). The page opens on the land itself. The document view is still there as an alternative.

**One rule does most of the work.** Finished ground is never steeper than a bank can stand, unless there is a wall. The planner decides stretch by stretch whether to leave the ground, slope it, wall it, step it, move the street, or leave the land unbuilt. A slope being steep is never a reason for a wall. Having no room for a bank is.

The older grading blended every street and building pad into the hill over a fixed distance. On a steep hill that distance was too short, so it made cliffs. Most of them came from building pads, not streets.

| | North Slope, Amsel | Quarry Knoll, Falk |
|---|---:|---:|
| Plots | 524 → 493 | 306 → 263 |
| Ground too steep for a bank, m² | 11,601 → 623 | 8,276 → 530 |
| Earth dug, m³ | 61,189 → 10,941 | 55,439 → 9,547 |
| Earth filled, m³ | 57,920 → 9,674 | 51,941 → 10,222 |
| Walls | 111, 1,030 m long | 100, 1,612 m long |
| Tallest wall | 4.2 m | 3.1 m |
| Plots left unbuilt as too costly | 21 | 26 |

What is still too steep is mostly the edge of a street, where the check allows a ledge of about 35 cm.

It is off by default. Turn it on with `player: { earthworks: true }`. **Proposed:** make it the default once you have looked at the hills.

## What the research says

| Source | What I took |
|---|---|
| [NCDOT design manual](https://connect.ncdot.gov/projects/Roadway/Roadway%20Design%20Manual/08-03.%20Retaining%20Walls.pdf) | Walls are "typically high cost items", justified only when buying land, a longer bridge, a reinforced slope or another alignment won't do. Allow about 1.2 times the height behind a cut wall. Curve a wall only to follow a constant offset |
| [Building code, Appendix J](https://up.codes/viewer/utah/ibc-2024/chapter/J/grading) | Cut and fill at 1:2, or 1:1.5 for low cuts. Banks stop short of the boundary |
| [Federal rockery guidelines](https://www.fhwa.dot.gov/clas/ctip/rockery_design_construction_guidelines/ch_2_survey.aspx) | A stone wall's base is about half its height. The same rule appears in a 1918 detail, so it suits 1900 |
| [Dry stone practice](https://www.finehomebuilding.com/project-guides/foundations-and-masonry-work/stone-walls-stay-built) | Dry stone stops at about 2.4 m |
| [Tiered walls](https://www.cmha.org/resource/srw-faq-001/) | Two steps act separately only if set back by twice the lower one's height |
| [TxDOT manual](https://www.txdot.gov/manuals/brg/geo_lrfd/chapter-6/retaining-wall-selection-.html) | Decide whether it is a cut or a fill first, then how much land there is |
| [Galin and colleagues, 2010](https://perso.liris.cnrs.fr/egalin/Articles/2010-roads.pdf) | Roads found by cost over terrain. It blends the ground over a fixed width and has no walls, which is how our cliffs happened too |
| [Cities: Skylines 2 players](https://forum.paradoxplaza.com/forum/threads/quay-wall-functionality-concerns-suggestions.1855280) | What to avoid: walls that appear by accident and can't be controlled |

Published work also [optimises road heights exactly](https://arxiv.org/abs/1701.01768). I left that out. Trying a few cheaper versions of each street was enough here.

**This is not engineering.** There is no soil type, groundwater, drainage, surcharge or stability check. Bank slopes, wall sizes and costs are stand-ins with sensible proportions.

## How a decision is made

1. **Set the street's height.** Each director follows the ground more or less closely and accepts a different steepness. Junctions are nearly level and bridge decks stay put.
2. **Look sideways every 2 m.** Price a bank, a wall, a low wall with a bank behind it, and two steps. The price covers digging, land lost and 40 years of upkeep. Where a bank fits, a wall must cost less than three quarters as much.
3. **If it is dear, change the street.** Let it hug the hill, slide it sideways, cut a dead end short, or drop it if everyone can still get out. The bridge site is chosen the same way, counting its approaches and the streets it reaches.
4. **Give walls public land.** This happens before any plot is cut, so nobody finds the town's wall in their garden.
5. **Settle each plot.** Find a floor level near the street. The building's own foundation takes up to 1.5 m of fall. Beyond that, use banks or walls inside the plot. If that costs too much, leave the plot unbuilt and say why.
6. **Let the ground fill in.** Banks spread out from every levelled area until they meet the hill. A wall stops them. Its height is read from the finished ground on each side, so walls taper into the slope at their ends.

A height map can't hold a vertical face. Each square crossed by a wall is split in two, and each half takes its height from its own side.

## Who decides

Your instruction beats the town's rule, which beats the director's preference, which beats the default. Every value remembers where it came from. Nobody is locked into their own taste.

| Setting | Default | What it does |
|---|---:|---|
| `follow`, `maxGrade`, `steepest` | .1, .12, .25 | How closely streets hug the hill, the steepness wanted, and the most allowed |
| `cutSlope`, `fillSlope` | .667, .5 | How steep a bank may be |
| `bankReach` | 4 m | How far a street's bank may eat into plots |
| `wallMax`, `lotWallMax` | 3.6, 2.4 m | Preferred tallest street wall and plot wall |
| `streetWorth`, `siteWorth` | 60 per m, .6 | When to give up a street or a plot |
| `plinth`, `stairMax` | 1.5, 2.4 m | Fall taken by a foundation, and the tallest wall with steps |
| `year`, `wallTypes` | 1900, any | Which methods exist and which are allowed |

Timber, dry stone, masonry and mass concrete are available in 1900, reinforced concrete from 1910 and reinforced earth from 1970. Each has a height limit, thickness, cost, upkeep and life in [techniques](../../experiments/planning/techniques.mjs). Nothing here is tied to money or research yet.

**It makes a real choice for the player.** On Quarry Knoll, letting banks reach 12 m instead of 4 m cuts wall length from 1,637 m to 749 m and takes more of people's gardens. Building every plot whatever it costs brings the unbuilt ones down from 25 to 1.

## What a wall kit receives

`contract(P)` in [retaining](../../experiments/planning/retaining.mjs) returns plain data. The walls you see are plain blocks for judging the plan. Building generation ([16](16-building-generation.md)) should replace them.

| Field | Meaning |
|---|---|
| `line` | Points along the wall: position, distance along, bottom and top |
| `purpose`, `reason`, `side` | Street, plot or bridge abutment, why it exists, and whether it holds back a cut or holds up fill |
| `exposed` | Which side shows its face, going along the line |
| `type`, `thickness`, `depth`, `batter` | Method and suggested dimensions |
| `owner`, `maintains`, `adjoins` | Who owns it, who looks after it, and the street, bridge or building beside it |
| `ends`, `tier`, `openings` | How it finishes or which wall it meets, its step, and any stairs through it |
| `guard`, `clearance`, `foundation` | Needs a railing, space to keep clear, or really the building's own foundation |

`handover(P, lot).works` now gives each building its floor level, its way in, the walls it owns and the walls it must not undermine. `account(P)` totals the earth, walls, cost and upkeep.

## What was checked

Twelve sites, three directors, 126 plans and about 9,700 walls. [The checks](../../experiments/planning/works-check.mjs) cover wall shape, unsupported steps, street surfaces, access to every plot, ownership, protected land, bridge approaches, lot geometry, repeatability and a small edit.

- **122 plans passed.** All 45 on the three named sites did.
- **Four random sites each have one plan that fails.** Three have a wall end just over a plot line. The fourth, on `r7`, has a bridge deck that misses its street by 2.3 m.
- **A pass is not a clean bill.** The same plans report about 350 places where nothing fitted. Most are ledges under 60 cm. About two dozen are steps of up to 5 m at the edge of protected ground. The protected ground itself is untouched.
- **Moving a corner of the site by 6 m** kept at least 68% of walls, and usually over 90%.
- **Speed.** One to four seconds a plan on hills, up from about one. Fine on release, too slow while dragging.
- **The older checks all still pass.** With the setting off, 60 plans came out identical to before.

## Weak points

- **Kettering's steep plans need walls over her limit**, up to 8 m on the worst random hills. They are flagged. She should probably be refused there.
- **Some streets end in walled stubs** beside the creek. Shortening helps but doesn't look ahead.
- **Streets that double back beside a bridge** can lose their own ground under the deck. They are reported, not fixed.
- **Plot walls look odd before the buildings arrive**, like ruins in a field. **Proposed:** draw them only with the building.
- **Fewer plots.** 6% on North Slope and 14% on the Knoll. Those plots were standing on cliffs, but the player will feel it.
- **No quays, culverts, drainage or shared plot walls.** Neighbours with matching walls should share one.

## Reproduce

From `experiments/planning`:

```
node works-settings.mjs
node works-check.mjs north knoll --full
node works-check.mjs r1 r2 r3
node world-review.mjs --render
node works-look.mjs knoll falk curvilinear 5 1200 700 370 225 out/try.png public
```
