# 16 Building generation: research and experiment

Findings from 28 December 2026. Code and images are in [experiments/buildings](../../experiments/buildings). Recommendations here are **Proposed** unless marked Settled.

## Answer

**Write building rules as code, make real 3D detail, and pre-render it under SimCity 4's own camera and sun.** The experiment does this in about 650 lines with no libraries, image files or 3D package, and it holds up at street scale. Skip facade images on boxes, and skip AI image generation as the main route.

![Street](../../experiments/buildings/out/street.png)

Baking on the graphics card makes this fast enough for the player's machine. Every kit now has 8 to 13 styles, and buildings now suit corner lots, slopes and three climates. The main gaps are landmarks and civic buildings.

## What SimCity 4 did

| Fact | Value | Source |
|---|---|---|
| Method | Detailed 3ds Max models rendered to images, projected on "simple geometry (often not much more than boxes)" | [Quigley, via BeyondSims](https://beyondsims.com/2009/05/impostering-in-simsville/) |
| Camera | Orthographic, turned 22.5° off the street grid. Tilt from vertical is 45° at the two closest zooms, then 50°, 55°, 60° | [BAT4Blender source](https://github.com/memo33/BAT4Blender) |
| Scale | A 16 m cell spans 146, 73, 32, 16 and 8 pixels, nearest to farthest. That is 7 pixels per metre at the closest | BAT4Blender source |
| Sun | Fixed to the camera, from the left at about 44° high, so the wide left face is lit and the right face is shaded | BAT4Blender source |
| Night | Windows rendered to their own mask; scene tinted blue; windows and hand-placed lamps added on top | [Quigley, via BeyondSims](https://beyondsims.com/2010/04/ocean-quigleys-project-blog-lighting-buildings-in-simcity-4/) |
| Dropped idea | Groups of windows switching on to show how full a building is. Cut for memory and disk space | Same post |

BAT4Blender is a fan tool that follows the settings of the older BAT4Max scripts, so those values are second-hand but in daily use. It is GPL-licensed: I used its numbers and copied no code. Quigley's own two blog posts and the Simtropolis and SC4 Devotion forums could not be read.

## Methods compared

| Method | Verdict | Basis |
|---|---|---|
| **Rules as code + 3D parts + baked light** | **Use** | Tested here |
| Facade image on a box | Reject for close zooms. Reads as wallpaper: no cornice, no window depth | Imitated here, see `relief.png` |
| Hand-made modules in Blender, assembled by rules | Good fallback for landmarks | Not tested. Needs an artist's eye per module |
| Wave function collapse (tiles that must match neighbors) | Poor main fit. Needs a fixed grid, and matching neighbors doesn't give a base, middle and top | [Tartu thesis](https://dspace.ut.ee/bitstreams/cc247731-134e-45f4-81c3-a3a115b37fc3/download). Not tested |
| AI image generation | Reject for the main route. Pro-DG outputs a facade picture, not geometry, and takes minutes per edit on an RTX 3090. Four views, five zooms and every decay state would all have to agree | [Pro-DG](https://arxiv.org/abs/2504.01571). Not tested |
| AI text to 3D building | Watch. ProxyBuild still places parts from a library by rule | [ProxyBuild](https://arxiv.org/abs/2609.23386). Not tested |
| AI agents writing the rules | Use, with visual review. A 2026 benchmark found models "frequently produce disconnected parts" | [3DCodeBench](https://arxiv.org/abs/2606.01057), and this experiment |

The rule approach descends from [Müller and others, 2006](https://dl.acm.org/doi/10.1145/1141911.1141931): start with a mass, split walls into floors and bays, fill the openings.

## What makes it look right

Ingredients were added one at a time to three streets and compared with six daytime screenshots from SimCity 4's Steam page, on nine colour, contrast and detail measures. Lower is closer. Real screenshots score 0.67 to 1.71 against each other, so **anything under about 1.7 is inside the real spread**.

| Added | Distance |
|---|---|
| Plain boxes | 3.86 |
| Modelled parts | 2.96 |
| Sun shadows | 2.14 |
| **Sky light and one bounce** | **0.69** |
| Surface patterns | 0.72 |
| Weathering | 1.06 |
| Final colour grade | 0.88 |

Measured again with the new walk-ups, the last row is 0.90.

- **Soft light from the sky matters most.** It darkens recesses and grounds the building. Without it, good models look like toys.
- **After that the score stops helping.** The last four rows are too close to rank, and the score can't see taste. One grade scored better (0.71) while turning shadows olive. Use it as an alarm and judge by eye.
- **My first grade was wrong.** I assumed golden sun, blue shadow and strong sharpening. It scored 1.82, worse than no grade. SimCity 4's sunlit surfaces are close to neutral, and its warmth comes from materials.
- **Flat roofs need a rim.** A flat top with no raised edge loses its depth, so every one now has a curb. Gables were given trim boards and gutters too, but you preferred them plain, so those were removed.
- **Size parts by pixels.** Nothing meant to be seen should be thinner than 0.15 m, which is one pixel. Real window frames and brick courses vanish, so both are drawn oversized.

## Age is not decay

**Proposed.** One dial used to cover both, so an old building could only look worse. There are now two: **years standing** adds layers, and **neglect** takes things away.

![Years against neglect](../../experiments/buildings/out/years.png)

Columns: new, old and cared for, young but abandoned, old and abandoned, old and collapsing.

| | Years add | Neglect takes away |
|---|---|---|
| Walls | Mellowed colour, odd replacement bricks, repairs that don't match, iron tie plates | Peeling, streaks, soot |
| Openings | Bricked-up windows, some modern frames, air conditioners | Boards, dark rooms |
| Roofs | Patches in different tones, mossy slates, aerials, sheds, ducts | Lost shingles, stains |
| Trim | Parapets, caps and cornices go grey, faster than anything else | Streaks, missing pieces |
| Planting | Full-grown trees, thick clipped hedges, climbers that stop at the windows | The same climbers close over the windows and reach the roof |
| Street | One modern sign among old shopfronts | Closed shops, weeds, dry grass |

The same walk-up streets in 1980, all kept up, each as old as its style:

![Walk-ups in 1980](../../experiments/buildings/out/walkups-1980.png)

- **It ties to the simulation.** Years come from the building's own construction date, so a street shows its history. Neglect can come from missing upkeep money.
- **Repair doesn't make a building new.** Lower the neglect and the years stay.
- **Trees follow dates too.** Each block's street trees are one kind, planted in one year. About a fifth have died, and some gaps hold saplings. Yard trees suit the style: palms for Spanish, conifers for Tudor. Street trees stop at about 10 m so they don't hide the fronts.
- **Walk-ups, houses and rowhouses get the additions.** Houses gain back extensions, aerials and full-grown garden trees. In a row, each household changes its own unit: one paints the brick, another closes in the porch. Other kits get the aged surfaces only.

## Neglect may break a building, never redraw it

**Proposed.** Neglect used to leave the shape alone. That rule was there to stop buildings turning into different ones as they decayed, not for speed. The new rule: damage may remove or bend what is there, but nothing is rolled again.

![Stages of ruin](../../experiments/buildings/out/ruin.png)

Columns: worn, abandoned, then three stages of ruin. Cornices drop pieces, pitched roofs sag and shed shingles, flat roofs open to the joists, and a corner falls to show floors and painted rooms, with rubble below.

![Walk-ups in 2000](../../experiments/buildings/out/walkups-2000.png)

The same streets in 2000, with nearly half the buildings abandoned at different stages.

- **One pass covers every kit.** `ruin.mjs` works on the finished 3D building, so no kit needs its own damage rules.
- **Damage only grows.** Anything missing at one stage is still missing at the next. `run.mjs damage` checks this on 100 buildings, and that the same building always breaks the same way.
- **The cost comes only when the stage changes.** A fully collapsed walk-up takes about 26 ms to build and 22 ms to bake, against 2 and 10 when new. A tower takes about 43 and 44. Drawing the finished sprite costs the same as before.

### All the way to nothing

![A Tudor walk-up left empty](../../experiments/buildings/out/empty-walkup.png)

Empty for 0, 3, 8, 14 and 20 years, then 28, 38, 55, 80 and 120, about twice as fast as the first version. Roofs and floors go first, then walls from the top down, corners last. Rubble swells, settles and turns green, and trees arrive one at a time.

A tower comes down floor by floor instead: `out/empty-office.png`. A mill keeps its chimney longest: `out/empty-factory.png`.

![The walk-up streets in 2080](../../experiments/buildings/out/walkups-2080.png)

- **One number can drive it all.** `emptied(years, toughness)` sets neglect, boards and ruin from the years since the last tenant left. A timber house is a shell after about 18 years and green ground after about 70. Brick walk-ups take about 28 and 110, steel towers about 45 and 180. The rates are guesses.
- **It is continuous, not a set of stages.** Every board, shingle, stain, hole and stretch of wall has a fixed place and its own breaking point. Raising the number adds the next one.
- **The game chooses when to redraw.** A sprite only changes when it is baked again, so the game can re-bake when enough has changed. Half-fallen, that costs about 50 to 145 ms for most buildings and 220 ms for a tower.
- **Damage doesn't need procedural buildings.** It works on the finished 3D shape, so a hand-made model would also work if it had simple blocks marking its bulk. It could not work on a finished picture.

### Water stains, graffiti and rubbish

![Stains by neglect](../../experiments/buildings/out/stains.png)

- **Stains hang from leaks.** Each wall knows where its own roof edge is. Black drips start at fixed weak spots there, taper downward and lengthen with neglect. The old even darkening is weaker, so walls between leaks stay clean.
- **Graffiti needs a reachable flat spot.** Tags, bubble letters and large pieces go on blank or boarded walls near the ground, with a few near the roof. No readable words. It starts around 1970, fades with ruin, and creepers cover it. Kept-up buildings show a few painted-over patches.
- **Graffiti and rubbish both mean "people are still around".** Each neglected building looks at how many lots within 60 m are lived in, closer ones counting more. Many neighbours means tags, and bags, mattresses and boards on its flat roofs and in the yard. None means a bare roof and few tags.

| Half the area still lived in | Everyone gone |
|---|---|
| ![Rubbish on roofs](../../experiments/buildings/out/near-near-close.png) | ![Bare roofs](../../experiments/buildings/out/near-alone-close.png) |

- **The game must remember the marks.** The test only knows who lives nearby today, so rubbish would vanish if the neighbours left later. The game should keep a running total for each building that grows while people are near and drops only when someone cleans up.

## Decay, snow and night

![States](../../experiments/buildings/out/states.png)

The same two buildings: new, worn, abandoned, burned, snowed in. This supports step 5 of the pipeline in [06](06-eras-and-art.md).

- **Decay needs its own random numbers.** At first, boarding a window moved the chimneys, because both drew from one stream. `run.mjs stable` now checks 120 buildings triangle by triangle. Putting the bug back makes 85 of them fail.
- **Time of day is nearly free.** Sun, sky, lamps and windows are stored separately, so one bake gives day, dusk and night.
- **Quigley's dropped idea works.** Each pane has a number, so a building can light in proportion to its occupants. Compare `night.png` and `night-low.png`: this is the "gaps appearing" night of Act II.

Collapse, rubble and overgrowth are covered above. Still missing: barricades, scaffolding, construction and cleared lots.

## Costs: pictures or live 3D?

The first baker traced light on the processor and took 250 to 720 ms per building. Two graphics card versions replace it. Both start from the same 3D building and the same surface formulas.

- **Sprites.** Light each building once from 64 sky directions, then keep a flat picture with sunlight, sky light, reflection, surface direction and depth.
- **Live 3D.** Store sky light in a small grid around each building, then draw the real triangles every frame.

![Close-up](../../experiments/buildings/out/gpu-closeup.png)

Top left is the slow reference, top right sprites, bottom left live 3D at double resolution, bottom right live 3D with 4x edge smoothing. Against the reference, the street averages 8.7, 7.8 and 8.5 out of 255.

Measured in Chrome on the development laptop's built-in graphics (Adreno X1-45), at 1920 × 1080:

| | Closest zoom, 98 buildings | Next zoom out, 319 buildings |
|---|---|---|
| **Sprites: one frame** | **6 to 8 ms** | **10 to 21 ms** |
| Live 3D: one frame, edge smoothing | 49 ms | 118 ms |
| Live 3D: one frame, double resolution | 66 ms | 133 ms |
| Sprites: re-bake those buildings after a quarter turn | 1.6 s | 2.9 s |
| Live 3D: extra baking after a quarter turn | none | none |
| Memory: sprites, one rotation | 216 MB | 172 MB |
| Memory: live 3D, any rotation | 300 MB | 835 MB |

**Sprites with four fixed camera angles (Settled 28 December 2026, your decision).** A smooth 60 frames a second allows 16.7 ms for everything, so live 3D as built fails on this laptop before the rest of the game is drawn. The sprite range is the spread between runs; I haven't explained it at the wider zoom. A new or changed building costs 13 to 33 ms, once.

The turn is the price. Ways to hide it, none tested: bake the other rotations while the player is idle, bake from the middle of the screen outward, or show a brief transition.

Limits of this test:

- One weak graphics chip. A desktop card will be faster at both, and might make live 3D practical.
- Turn times cover the buildings already in view, not the ground or buildings that newly appear.
- Sprite memory is uncompressed. Live memory assumes no building is ever repeated.
- Lamps and lit windows at night exist only in the slow version so far.
- First use costs about 2.5 to 4 seconds while the browser prepares the drawing programs. A real game would do that while loading.

### Tree and lamp shadows on sprites

![Before and after](../../experiments/buildings/out/gpu-tree-shadows.png)

Sprites first missed these because only simple building boxes cast shadows in the street. Trees, lamps and cars now cast too (right). This added 1 to 4 ms when the shadow map was redrawn every frame. Reusing the map until something changes made the extra cost too small to measure.

### How much faster could live 3D get?

Same scenes, each row adding to the one before:

| | Closest zoom | Next zoom out |
|---|---|---|
| Live 3D with edge smoothing | 49 ms | 117 ms |
| Reuse the shadow map | 43 ms | 99 ms |
| Store surfaces as textures (estimate) | 24 ms | 59 ms |
| Simpler models | 14 ms | 28 ms |

So 2 to 4 times faster is plausible. The texture row is optimistic: it was timed with flat colours, not real texture reads. The model row drops thin parts, which visibly removes window bars, lamp posts and the glass tower's vertical lines at both zooms. Those would have to be painted into the textures.

![Full and simpler models](../../experiments/buildings/out/gpu-slim.png)

Left is full detail, right is simpler. Top is the closest zoom, bottom the next one out.

### Any camera angle

Live 3D works at any angle with no new baking, because its stored sky light belongs to the building, not the camera. This view is turned 36°:

![Turned 36 degrees](../../experiments/buildings/out/gpu-anyangle.png)

- **The sun needs a decision.** SimCity 4's sun turns with the camera, so the faces you see are always lit the same way. With free rotation, that makes shadows sweep across the city as you turn. A sun fixed to the city avoids that, but some angles show mostly shaded walls.
- **Shimmer is untested.** Bricks and window bars may flicker while the camera moves. Only still frames were checked.
- **A mix is possible, untested.** Draw live 3D during the turn, then switch to sprites at rest. It needs both sets of data, and resting at a new angle still costs a re-bake.

**A driver trap.** On this chip, drawing straight after a bake used an old shadow map for one frame. Sending the bake off first (`gl.flush`) fixes it, and `gpu-run.mjs check` now guards both methods.

## Assembling sprites

42 sprites baked alone were placed into a street by depth and compared with rendering the whole street at once (`sprites.png`: whole, no shared shadows, shared shadows).

| | Average error, out of 255 |
|---|---|
| No shadows between buildings | 19.8 |
| Shadows cast by simple boxes | 10.6 |

Simple boxes are enough for shadows between buildings. What remains is mostly the missing soft darkening between close neighbors, which an extra coarse pass could add. Sprites need colour, light, normal, depth and window layers, not just a picture. The graphics card version adds that coarse pass.

## Variety: the walk-up test

The test: 30 walk-up apartments in a row that don't look repeated. The first version failed. Nearly all were the same full-lot box with the same shopfronts, and about half shared one mansard roof.

| Before | After |
|---|---|
| ![Before](../../experiments/buildings/out/row-walkup-before.png) | ![After](../../experiments/buildings/out/row-walkup.png) |

![A neighbourhood of only walk-ups](../../experiments/buildings/out/walkups.png)

The kit now has nine styles from about 1890 to 1975: tenement, Romanesque, Parisian, Georgian, Spanish, Tudor, timber triple-decker, deco and postwar. A style only sets the odds for separate choices: footprint, roofline, front, ground floor, windows and what people do on the roof.

- **Outline beats decoration.** Courtyards, side gaps, front yards, two narrow buildings on one lot, and pitched against flat roofs did most of the work.
- **Siblings remain.** Two plain postwar blocks still look related, though not identical.
- **A number to catch repeats.** `gpu-run.mjs row` compares every pair in blurred 2 m blocks and saves the closest pairs to look at. In the first 30, the closest pair went from 17.8 to 25.0 apart, and the typical nearest match from 28.0 to 33.4. The scale is my own, so use it to find pairs, not to pass or fail.
- **Cost of a kit.** About 230 dense lines, against about 20 before. Much of it is reusable: angled walls, bays, turrets, balconies, shaped parapets, porches and roof life. Baking stays near 10 ms, with about 9,000 triangles for a typical building.
- **New check.** `run.mjs fits` builds 400 walk-ups and fails if geometry is broken or crosses into a neighbour's lot. The ageing check now covers 120 walk-ups.

## Variety: houses and rowhouses

| | Before | After |
|---|---|---|
| Houses | ![Before](../../experiments/buildings/out/row-house-before.png) | ![After](../../experiments/buildings/out/row-house.png) |
| Rowhouses | ![Before](../../experiments/buildings/out/row-rowhouses-before.png) | ![After](../../experiments/buildings/out/row-rowhouses.png) |

- **Eleven house styles, about 1875 to 1975:** farmhouse, Queen Anne, Second Empire, foursquare, bungalow, Tudor, colonial, Spanish, Cape, ranch and mid-century modern. Gardens vary too: drives, garages, fences, vegetable patches, swings, pools.
- **Eight rowhouse styles, about 1845 to 1975:** brownstone, marble-step brick, Federal, painted ladies, bowfront, porchfront, Tudor and townhouses with garages. The builder decides the row once. Doors, colours and roofs then vary by unit.
- **The repeat score:** the typical nearest match went from 21.0 to 26.7 for 36 houses and from 15.4 to 26.2 for 18 rows. The closest pair went from 14.6 to 19.8 and from 6.9 to 16.8.
- **Cost:** about 10,000 triangles for a house and 13,000 for a row when new, close to the walk-ups.

![Houses and rowhouses in 1985](../../experiments/buildings/out/homes-kept.png)

![The same streets in 2005, some empty for up to 32 years](../../experiments/buildings/out/homes-mixed.png)

![The same streets in 2060, all empty](../../experiments/buildings/out/homes-gone.png)

## Variety: shops, offices, towers and factories

| | Styles | Dates | Typical nearest match | Closest pair |
|---|---|---|---|---|
| Shops | 13: false front, main street, taxpayer row, bank, cinema, arcade, car showroom, streamline, diner, filling station, strip mall, supermarket, burger stand | 1870 to 1984 | 21.8 → 32.1 | 18.5 → 18.5 |
| Offices | 8: Chicago, classical, Beaux-Arts, Gothic, Romanesque, loft, hotel, palazzo | 1885 to 1931 | 23.2 → 30.2 | 14.7 → 24.9 |
| Deco towers | 8: setback, brick step, spire, copper hat, slab, civic, twin tops, streamline | 1922 to 1948 | 19.6 → 33.8 | 16.3 → 13.9 |
| Modern towers | 9: glass curtain, ribbon, podium, piers, brutalist, drum, mirror, postmodern, campus | 1949 to 1996 | 20.4 → 36.7 | 13.7 → 22.2 |
| Factories | 12: mill, sawtooth, daylight, brewery, power station, foundry, warehouse, silos, chemical, tilt-up, lumber yard, gasworks | 1868 to 1990 | 12.7 → 34.8 | 9.2 → 18.8 |

Scores are the same repeat test as before, on the first 18 buildings (24 for shops). Contact sheets are `out/row-<kit>.png` and `row-<kit>-before.png`; every style is in `out/styles-<kit>.png`.

![Factory styles](../../experiments/buildings/out/styles-factory.png)

![An industrial district in 1985](../../experiments/buildings/out/blocks-works-kept.png)

- **Building date now picks the style (Proposed).** Give a lot a construction year and it draws from styles of that time. The two streets below use the same rules and the same seed, and differ only in the year. This could let a region show its own history without anyone choosing styles. Every kit now does this; see the next section.
- **Same dials, same rules.** Neglect, ruin, stains, graffiti and rubbish all work here. Making neglect leave the shape alone took a fix: boarding a window used to remove its sill, arch and air conditioner.
- **Cheaper than before.** A new window grid uses about a sixth of the triangles. A typical office fell from about 57,600 triangles to 11,000, and a deco tower from 50,100 to 14,300. Modern towers rose from 8,900 to 19,000. Factories stay near 3,000. Sprites bake in 16 to 28 ms.
- **Landmark shapes wear out fast.** The closest deco pair is two twin-topped towers. Spires and twin tops are now rarer, but a city should probably also cap how many it has.

| Built 1895 | Built 1958 |
|---|---|
| ![1895](../../experiments/buildings/out/blocks-main-1895.png) | ![1958](../../experiments/buildings/out/blocks-main-1958.png) |

![Downtown in 2005, some of it empty](../../experiments/buildings/out/blocks-centre-mixed.png)

![Downtown in 2080, all empty](../../experiments/buildings/out/blocks-centre-gone.png)

## Construction year

A lot can carry two dates: the year it was built, which never changes, and today's year, which moves. The first picks the style. The gap between them sets how old the building looks. All eight kits do this.

| 1905 | 1925 |
|---|---|
| ![1905](../../experiments/buildings/out/grow-1905.png) | ![1925](../../experiments/buildings/out/grow-1925.png) |
| **1950** | **1980** |
| ![1950](../../experiments/buildings/out/grow-1950.png) | ![1980](../../experiments/buildings/out/grow-1980.png) |

One town, one seed. Lots were given construction years that rise with distance from the middle; only the calendar moves between pictures.

- **Styles come in and go out.** Each is rarer near the start and end of its dates. If nothing fits the year, the nearest style is used.
- **Kind follows date too.** A lot no longer gets a glass tower in 1910.
- **A few things keep to their time.** No cars before 1912, no air conditioners before 1950, no television aerials before 1948.
- **New check.** `run.mjs eras` builds every kit for each five years from 1870 to 1995. It fails if a style is out of its time, changes as years pass, or never fits a city lot. It caught four factory styles that a wrong size limit had shut out.
- **Buildings are never replaced yet.** The 1905 centre is still there in 1980. A real downtown would have rebuilt some lots.

How many styles each decade can draw on:

| Built in | House | Rowhouse | Walk-up | Shop | Office | Deco | Modern | Factory |
|---|---|---|---|---|---|---|---|---|
| 1900s | 4 | 5 | 4 | 4 | 8 | 0 | 0 | 10 |
| 1920s | 6 | 2 | 5 | 6 | 5 | 6 | 0 | 9 |
| 1940s | 3 | 0 | 1 | 5 | 0 | 3 | 1 | 6 |
| 1960s | 2 | 1 | 1 | 5 | 0 | 0 | 7 | 3 |
| 1980s | 0 | 0 | 0 | 2 | 0 | 0 | 4 | 2 |

Holding everything to one date costs some variety. The typical nearest match falls from 34.4 to 28.9 for 1965 walk-ups, which have one style, and from 27.1 to 24.0 for 1965 houses, which have two.

## Would it scale to a whole V1?

You asked what happens if today's patterns are about 5% of V1. That would be about 1,560 styles.

**The styles themselves scale easily.** I loaded 20 copies of every kit to stand in for them:

| | Today | 20 times as many |
|---|---|---|
| Styles | 78 | 1,560 |
| Code for them | 0.23 MB | 4.6 MB |
| Extra loading time | | 0.13 s |
| Extra memory | | 19 MB |
| Cost to draw a frame | same | same, because only buildings in view matter |

**Zooming out is the real limit, with or without more styles.** A building costs at least 6 ms to bake however small it is on screen, plus about 2 ms to generate. If the land in view is fully built up at the density of the test city, at 1920 × 1080:

| Zoom | Buildings in view | Time to bake them all | Sprite memory |
|---|---|---|---|
| 5, closest | 98 | 2 s | 320 MB |
| 4 | 319 | 4 s | 270 MB |
| 3 | about 1,800 | 17 s | 320 MB |
| 2 | about 8,100 | 70 s | 400 MB |
| 1, farthest | about 38,000 | 5 minutes | 570 MB |

Costs per building were measured on this laptop at every zoom. Counts for zooms 1 to 3 are scaled up from the measured count at zoom 4. These are the numbers for baking buildings one at a time. Baking land in patches, below, removes the problem.

### Whole-block baking at the far zooms

**It works. Tested 28 December 2026.** A patch of 2 × 2 blocks is baked as one picture, about 40 buildings at once. Six background workers build the models and the graphics card bakes each patch as it arrives. Real runs, filling a 1920 × 1080 screen from nothing:

| Zoom | Blocks in view | One building at a time (estimate) | In patches (measured) | Middle quarter ready | Reload saved pictures | Sprite memory |
|---|---|---|---|---|---|---|
| 3 | 280 | 17 s | 4.1 s | 1.9 s | 0.35 s | 111 MB |
| 2 | 1,028 | 70 s | 6.0 s | 2.3 s | 0.54 s | 99 MB |
| 1, farthest | 4,244 | 5 minutes | 17.9 s | 5.5 s | 2.1 s | 100 MB |

- **One building changes:** its patch is ready in 0.13 to 0.18 s. If a tall building's shadow moved, redoing the eight patches around it as well takes 0.3 to 0.5 s.
- **Saved pictures come back identical.** The reload time covers unpacking and sending to the graphics card, not reading the drive.
- **Drawing a frame** takes 3 to 6 ms at zooms 3 and 2, and 15 ms at zoom 1, where there are 1,061 patches. Patches of 4 × 4 blocks cut that to 6 ms, but then one change takes 0.6 s.

**Far models are simplified.** Small trim is left out and trees get fewer, larger leaves. Average difference from baking the whole view in one go at full detail, out of 255: 3.2 at zoom 3, 4.6 at zoom 2, 6.8 at zoom 1. Cutting into patches accounts for 2 to 3 of that.

**A narrow strip of wall is not trim.** My first version dropped anything under 1 m wide, which removed the piers between windows. Towers went black or blank white. Narrow pieces on a wall now keep their front face, and the cut-off is 0.15, 0.25 and 0.5 m at zooms 3, 2 and 1.

**What it doesn't solve:**

- **Building the models is now the main cost,** at 20 to 30 ms a block with six workers busy. Zoom 1 is still slow the first time. Showing zoom 2's pictures shrunk while zoom 1 bakes might hide it, but the camera tilts differ, so it would only be a stand-in. Untested.
- **Each bake holds up the screen** for about 12 ms at zoom 1, 20 ms at zoom 2 and 49 ms at zoom 3. Zoom 3 needs its bakes spread over several frames. The first bakes also set aside graphics memory, up to 0.5 s, which belongs on the loading screen.
- **Turning the camera** means other pictures: a full bake the first time, a reload after that.
- **Disk space.** All three zooms take about 80 KB a block for one camera angle, so 10,000 blocks at all four angles would be about 3.3 GB. That is with zip-style compression. You called it impractical, and it isn't needed: see [Saving pictures](#saving-pictures).
- **Not included:** neglected or ruined buildings, night lights, moving traffic, hills, and picking a building by clicking on the picture. Moving traffic has been tested since, [below](#things-that-move). This was one laptop, and land built up edge to edge, which is the worst case.

**Proposed:** use patches at zooms 1 to 3 and separate buildings at 4 and 5. Cut patches as fixed squares of the map, not as city blocks. That is now tested, below.

**Taste is the other limit.** Six examples of each of 1,560 styles is about 390 contact sheets like the ones above. Tests can't judge them.

**V1 probably needs far fewer (Proposed).** A style lasts about 27 years on average, so a kind of building needs about 12 styles to offer four at any time from 1900 to 1980. With about 20 kinds of building that is roughly 240 styles, plus landmarks. Today's 78 would be about a third of the way there, but unevenly: strong before 1930, thin after 1945, and nothing civic. The count of 20 kinds is my guess. [07](07-prototypes-and-scope.md) is smaller still, at 12 kits and 15 landmarks.

More styles are also the slowest way to add variety. These multiply what already exists: corner versions, odd-shaped lots, rich and poor versions, local materials, a company's own look, and a rule that neighbours shouldn't match.

## Corner and odd-shaped lots

**Proposed. Rebuilt 28 December 2026** after you found the stretching too bad. The first version bent a finished building to fill any lot, however sharp. Now the lots are cut to suit buildings, and nothing is squeezed.

![Corner buildings, rows and hillside backs](../../experiments/buildings/out/land-corners.png)

**The land is divided corners first** (`parcels.mjs`):

- **Every street corner gets its own lot,** and the rows run between them. Side fences stand square to the street.
- **Corners sharper than 64° lose their tip.** It becomes a small green, and one building faces it.
- **Back fences that meet at a sharp angle are cut off** where the tip is 5 m wide.
- **Steep or curved streets get narrower lots,** so a row steps downhill instead of tilting.

**Buildings then take one of four shapes** (`lots.mjs`): a plain straight building, a gentle curve made of short flat fronts, an L with a proper corner, or a rectangle. An L is only used where the corner is between 83° and 152°. Land that doesn't fit stays yard.

| Tested on 12 plans, three sites | Planner's own lots | New lots |
|---|---|---|
| Lots | 2,387 | 4,562 |
| With an angle under 60° | 180 | 0 |
| With an angle under 45° | 49 | 0 |

No crashes and no broken shapes. Seven buildings reach more than 1.2 m over a neighbour's fence, 2.5 m at worst.

**Limits:**

- **These lots are separate from the planner's** ([20](20-planning-engine.md)). They use its streets and blocks but redraw its lots. If you like them, the planner should adopt this cutting method, so the game has one set of lots.
- **Some lots stay empty:** 27 of 273 in the hill town below. They show as rough ground.

## Uneven ground

**Proposed. Added 28 December 2026.** Buildings floated because the planner levels a simple rectangle for each lot, and the new buildings don't match those rectangles.

![Backs of buildings on a slope](../../experiments/buildings/out/land-hillside.png)

- **Each building takes its floor level from the pavement at its front.**
- **The ground meets the walls.** It forms a gentle bank round each building and may not rise above the floor.
- **Where the ground falls away, a stone or brick foundation shows.** Tall ones get basement windows.
- **Yards follow the slope.** Paths, fences, trees and cars sit on the ground, and sheds stay upright.
- **Raised streets no longer end in cliffs.** The change in level fades out across the block.

**Limits:** on the steepest streets a corner building can show 4 to 6 m of blank foundation, and its doors have no steps down to the pavement. That needs a proper hillside entrance or a lower shop floor. A sprite now also depends on the slope under it, so hillside buildings can't share pictures.

## Ground and plants

**Proposed. Added 28 December 2026** (`biome.mjs`). The colour of the ground and the plants on it come from the same rules, so they always agree.

![Mild and wet](../../experiments/buildings/out/land-temperate.png)

![Hot, dry summers](../../experiments/buildings/out/land-dry.png)

![Cool uplands](../../experiments/buildings/out/land-north.png)

**Climate sets the palette and the species.** There are three so far: mild and wet, hot and dry, and cool uplands.

**Small habitats come from the land itself:** closeness to water, dampness, steepness, which way the slope faces and how wooded it is.

- Stream banks have pebbles, reeds and willows, and hollows are damp.
- Slopes facing the sun dry out, and steep ones show rock and boulders.
- Elsewhere there is meadow with flower patches, scrub, or woodland with ferns and logs.
- Bare soil shows round the edge of town.

**Town ground has uses too:** lawn, vegetable rows, rough grass, planted beds, bare earth, gravel, stone, paving and parking. Shops tend towards paving and homes towards gardens. Larger open middles stay natural.

**Edges now blend.** You found the change from building, lot or road to ground too sharp. Paths, drives and paved yards were flat slabs laid on top of the ground, so they ended in a hard line and broke up on slopes. They are now painted into the ground, where one use can fray into the next. Kerbs stay crisp, but grass creeps over the back of the pavement, and a strip of soil and weeds runs along walls and fences.

![Before and after, enlarged three times](../../experiments/buildings/out/land-edges.png)

**Why it matters for the game:** these maps are the ones a simulation would want anyway. Pollution, drought or a new park could change the ground by changing its inputs. Nothing is connected yet.

**Limits:**

- Yards built into the older building styles ignore climate, so a palm can turn up in a mild town.
- There are no seasons, farmland, coast or marsh pools of any size.
- Rock outcrops still end sharply where the slope breaks. Scattering their edges only made the ground look speckled.

## The ground on the graphics card

**Proposed. Added 28 December 2026** (`ground-gl.mjs`, `land-page.mjs`). The whole town, with slopes, plants, soft edges and all three climates, now draws on the graphics card at all five zooms. The pictures above come from it.

![The hill town at zoom 3](../../experiments/buildings/out/gpu-land3.png)

- **Close up (zooms 5 and 4),** each map square of ground is one picture with its plants, and each building is another.
- **Further out (zooms 3 to 1),** one picture per square holds everything.
- **Each picture remembers depth,** so buildings, trees and slopes hide each other correctly in any order.

The ground's maps add 17 MB for a 760 × 640 m town. At 240,000 test points, the two versions of the ground painter differ by over 1% at about 250. Moving cars aren't joined up with this town yet.

## Keeping frames smooth and memory small

The measurements here describe the first implementation. [Rendering a district](27-rendering-a-district.md) covers the revised baker, city indexes, shader costs and current limits.

**Proposed. Added 28 December 2026** (`store.mjs`, `town-gl.mjs`). The first version froze for up to a fifth of a second when a square of ground was baked, and its pictures were too big.

![Full HD at zoom 5, caught while scrolling](../../experiments/buildings/out/land-fullhd.png)

**Baking now happens in small steps.** Each frame does up to 9 ms of baking, less if the rest of the frame is slow. The baker measures what each kind of step costs on the player's own machine. The old picture stays up until every picture a change touches is ready, then they all swap at once.

**Only what changed is redone.** A new building redraws itself, the neighbours its shadow or shade reaches, and that part of the ground.

**Scrolling shows drafts first.** Land about to come into view gets a quick version without soft shading, and is redone properly moments later. The nearest land goes first.

**Pictures are cut into 32-pixel tiles** in one shared store, and empty tiles aren't kept. A pixel takes 8 bytes instead of 16. When the store is full, the land farthest from the screen is dropped.

| Zoom | View | Bake the whole view | A new building appears after | Longest frame while it bakes | Scrolling at 480 pixels a second: frames over 16.7 ms | Pictures in view | Store, with spare land around the view |
|---|---|---|---|---|---|---|---|
| 5 | 1920 × 1080 | 2.3 s | 0.4 to 1.1 s | 16 ms | 1 of 271, longest 17 ms | 70 MB | 101 MB |
| 5 | 1100 × 700 | 1.0 s | 0.5 to 0.7 s | 12 ms | 1 of 271, longest 18 ms | 34 MB | 59 MB |
| 4 | 1300 × 760 | 2.0 s | 0.4 to 0.6 s | 17 ms | 1 of 271, longest 18 ms | 37 MB | 67 MB |
| 3 | 1300 × 760 | 1.5 s | 0.1 to 0.6 s | 13 ms | none | 21 MB | 50 MB |
| 2 | 900 × 560 | 0.7 s | 0.1 to 0.4 s | 15 ms | none | 12 MB | 42 MB |
| 1 | 900 × 560 | 0.7 s | 0.3 s | 11 ms | none | 12 MB | 42 MB |

The two times for a new building are a small one and the tallest nearby. Frame times count all the work, with the card forced to finish each frame. At 1100 × 700 the same view took 115 MB before. No scroll at this speed showed a gap.

**The bake's own workspace was the larger waste.** Close up, one set of its textures took 336 MB. It is now a fixed 94 to 111 MB, plus up to about 35 MB for finished pictures waiting to be stored. Ground is sampled 4 times a pixel instead of 9 close up, and I can't see the difference.

**The picture is as good as before.** Difference from the slow renderer is 6.2 out of 255 at zoom 5 (6.0 before), 7.1 at zoom 4 and 8.1 at zoom 3. After a building is removed and put back, at most 51 pixels in the view differ visibly from a fresh bake.

**Limits:**

- **Very fast scrolling at full HD can outrun it.** At 960 pixels a second, 2 of 13 checks found gaps, the worst 3% of the screen.
- **Building models are the next memory problem.** The 257 buildings here take most of 180 MB as triangles. A real city can't keep them all, so they should be made when a picture needs them and then dropped.
- **The test skips making the model.** That takes up to tens of milliseconds and must run in the background, as the far-zoom test already did.
- **Changing zoom or angle** still means baking the whole view, 1 to 2 s. Drafts of it take 0.3 to 0.9 s.
- **Plants shift if a different area of land is loaded.** Each plant should depend only on where it stands.
- **The first start** still waits 2 to 5 s for the graphics driver.
- **One laptop only.** Nothing has run on another graphics card.

### Are pictures tied to city blocks?

**No.** The 2 × 2 blocks in the far-zoom test were only a handy size. Here a planned town with curving streets is cut into 128 m squares that ignore streets altogether. In that test, 103 of 220 buildings stood on lots that cross a square's edge. With the new lots it is 114 of 367.

![The town at zoom 3, assembled from map squares](../../experiments/buildings/out/gpu-squares3-patches.png)

| Zoom | Bake the whole town | Difference from one big picture, out of 255 |
|---|---|---|
| 3 | 0.67 s | 2.7 |
| 2 | 0.39 s | 3.3 |
| 1 | 0.36 s | 4.3 |

The bake times leave out building the models. Two rules make it work: the ground is drawn before any building, and each building belongs whole to the square its lot's middle stands in. The game therefore only has to know which squares changed. Streets can take any shape.

## Saving pictures

**3.3 GB was the wrong plan.** It assumed saving every zoom at every angle for a full 10,000-block region, losslessly. Pictures also go stale as buildings age and change. The rules and seeds can redraw any picture, so nothing has to be saved.

KB for each block, one camera angle, averaged over eight 2 × 2 patches:

| | Zoom 3 | Zoom 2 | Zoom 1 | Difference out of 255 |
|---|---|---|---|---|
| Uncompressed | 440 | 108 | 27 | 0 |
| Zip, as in the 3.3 GB figure | 69 | 19 | 5.5 | 0 |
| WebP, lossless | 63 | 16 | 4.2 | 0 |
| WebP, quality 90 | 12 | 3.7 | 1.2 | 5 |
| WebP, quality 75 | 6.8 | 2.1 | 0.75 | 9 |

**Proposed:** keep a capped cache of the pictures seen most recently, and never put it in the save file. At quality 90, zooms 1 and 2 at all four angles come to about 200 MB for 10,000 blocks. Zoom 3 is drawn again when needed, about 4 seconds for a full screen. A stale picture stays up until its replacement is ready. Whether a difference of 5 is noticeable needs your eye.

## Things that move

**Tested 28 December 2026: cars, buses and people are drawn live, as small 3D models, on top of the baked pictures.** Videos: [close](../../experiments/buildings/out/traffic5.webm), [wider](../../experiments/buildings/out/traffic4.webm), [planned town at zoom 3](../../experiments/buildings/out/town3.webm).

![Cars and people at a crossing](../../experiments/buildings/out/gpu-traffic5-close.png)

- **Close zooms:** each baked picture remembers how far away every pixel is, so a car passes behind a tree or a building correctly. Cars also darken in a building's shadow and cast their own.
- **Far zooms** store no distances. The order does the job: ground, then cars, then buildings.
- **Movers are cheap.** At 1280 × 720 and zoom 4, a frame took 1.5 ms with nothing moving, 2.2 ms with 602 movers and 5.5 ms with about 10,000. Working out where 602 movers go took 0.1 ms.
- **The still street is kept between frames.** It is put together again only when the camera moves or something changes, which took 4.9 ms.

**Rule:** if it moves all the time, draw it live. If it changes now and then, bake it again.

- **Live, untested:** smoke, flags, water, trams, cranes, swaying trees. Baked trees can't sway. Trees near the camera could be drawn live instead.
- **Neither:** window lights and street lamps at night should be a separate layer that is switched, not baked again. The close pictures don't have that layer yet.
- **Limits:** cars only go straight on in the street test, and pass through each other at junctions in the town. People stay on their block. Cars don't throw shadows onto buildings, or reflect.
- **Traffic is for show.** The number on a street should come from the simulation, but no one car needs to be a real trip. [01](01-vision.md) already says this isn't a traffic game.

## Fire and collapse

For the later test with distinct buildings and a shared update, see [Rendering a district](27-rendering-a-district.md#fire-and-collapse).

**Tested 28 December 2026 at zoom 5, full HD, on this laptop. It works, and the pictures don't need to store anything extra.** A 39 m loft burns, falls and is left as smoking rubble in the middle of a baked town. A 13 m walk-up and a 78 m tower went through the same rules without special handling.

![Burning, falling, dust, rubble](../../experiments/buildings/out/fire-day.png)

How it works:

- **Fire.** Smoke, flames and sparks are drawn live over the pictures and pass behind buildings correctly, because every picture stores depth. The building's own picture is baked again five times as it chars, and the last two open up its roof with the damage rules from [Age is not decay](#age-is-not-decay). Each new picture blends in over a second.
- **Firelight.** Up to 16 small lights shine on whatever is near. The direction a wall faces is worked out from the stored depth, which was the open question about the format. It looks right by day and at night, so surface direction stays out of the pictures.
- **Collapse.** The rubble, the ground without the old shadow and the neighbours are baked ahead and held back. Then the picture is swapped for the real model cut into about 1,000 pieces. Each piece starts out showing exactly what was baked, so the swap can't be seen, even with the smoke turned off.
- **Shadow.** The falling model casts its own shadow onto the pictures, so the shadow shrinks as the building comes down.
- **Afterwards** the rubble is an ordinary picture and costs nothing extra.

| Frame time in milliseconds, 16.7 is the limit | Typical | Slowest 1 in 20 | Worst |
|---|---|---|---|
| Town at rest | 5.6 | 7.1 | 7.8 |
| Fire, including rebaking | 10.4 | 13.2 | 21.7 |
| Collapse | 9.9 | 11.0 | 11.7 |
| Dust settling | 9.5 | 11.2 | 13.9 |
| Collapse drawn four times over | 14.4 | 15.9 | 18.7 |

- About 8 of 1,900 frames ran over, all while baking was starting. None were over 22 ms.
- A charred picture is ready in 0.15 to 0.2 seconds. The rubble with 29 other pictures takes about 2 seconds, so the game must know about a collapse 2 seconds ahead. A fire gives that warning. A sudden collapse would need its first seconds hidden or slowed.
- The damaged and rubble models take 10 to 50 ms each to make, up to 180 ms for the largest office. The test makes them beforehand. A game would do it on another processor core.
- Every graphics program has to be used once while loading. Before that was fixed, the first charring froze the picture for 3.7 seconds.

Not covered:

- **Only zoom 5 was tried.** At zooms 3 to 1 the plan is still a puff of dust and a swap.
- **"Four at once" means drawing one event four times.** Four buildings would also need four times the baking, which is spread out, so the pictures would arrive later. A disaster across a district is untested.
- **Fire doesn't spread**, and neighbours don't get sooty or damaged. Fire engines and water are not there either.
- **Falling pieces go through neighbours** instead of hitting them. Dust hides most of it.
- **Construction stages** were left out. They would use the same swapping of pictures.

## WebGPU

You are leaning towards WebGPU and agreed with the proposals below on 28 December 2026. **It is a sound choice, but it won't make baking faster by itself.** The heaviest step, 64 shadow passes added together, gives the same answers in both. Milliseconds on this laptop, in batches of ten:

| | WebGL2 now | WebGL2, one big shadow picture | WebGPU, one big shadow picture |
|---|---|---|---|
| House | 5.3 | 3.9 | 3.9 |
| Walk-up | 5.5 | 4.1 | 4.2 |
| Deco tower | 6.2 | 4.8 | 4.9 |

Putting all 64 shadow views in one big picture saves about 20 to 25% in either. The stepped town baker now groups 16 views at a time and keeps the previous lighting for the other pieces of a split picture.

**What WebGPU could add** is general computing on the graphics card, and a route to a native program through Dawn or wgpu. Building the models is now the main cost of a far zoom, and it could perhaps move to the graphics card. That is untested, and hard, because the rules are ordinary branching code.

**The catch is reach.** Chrome and Edge have it on Windows with Intel and AMD processors, on macOS and on recent Android. Safari 26 has it, and so does Firefox on Windows and Apple Silicon Macs. Linux is partial. **On Windows with ARM processors, like this laptop, Chrome still hides it behind a flag.** Source: [WebGPU implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status), as edited 2 October 2026.

**Proposed:**

1. Aim for WebGPU, but keep all drawing behind one small interface. Keep WebGL2 working until WebGPU runs here without a flag.
2. Keep the simulation and the building rules as plain code that knows nothing about graphics. They should run in workers and give the same answer on every machine.
3. Treat saved pictures as a small cache that can be thrown away, not as part of the game. Then disk space no longer decides between browser and desktop.
4. Don't let this choose the engine yet. [07](07-prototypes-and-scope.md) leaves that until the game is fun.

## Weak points

- **Time stops about 1996.** No kit has anything newer. Very early streets still get modern road markings, lamps and skylights.
- **After 1945 is thin.** One walk-up style, one rowhouse style, two houses. Rowhouses have none for the 1940s.
- **Roofs decide it.** At this angle a mid-rise is mostly roof. Give roofs as many rules as facades.
- **Missing kinds.** No schools, churches, hospitals, stations, town halls or landmarks. Very small lots limit which factories can appear.
- **Looking still finds most faults.** The score caught the bad first grade. Only looking caught the olive shadows, the ages that looked identical and the moving chimneys.

## Next, in order

1. **Done 28 December 2026:** graphics card baking tested against live 3D. You chose sprites and four angles.
2. **Settled 28 December 2026:** you approved the look, apart from bare flat roofs, which now have rims.
3. **Done 28 December 2026:** walk-ups pass 30 in a row by my eye. Yours decides.
4. **Done 28 December 2026:** houses and rowhouses got the same treatment. Your eye decides here too.
5. **Done 28 December 2026:** shops, offices, towers and factories. Your eye decides here too.
6. **Done 28 December 2026:** houses, rowhouses and walk-ups follow construction year.
7. **Done 28 December 2026:** whole-block baking at the far zooms. It works, so more styles are safe to add.
8. **Done 28 December 2026:** corner and odd-shaped lots, and map squares that ignore streets.
9. **Done 28 December 2026:** new lot cutting, buildings on slopes, and ground with climates and habitats. Your eye decides here too.
10. **Done 28 December 2026:** you approved the corners, rows and variety. Edges now blend, and this ground runs on the graphics card.
11. **Done 28 December 2026:** baking spread over frames, and pictures and workspace shrunk.
12. **Done 28 December 2026:** a building that burns and collapses. The picture format can stay as it is.
13. Suggested next: the decades after 1945, then civic buildings. Making and dropping building models on demand can wait until there is a real city to fill.

## Run it

```
cd experiments/buildings
node run.mjs street
```

Streets of one kind: `node run.mjs blocks 6 centre:mixed`, with `centre`, `main` or `works`, then `kept`, `mixed`, `gone` or a construction year. Every style of a kit: `node run.mjs styles 6 shops`. The growing town: `node run.mjs grow 6 1950`. Costs at each zoom: `node gpu-run.mjs zooms`. Far zooms, with the zoom as the number: `node gpu-run.mjs screen 2` fills a whole screen, `farlook 2` compares patches with one big bake, and `patches 2` times different patch sizes. A planned town: `node odd.mjs town north falk curvilinear 4 1500 900 out/town.png 430 330`. Kits on test shapes: `node odd.mjs shapes walkup,shops 11`, with `EMPTY=45` in front for years abandoned. On other land: `CLIMATE=dry node odd.mjs town knoll falk organic 4 1300 760 out/dry.png 400 360`, with `temperate` or `north`, and `TURN=2` to see it from behind. The same town on the graphics card: `node odd.mjs pack knoll falk organic 4 1300 760 400 360`, then `node gpu-run.mjs land`. Put `REF=1` in front of the first to compare with the slow renderer, and `PAD=260` to include enough town to scroll over. Check planned lots: `node odd.mjs check meadow falk`. Map squares: `node odd.mjs tiles 3`, then `node gpu-run.mjs squares 3`. Fire and collapse: `LAND=fire EVENT=385,285 node odd.mjs pack knoll falk organic 5 1920 1080 376 306`, where `EVENT` is a spot near the building to burn, then `node gpu-run.mjs fire stills 1100 1000`, `fire time` or `LIMIT=300 node gpu-run.mjs fire film 1280 800`. Add `night` at the end for night. Moving things: `node gpu-run.mjs traffic 5 1280 720`, or `town 3` after `odd.mjs tiles 3`. Saved sizes: `node gpu-run.mjs store`. WebGL2 against WebGPU: `node gpu-run.mjs api`, which here needs `FLAGS="--enable-unsafe-webgpu"` in front. Repeat test for one date: `node gpu-run.mjs row house@1925 1 24`.

Other names: `walkups walkups1980 walkups2000 walkups2080 homes near lots years ruin empty stains damage eras fits suburb night decline sheet same states ladder zooms sprites variants stable bench`. Each takes under a minute. For the graphics card tests, `node gpu-run.mjs street` opens your installed Chrome in the background. Other names: `fit looks check cost tune`, and `row walkup 1 30` for the repeat test. For the wider zoom, use `node gpu-run.mjs street 4 1920 1080 8`. `measure.mjs` needs the `sharp` package and your own reference screenshots, which are not stored here.
