---
name: not-low-poly
description: How to keep AnotherSim's models rich, worn and textured instead of flat and low-poly, and how to check it. Use before making or changing anything that is drawn (buildings, farms, hedges, walls, roofs, props, plants, people, ground), before choosing a material or a far version, and before calling any of it done or showing it.
---

# Not low-poly

The user: low-poly is "about the exact opposite style I'm going for". What they like is "rich, textured, mature". The measure is a brick house of ours under a slate roof, seen close.

It has crept back at least five times: market stalls, people, winter trunks, the newer houses, then farm roofs and hedges. The rule was written down after the first three, and the rest came all the same. So don't trust having read this: **run the check and look at the enlarged picture.**

## How it gets in

Each of these really happened.

| Cause | What happened | Instead |
|---|---|---|
| **The far version is seen near** | Hedges in the country are always drawn with `lod: 1`, a four-sided bar of one colour. Close to, 480 km of brown planks | A far version is only for things a few pixels wide. Look at it at the nearest zoom where it can still appear. If that's wrong, load the full one near the camera |
| **A good material on a shape it wasn't made for** | The approved corrugated iron lays its sheets out from the way a face looks. On a curved barn roof the sheets and laps vanish, leaving one red skin | Try a material on the new shape before using it. If its pattern is lost, have the material mended or build the shape from pieces |
| **`plain`, because it was handy** | Barn frames, copings, trim, painted shop walls | `plain` is for things under 10 cm. There is a material for nearly everything: table in `experiments/prototype/README.md`. If there isn't, ask for one |
| **One big piece** | A roof as a single sheet from gable to gable, with an edge like cut card | Make it as it was made: sheets, boards, courses, bays, each a little off its neighbour |
| **The outline is ruled** | Farm boundaries with cut corners, cart ruts as two straight lines, a hedge with a level top | Bend, sag, lean, fray. The outline shows from further away than any texture |
| **A stand-in that stayed** | Smooth pink boxes for stacks of bricks | Don't install a stand-in without saying so in the report |
| **Judged from too far off, or alone** | Twelve farms in one picture looked lovely. Enlarged, the roofs and hedges didn't | See "Look" below |
| **The checks passed** | They count triangles, holes and overlaps. None of them sees a flat surface | Use the check below too |

## Before you make it

1. Find a photograph of the real thing. What is it made of, in what sizes, how is it joined, where does it wear, rust, sag and stain? Reference photos are for looking at only: never commit or ship them.
2. Name the material of every surface wider than 10 cm.
3. Say what breaks the outline.
4. Say what makes two of them differ: age, repair, weather, use. It must come from a rule and the seed, not from placing things by hand.

## Making it

- **Three sizes of detail on every surface**: the large (stains, fading, moss, damp at the foot), the middle (sheets, boards, courses, patches), the small (grain, grit, rust, weave). Low-poly things have only the first or none.
- **Colour varies within a surface**, from piece to piece and across them. Keep it quiet and matt. Loud contrast or shine isn't richness: the user turned down slates that were "too metallic".
- **Edges have thickness and wear.** Eaves, copings, sheets and cloth end in something.
- **Round things are lit round** (`s.smooth`), but smoothing alone gives a clean plastic tube. It needs a material with an `axis` and a broken outline.
- **Growing things are leaves and twigs**, never leaf colour on a solid. A solid core may only be seen through what grows on it. Gaps, thin places, a sapling standing out.
- **Heaps are many things**, not a mound with a colour.
- **Where it meets the ground** something happens: mud, grass, a stain, stones, a worn path.
- **Texture before triangles.** Detail belongs in the shader or on cut-out cards. The triangle and frame limits stay.

## Check

From `experiments/prototype`:

```
node kits/flat-check.mjs [kit] [--all]
```

It draws every model from four sides as the camera sees it and lists what share of the visible surface is one flat colour, a flat-face material on a curve, or leaves painted on a solid. Run it before you begin and when you're done.

- No line for `flat-face material on a curve`.
- `leaves painted on a solid`: only the core of a hedge or creeper showing through, a few per cent.
- `one flat colour`: under about 2% of what is seen in anything new. Never more than before in anything old.
- A far version may have such lines only if it can't be seen close.

It finds causes, not ugliness. It can't see a ruled outline, repetition, dull colour or a version shown at the wrong distance. For those, look.

## Look

1. In the live game (not the slow tracer), at 5, 9 and 15 pixels a metre, **beside a brick house**, in one picture. Then the nearest zoom the player can reach.
2. Cut out the worst part and enlarge it three times. **Look for the worst part, not the best.** Large plain roofs, long edges, and things that repeat come first.
3. In summer and winter, at noon and with a low sun. Winter bares what leaves hid.
4. Ask of every surface: what is this made of? If the picture can't tell you, it isn't done.
5. Then ask: would this look at home in a cheap mobile game? If so, say which part, and mend it.

## In the report

- The close enlargement, beside a brick house, not only the wide view.
- The lines of the check, before and after.
- What still looks flat, in plain words. Naming it is part of the job; leaving the user to find it isn't.

## Leave alone

Finished by the user's word: flat-pitched roofs of slate, tile, shingle and corrugated iron, the look of brick, the market's stalls. Mending the iron for curved roofs mustn't change it on flat ones. Ask before touching them.
