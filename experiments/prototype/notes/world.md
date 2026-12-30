# world/: where the job is (second worker, 29 December 2026). Nothing is half done.

Works: region, roads, lay, make, look, scape, things, bake, extend, people, look-live, test, test-extend. All documented in README.
- Six bakes of seed 1 are made and seen in the live renderer (out/live-*-all.png). Seeds 1 to 3 pass test.mjs and test-extend.mjs.

**For Page and Sim**
- `extend()` is ready, with `use: 'works'` for one big plot. README has the shape.
- `rowStyle(world, plotId)`: pass it as `style` when a terrace goes up beside others.

**For Sim**
- Farms: every place now has a farm firm in the record from the start. New ones are `stennet-farms` and `gant-farms`; `start()` used to make Gant's itself. A place has several farmyards, all with the same `firm`; `firm.building` is the first.
- `node sim/check.mjs 3` fails on "nothing is said twice in a month": Ockenden misses a payment to the savings bank twice.
- On the first day of seed 1 the brickworks keeps 1 hand and Lowmere's shops keep none, so Lowmere empties whatever its size.

**For Speed**
- About 520 km of field edge (935 fields, 2,880 ha), shared edges counted once. It was about a third of that.
- `things.bridge` and the other exports of world/things.mjs kept their shape. The railway is a line in `world.things` (`kind: 'railway'`, `pts`); G.RAIL no longer goes to the station by itself.

**Known faults**
- Farms stand inside the 800 x 660 m window of their village, not farther out: a farmyard in the outer country would have no levelled ground or yard.
- Stennet has only 54 ha: steep, high and wooded.
- No ferry on the Lowmere to Gant's End track. Long streets with few plots in the north of Holm Weir.
- Marrable's bake is 155 MB, 57 of it ground.
