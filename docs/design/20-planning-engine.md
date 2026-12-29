# 20 Planning engine

**Proposed · 28 December 2026.** [See the three comparisons](../../experiments/planning/out/parcel-review.html). Same sites, street graphs and scale. The numbers describe possible homes. Planning draws only the Administration's own buildings.

**Keep one map of ownership.** If a garden backs onto two neighbours, the survey records two spans. Each neighbour reads its span in the opposite direction. A dispute over a fence then refers to one line on one file.

Keep the previous cutter as the default for now. The new one wins on boundaries. It still redraws too much on some edits and treats common gardens as spare building land.

## What informed the experiment

- [jamessimo's parcel episode](https://www.youtube.com/watch?v=4heM4MqK82w) describes a gridless project using GPU compute. [His planning update](https://www.patreon.com/jamessimo/posts/part-8-is-out-178831762) mentions a planning mode and further road and parcel work. Take the aim of judging streets and parcels together. The video description was accessible, the captions weren't. I couldn't verify his subdivision algorithm or error rates.
- [Placemaker](https://mods.paradoxplaza.com/mods/163638/Windows) fits layouts to a drawn area and offers controls over lots and zoning. The project's [street zoning investigation](https://github.com/jackwrichards/placemaker/blob/master/docs/teardown/08-street-zoning.md) describes competing road sides and cells in Cities: Skylines II. Take the ability to say which street a shop faces. Here the parcel records every eligible edge, so a corner can still have two addresses. The mod's preview alone tells us little about legal boundaries.
- [Vanegas and colleagues, 2012](https://www.cs.purdue.edu/cgvlab/papers/aliaga/eg2012.pdf) describe recursive subdivision with oriented bounding boxes, straight skeletons and matching after edits. Take recursive cuts and the tests for access and useful dimensions. A skeleton is attractive for curved perimeter blocks, but an edge here may face a brook, school or the limit of the drawing. Reaching that edge does not give access.
- [CityEngine's block tools](https://doc.arcgis.com/en/cityengine/latest/help/help-layers-block-parameters.htm) offer recursive, offset, skeleton and undivided blocks. Take the block as the unit of editing. Try an offset strip or a single undivided estate next for superblocks. Their gardens should survive by design.

## Cutting the map

1. [Survey](../../experiments/planning/survey.mjs) gives the street centrelines width. It intersects those strips, turns, paths, reserves and the site boundary. It walks the closed regions, labels each once and removes boundaries within a use. Streets take priority at crossings. That is a two-dimensional convention pending a bridge design.
2. [Divide](../../experiments/planning/divide.mjs) tries cuts perpendicular to the local boundary tangent. It scores fence length, angle, compactness, target area and available frontage. Both sides need access. Reject a fence if any leg touches an inner ring. Assign each intact ring to the child that contains it and subtract its area.
3. Near the last split, try several cuts and check whether a street-facing rectangle fits. Unusable fragments stay open. A private lot needs at least 4 m of total eligible frontage, half-metre edges and 30° interior angles. Those are experiment thresholds. A 4 m total can span several edges. It does not prove that a car can turn in.
4. Each face holds signed references to one edge table. The reverse side gets every extra vertex from the chosen cuts. Only then does the survey paint the old 1 m image for terrain and statistics. The street generator, school search and square selection still sample the ground.

The old [lot cutter](../../experiments/planning/lots.mjs) formed polygons separately and allowed small claims on occupied cells. Drawing thinner lines could never settle who had the land.

## Curved boundaries and holes

**Proposed.** [Inspect a turning circle and a divided industrial parcel](../../experiments/planning/out/curves.html). Both examples use Low Meadow.

**Circles.** With `vector: true` and `player: { curves: true }`, turning circles have a 10 m radius. Where two spans of the same street meet at a gentle bend and there is room, a circular arc meets both at a tangent. The [shared edge](../../experiments/planning/arcs.mjs) stores the centre. Reversing the reference reverses the sweep. A new fence can end anywhere on the arc. Both owners use that point and the same two shorter arcs for lengths, areas, picking and drawing.

**Holes.** A title can surround several pieces of land it does not own. Each has its own face and a clockwise inner boundary on the title. No artificial fence connects it to the outside. The sizing test checks the whole rectangle, including a hole small enough to lie between all four corners. A pinched boundary can leave ground unissued. The survey places the reserves after routing streets, so a road can still take part of a reserve. Avoiding protected ground when routing is a separate job.

On Low Meadow a 30,051.27 m² block surrounds a circle of radius 22 m and a five-sided reserve of 783 m². Its title covers 27,747.74 m². Allowing subdivision produces 14,463.41 m² and 13,284.33 m², each with one hole. Switch `wholeBlock` to `false` to repeat the split.

```js
const P = plan(site('meadow'), 'kettering', 'curvilinear', {
  vector: true,
  player: {
    curves: true, industrial: true, wholeBlock: true, block: 175, sep: 118,
    reserves: [
      { center: [450, 350], radius: 22 },
      { polygon: [[545, 248], [578, 248], [578, 263], [554, 278], [545, 272]] }
    ]
  }
});
```

[Control cases](../../experiments/planning/curve-check.mjs) check arc lengths and intersections, ownership between a chord and an arc, net area before and after a split, cached edits and a blocked building plot. Two touching circles once disappeared together while the site total still balanced. The test now checks the protected area separately.

With curved boundaries, square fronts and two circular reserves, the [six-site run](../../experiments/planning/out/curve-stress.txt) covered 162 plans and 66,110 lots. No audit failed and no plan fell below the coverage threshold. The largest site area discrepancy was under 0.0000001 m². These tests measure geometry. The capacity and timing comparisons below predate this change.

## Free-form boundaries

**Proposed.** [Inspect the S-bend and the reserve conflict](../../experiments/planning/out/splines.html). The [example](../../experiments/planning/spline-example.mjs) gives the survey a street with one cubic Bézier on each side. The 26 lots together have 371.8153 m of frontage. The two original curves and the sum of all the smaller pieces agree within 0.000001 m.

A cubic has two endpoints and two handles. It can bend left, then right, in a single span. Chain spans for a longer boundary. Moving a handle changes the boundary even when both endpoints stay put. The [geometry code](../../experiments/planning/cubic.mjs) keeps the controls through cuts, measures length by numerical integration and computes area directly from the cubic. Picking, intersections, fitting a rectangle and drawing all use the curve. Splitting at a fence gives each child its own pair of handles. Reversing the shared edge swaps their order.

- **Generated frontages.** Use `vector: true` and `player: { splines: true }`. Eligible street bends get tangent cubics. Turning circles stay circular. The generated street routes are still polylines simplified to 0.18 m. This setting does not fit a spline through an entire route.
- **Surveyed ground.** Give the survey a street edge with a closed `boundary` in place of its usual width diagram, or give the plan `player: { reserves: [{ spline: points }] }`. Each list starts with one point, then two handles and an endpoint per span. Repeat the start as the final endpoint. Coordinates are local metres. Use simple closed boundaries with nonzero handles. Cusps, self-intersections and coincident stretches are outside the tested cases. There is no interactive drawing tool yet.
- **Reserve conflict.** In the example a 615.7 m² reserve moves 27 m south. It now overlaps the public right of way by 287.7 m². The street keeps that strip, leaving 328.0 m² protected. This happens even if the reserve was specified at the start because the street generator never sees it. The survey decides who gets the overlap after routing. This is a limitation of the prototype. **Proposed** for a protected site, route new streets around it and flag any unavoidable conflict for a decision.

The [controls](../../experiments/planning/spline-check.mjs) check a parabola of known length and area, three crossings on one span, a tangent, reverse references, an intact hole, a street cutting through the hole and a cached edit against a fresh rebuild. The test plot uses level ground and smaller sizing rectangles to isolate the geometry. It is not a housing capacity estimate.

The [stress run](../../experiments/planning/stress.mjs) enabled spline bends, square fronts, a circular reserve and a free-form reserve. All 162 plans on six sites passed across 66,114 lots. The largest site area discrepancy was under 0.0000001 m². Of 138,108 frontage ends, 135,363 were within 10° of square. The run checked topology and coverage. It did not measure drag speed.

## Street curves and protected ground

**Proposed.** [Switch between the two street plans](../../experiments/planning/out/routes.html). Run `node route-review.mjs` to redraw the comparison. Earlier examples keep their original settings for comparison.

```js
const P = plan(site('north'), 'amsel', 'curvilinear', {
  vector: true,
  player: { streetSplines: true, protectedRoutes: true, bridgeMinHa: 2,
    reserves: [{ center: [330,257], radius: 23 }] }
});
```

**Street geometry.** [Routes](../../experiments/planning/routes.mjs) fits a chain of cubic Béziers through simplified route points between junctions. Straight links stay straight. The new `streetSplines` setting controls centrelines independently of `splines`, which rounds parcel frontages. The span list lives on the street as `e.spans`. Length follows the curve. Drawing and surveying still read `e.pts`, sampled to a 3 cm chord tolerance before the survey's own simplification. The public boundary is an approximate offset. The inherited road and approaches that fail the clearance test keep their original geometry.

The building experiment's [town views](../../experiments/buildings/odd.mjs) call this planner and read its street points. Its [block cutter](../../experiments/buildings/parcels.mjs) divides blocks again for adjoining buildings. Those views currently request neither spline setting. The block cutter reads circular arcs but does not yet read cubic handles.

**Protection.** With `protectedRoutes`, check the proposed network before issuing lots. Keep new streets clear of protected circles, polygons and closed splines by allowing for half the public width and a margin. Stop or drop conflicting branches. Keep at least 4 m clear on either side of the creek centreline. Keep the inherited valley road and report conflicts with named reserves in `P.net.routing.conflicts`. This first pass can leave blunt dead ends. It does not yet search for detours around ordinary reserves.

**One local crossing.** Count usable ground at 10 m spacing after excluding steep, protected and creek land. Try a bridge when each bank reaches the trial 2 ha threshold. Test opposite approaches and nearby junctions for a single crossing inside the site. Reject routes through other reserves or across other streets. Prefer a shorter, flatter crossing near the middle of the site that connects more street length. Record span between approaches, public width and estimated end-to-end grade on `e.bridge`. Give no lot direct access to a bridge. Drop branches without a path back to the valley road. If there is no suitable crossing, report the conflict. A bridge here is a planning proposal. The survey still has one surface, with no deck height, flood clearance, abutments or cost model.

[Route checks](../../experiments/planning/route-check.mjs) cover three sites, three directors and five patterns with a circle and a rectangular reserve. The 30 North and Meadow plans each proposed one crossing. The 15 Knoll plans proposed none. All 13,240 lots passed the geometry audit. The checks sample clearance along the public route and verify network reachability. They do not certify the full swept area at every junction or that a bridge can be built.

## Detours, grades and the world view

**Proposed.** [View the survey on North Slope](../../experiments/planning/out/world-plan.html). Existing ground shows the original site. The other views add the finished ground and walls from [26](26-ground-and-walls.md), with the same signed edges used by Document projected onto them. The camera uses the game's rotation and zoom. Lots follow the ground and the deck follows its own elevation. The overlay draws above trees for legibility. This is a fixed-camera experiment.

**Detours.** The earlier routing results above predate this pass. [Try both sides of a reserve](../../experiments/planning/detour.mjs) before truncating a street. Move a blocked junction once for all the streets that meet there. Keep existing road junctions fixed. Score alternatives by length and climbing, test for intervening streets, and check the full public width against the reserve. Where two alternate links converge on the same strip, keep the wider one. These are local edits. A long obstacle can still break a route.

**Bridge.** [Compute the deck profile](../../experiments/planning/profiles.mjs) while comparing sites. Sample the ground across the span at both sides and the centre. Use a trial water surface 45 cm above the highest sampled bed within 2.5 m of the creek line. Allow 65 cm for the structure, then lift the deck until the underside clears that water by at least 2 m. Prefer crossings needing less lift. The deck grade limit is 5%. These are experiment settings, not flood estimates or engineering standards.

**Approaches.** [Grading](../../experiments/planning/world.mjs) fixes the two deck elevations, limits the road profile to 8% for stations within 55 m along the network, and shares heights at junctions. Beyond this distance the old grading still applies, unless `earthworks` is on. Then [26](26-ground-and-walls.md) grades everything and builds the abutments. The check applies to station heights before blending onto the 2 m terrain. A bridge has a separate surface and does not fill the channel. The plain deck is a placeholder. Foundation design, flood levels and vertical transition curves are open.

Run `node world-review.mjs --render` to rebuild the images and interactive comparison. Run `node route-check.mjs` to check the lots, network, width clearance, deck and approach slopes and creek bed.

After the detour and grade changes, the same 45 plans passed with 13,924 lots and 127 rerouted street links. All 30 two-bank sites received a bridge. The 15 one-bank sites received none. The Bridge tab shows the crossing after grading with private development omitted.

## Can the same survey handle gardens and factories?

**Proposed.** [See the same streets under four parcel rules](../../experiments/planning/out/parcel-shapes.html). The map accepts polygons with inward corners and any number of straight sides. The old preference for trapezoids comes from splitting with a single straight fence. The test for a plausible rectangular building plot also rules out some otherwise valid shapes.

**Residential.** Try `player: { squareFronts: true }` with the vector cutter. A fence that would arrive obliquely at a second street can turn in the last few metres to meet the local street edge squarely. Where both ends face streets, preserve the first right angle too. Both owners get the same bends. Keep straight fences where they work. An extra corner needs a reason.

**Industrial.** Try `player: { industrial: true, industrialArea: 10000 }`. The target is in m². Change it to request larger sites, or add `wholeBlock: true` to leave each eligible block intact. Neither option buys land, closes a public street or bridges a gap between blocks. The test requires 3,000 m² of net area, at least 12 m of continuous frontage on one vehicle street and space for a 35 × 40 m rectangle. These are trial values. A bend can contribute multiple segments to the frontage. Truck movements, rail access, utilities and the cost of making a level yard still need separate checks. Unsuitable ground stays open.

**Measured separately from the original benchmark.** Six sites, three directors, five patterns and four settings gave 360 audited plans. All passed. The share of individual house lots with five or more direction changes rose from 38.4% to 60.1%. Count turns of at least 3°, leaving out collinear neighbour junctions. Across the two residential runs, frontage ends within 10° of square rose from 86.0% to 97.7%. The house count fell from 24,535 to 24,182. The largest whole industrial block accepted was 122,284 m². Large sites depend on street spacing. A finer street network can leave no suitable land.

Run `node shape-check.mjs north knoll meadow r1 r2 r3` and `node shape-review.mjs` from the planning folder to repeat these tests and rebuild the comparison.

## Original comparison

Three sites × three directors. Each row is the mean of nine ordinary plans. The [measurements](../../experiments/planning/out/parcels.json) include every plan. All 45 street graphs matched in the paired runs, and each included a school.

| Pattern | Usable ground wasted | Homes / usable ha | Homes / whole site ha |
|---|---:|---:|---:|
| Grid | 5.0% → 1.4% | 18.4 → 19.2 | 18.28 → 18.51 |
| Curvilinear | 7.6% → 1.5% | 17.0 → 18.5 | 16.84 → 17.81 |
| Organic | 8.1% → 2.3% | 16.7 → 17.4 | 16.61 → 16.80 |
| Dendritic | 6.7% → 2.1% | 16.1 → 16.6 | 16.06 → 16.01 |

The first two columns repeat [19](19-planning-experiment.md)'s 2 m sampling convention, here with rounding only at the end. The denominator leaves out protected ground and unused steep land. Streets, squares and common courts count as uses. The old street image also extends outside the site. **Use the last column to judge capacity** because both sides divide by exactly the same area. Dendritic is essentially flat, with a small loss. Amsel's three branching plans lose 38, 44 and 35 homes. His narrow plots deserve another pass.

**Superblocks fail a different test.** Shared courts fall from 41.1% to 3.9% of usable land. The increase from 27.99 to 29.07 homes per whole hectare is a poor bargain. The experiment applies the same ownership rule to land intended to stay in common. It also estimates rowhouse units from the fitted width where the earlier cutter used a frontage chord. Keep this comparison separate.

### What passed

[Audit](../../experiments/planning/audit.mjs) checked 405 plans and 165,408 lots across the three reference sites and twelve random sites. That covers all five patterns, all three hands and a second, dense pass outside superblocks.

| Check | Observed |
|---|---|
| Crashes, thin plans, failed audits | 0 |
| Crossings, overlapping spans, unpaired interior edges, missing border | 0 detected |
| Largest absolute error in summed face area | 0.000000098 m², under the 0.000001 m² tolerance |
| Lots without street or declared pedestrian frontage | 0 |
| Shortest lot edge and smallest interior angle | 0.503 m and 30.03° |
| Frontage ends within 10° of square | 85.8% of 344,480 |
| Repeat plan with identical map and lot data | 45 of 45 |

Checking the area alone missed three crossings on superblocks during development. The audit also walks both sides of the edges and checks intersections independently. These results support the topology on the tested ground. Floating point arithmetic and near-coincident lines remain risks. Tiny pieces can still exist in public or leftover ground. This does not certify construction, drainage or vehicle access.

### What moves

Move the last site corner 6 m east and 6 m north. [The measurements](../../experiments/planning/out/nudge.json) cover the same 45 plans.

| Operation | Median | Worst | Previous lot IDs retained |
|---|---:|---:|---:|
| Earlier full plan | 322 ms | 673 ms | — |
| Vector full plan | 279 ms | 817 ms | — |
| Change the corner and regenerate streets | 249 ms | 549 ms | 49.1% |
| Change the corner with streets fixed, omit raster | 71 ms | 296 ms | 87.2% |

**Proposed interaction.** Keep the streets pinned during a boundary edit. Make asking for a new layout a separate action. Even with pinned streets, the worst plan kept only 60% of lot IDs. A dendritic network may leave most of the site in one block. Reuse saved split decisions on untouched blocks, then rebuild the shared map. That reused 1,147 of 1,328 block decisions. Cached and fresh results matched in all 45 pinned edits. These times are too slow for continuous dragging at 60 frames per second.

A draft ID comes from the lot's vertices before neighbours add intermediate points. Reordering streets cannot by itself renumber a lot. A moved polygon can get a new ID. Once land is bought, give the registered title its own permanent ID. Record a split or merger with predecessor and successor IDs. Record a widening as a strip acquisition against the affected titles. Never run a fresh subdivision over occupied land. These transactions remain proposed.

## Who set it

[Plan](../../experiments/planning/plan.mjs) records values and sources. A direct instruction wins over a town rule, then a director's preference, then a default. A supplied site boundary has its own source. Zero and false are real instructions. The three directors are test presets. The player can release Falk's gully, decline Amsel's trail or decline Kettering's axis. This differs from the unconditional preferences proposed in [17](17-planning-and-building.md). Hiring and the consequences of overriding a director remain open.

A street has two dimensions worth showing. Its **right of way** is the public land from lot line to lot line. Its **section** lists the strips laid inside it. In the trial, an ordinary 10 m section can sit in an 18 m reserve. A section wider than the reserve is rejected. Changing the surface or rearranging the strips would cost works money. Growing the reserve on occupied land would require buying frontage. Retaining walls are in [26](26-ground-and-walls.md). Junction radii, crossings, building rules and bridge costs are for the next review.

## What a building kit receives

[handover(P, lot)](../../experiments/planning/handover.mjs) returns a detached version 3 record in local metres. East is +x and north is +y. Reading only the polygon would straighten every curve and fill every hole.

| Field | Meaning |
|---|---|
| id, area, polygon | Draft key, net m² and counterclockwise outer vertices |
| boundary[i] | Edge from vertex i to the next, length, signed reference, adjacent use, neighbour ID, access, street or footpath reference, reserve width and section |
| boundary[i].arc | Circular centre (`center`) and signed `sweep` in radians, or null. Positive is counterclockwise |
| boundary[i].bezier | Two cubic handles in traversal order, or null. An edge with both curve fields null is straight |
| ground[i] | Existing terrain height at vertex i |
| holes | Clockwise rings, each with its own polygon, boundary and ground |
| neighbours, corner | Adjacent parcel IDs and a flag for distinct frontages turning by roughly 35° or more |
| envelope, codes, works | An independent copy of `{ outer, holes }` with the same ring fields. The rule list is empty. With `earthworks` on, works holds the floor level, entrance and walls described in [26](26-ground-and-walls.md) |

Street and path indices belong to this drawing. An access marked foot declares pedestrian frontage only. The building experiment owns footprints, walls and appearance. The sizing rectangles used to count possible homes stay out of this record. No fitted building code was changed.

## Reproduce

From `experiments/planning` with Node 22. The last command also needs local Chrome for the PNG.

```
node settings-check.mjs
node curve-check.mjs
node stress.mjs --curves north knoll meadow r1 r2 r3
node curve-review.mjs
node spline-check.mjs
node stress.mjs --splines north knoll meadow r1 r2 r3
node spline-review.mjs
node route-check.mjs
node route-review.mjs
node stress.mjs north knoll meadow r1 r2 r3 r4 r5 r6 r7 r8 r9 r10 r11 r12
node compare.mjs
node nudge.mjs
node review.mjs
```

```js
const P = plan(g, 'falk', 'curvilinear', {
  vector: true,
  town: { streetReserve: 18 },
  player: { gully: 0, first: 'none' }
});
const Q = P.recut(editedBoundary, { image: false });
```

The original mode remains available by omitting `vector`. Use the same immutable terrain while editing a drawing. Regenerate if the ground changes.
