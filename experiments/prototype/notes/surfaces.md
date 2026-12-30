# Surfaces: where it stands (30 December 2026, afternoon)
**INSTALLED, not committed; the six places need one new drawing (and world/far.mjs):**
- Garden hedges: hedge0() in kits/homes-yard.mjs, table `HEDGES` (privet, thorn, box). Leaf cards in staggered rows over a narrow dark inside. The season colours a MATERIAL, not a leaf: leaves that stay green need their own (`y0.hedgeGreen`). Region +82,000 triangles (3%), 80 buildings.
- Black boards (handcart, barrows, lock-ups): grime() in ../buildings/glsl.mjs took the grain's angle for an age; now limited for the newer materials (T > 30).
- Stepped gable: raised() in kits/homes-shop.mjs, every step stands above the slates.
- Mill's sawtooth ridges: `m.crest` in northlight(), kits/works-parts.mjs.
- Lettering on a board at the plot's edge flickered with its board: type 'sign' is now excused from the clamp in kits/homes-more.mjs.
- shots.mjs: LIMIT=seconds (200), so that a hung Chrome lets go of the card. New views: cart, step, hedge1-3 (s summer, o October), saw, saw40.
**Still open:** edges, contact shade, shapes; brewery 1.3% and foundry 1.1% flat; painted fascias at 20 px/m are only dashes.

---- before ----
# Surfaces: where it stands (30 December 2026, 10:00)
**INSTALLED, needs the ONE drawing of all six places (and world/far.mjs):** roof tints and new windows are on (`TRY` in kits/panes.mjs), windows at works, station, schools, church and glasshouses, the foundry's yard (kits/castings.mjs), the five signs on the works' own walls (worksSign() in kits/blank.mjs).
- Lamplight measured: `node out/surfaces/lit.mjs` on pictures made with SUB=lit.json NOOVER=1. Same windows, sums within 11%.
- The curtain by day is the one the night throws: window() uses the same h3(...) as `cloth` in orbit-shaders.mjs. Change both or neither.
- settle() in land.mjs moves `m.spot` with the glass; without it glasshouses on a slope turn black.
- merge.sh out now installs nothing if anybody has changed a file of mine since the last merge.
**Still open:** edges, contact shade, shapes. Looms, blinds and coppers behind small panes are only hinted at, even at 20 px/m. The brewery's sign is behind an oak. Mill ridges still `plain`.

---- before ----
# Surfaces: where it stands (30 December 2026, morning)
**Small round INSTALLED in the shared files, no drawings made:** real painted signs (kits/signs.mjs), one drainpipe at each house of a row, browner rust on red curved iron, fresh render tried on a house going up, linen and molten iron at the works. **The six places must be drawn again** (kits changed); until then no signs show, because the old drawings carry the old kind.
- Signs sit only on ends no neighbour's plot hides (`hemmed()`). A sign doesn't change by itself when its owner's works shuts: it goes the next time that building or place is drawn.
- Marks are in the wall shader only now. Compile times: `node gpu.mjs node out/surfaces/compile.mjs base,tree`. Pipes: 23 pairs on one front became 3, all neighbouring cottages.
- out/surfaces: signs-20, pipes-20, works-20, fresh-20, iron-red-20 are this round's pictures. rising.js and barn.js set trial buildings down.
**Still waiting for the user:** tints and windows (`TRY` in kits/panes.mjs, both off).
**Still flat:** all glass at the works, the mill's north-light ridges (2.5% of the mill), square castings in the foundry yard, brackets that hang over the wall tops of an Italian villa going up (life/building.mjs).

---- the night before ----
# Surfaces: where it stands (30 December 2026, end of the night)
**INSTALLED, ready for the one drawing (Look knows):** walls and finishes in ../buildings/facing.mjs: render() and what lies on it, boards, rubble stone, planks, `graded()` (foot, eaves) on all walls and brick, `finished()` for trim, paint, cut stone and iron, doors, fresh render on houses under some four years old, `bentIron()` for Country. Kits: panes.mjs (materials that know their corner), blank.mjs (pipes, sill streaks, corner stones, bricked windows, faded signs, old roof lines, soot).
**OFF, waiting for the user:** `TRY` in kits/panes.mjs: `tints` (a quiet colour for each roof) and `windows` (sash, curtains, shop goods in the shader). To try: `SURFACES=tints,windows node world/bake.mjs marrable` in the private copy. Off means today's roofs and glass, checked picture against picture.
- `skin` on a `plain` material says what it is: 2 render, 3 paint, 4 cut stone, 5 door, 6 iron, above 7 a mark on a wall. It travels in the `occ` place. flat-check.mjs counts `plain` as flat only without one. `spot`, `wide`, `high`: a corner and a size; turn(), stamp() and Country's setAt() turn `spot`.
- Curved iron: material({ type: 'corr', axis, bend: radius, laps: [first, every] }), one seed a sheet, s.smooth(from, 60).
- Marks lie 1 to 2 cm before a wall and are excused from the plot-edge clamp in homes-more.mjs; without that they flicker.
- Roofs, ridges and brick's pattern are finished by the user's word. `node out/surfaces/same.mjs` compares roofs-only pictures (see run8.sh).
- Private copy: out/surfaces/tree; first = before I began, base = last merge. merge.sh diff | in | out. shots.mjs takes pictures (EXTRA=barn.js or rising.js sets trial buildings down). rising.mjs measures houses half built.
**Next:** the user's word on tints and windows; then windows for works and glasshouses (still old glass); edges, contact shade, shapes.
**Known:** plum slates look purple close to. Faded signs are nonsense letters. Terrace pipes sometimes stand in pairs. Iron waves are 13 cm. Villa 402 and shop 315 have leaves over the plot edge (not mine). Zooming was never filmed. Never run on Windows.
