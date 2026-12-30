# Market: where it stands

**Done**
- The market is out of kits/works-town.mjs: kits/market.mjs draws it, kits/market-plan.mjs lays it out. In kits/works.mjs the import and the `market:` line are mine, the rest is Settling's.
- The plot: world/shape.mjs `remnant()` finds what is left of a block; world/make.mjs uses it after everybody else has a plot. 0 faults on seeds 1 to 3 (node world/test.mjs).
- raise.mjs: `poly` and `whole` in ADD.
- sim/market.mjs, one line in sim/index.mjs, one act `dues` in sim/acts.mjs. sim/check and trade/check pass.

**For Life**: `planOf(world, buildingId)` and `takenOf(plan, building.state)` from kits/market-plan.mjs. Shape in README.md, "The market". There are no people, horses or beasts in the kit. The pens are empty: put sheep or calves in the taken ones (`trade: 'beasts'`).

**For Look**: the ground under the market is painted by the kit's own flat pieces (settle() turns them into yards), and never changes with state.filled. ASKED: in view/index.mjs, `still` should also leave out `filled`, as it does `work`, or every change repaints the yard.

**For Paper**: the act `dues { due }` and world.econ.market, in README.md.

**Checked**: world/test.mjs seeds 1 to 6; kits/look-market.mjs check on nine grounds; sim/check 1 to 3, trade/check. Live: gpu.mjs node out/market/live.mjs (four shares, frame gaps, clicks). Ten years: node out/market/years.mjs now 1,2,3. Answers to roads, dues, closures: node out/market/probe.mjs.

**Known faults**
- Some plots backing on the market are too shallow for a shop, so cottages stand there.
- A wedge of grass by the last shop on the main road stays outside the market, because the ground pinches to nothing there.
- Farms' stalls take no separate money: what they sell is part of what the land already grows.
- A dearer pitch is a good bargain for the player: a pound instead of ten shillings brings some 5,500 pounds more in ten years for 5 to 30 jobs.
- A model for more than 175 taken stalls draws the last ones simply. The made-up ground of a hectare still comes to 58,000 triangles.

**Third round (30 December): winding lanes** - DONE
- kits/market-ways.mjs (new) grows them: the easiest walk over uneven ground, easier where somebody has walked before, then eased into a curve. market-plan.mjs lays these first, then rows on the large open ground only, in what they leave. A second small block of rows is squared to the other street.
- Only the plan's `lanes` grew: kind `worn` instead of `way`, `ws` (width at each point), and `isles`. Where the hall goes has not changed, so floors in worlds already made still fit.
- Pitches on seeds 1 to 3: 168, 157, 165 (were 181, 168, 168).
- Checked: look-market check, out/market/walkable.mjs (Life's rule for joining lanes), out/market/years2.mjs (dues over ten years).
- Not baked by me: Look's next drawing brings it in.

**Stalls that don't look low-poly (30 December)** - DONE
- kits/market-stalls.mjs (new) draws everything that stands on a pitch; market.mjs keeps the ground, the hall and where things go. All materials are made in stuff() at its top, with Look's names (buildings/stuff.mjs) and an old one after the colon.
- s.smooth() is called through t.round(). A bare model at 0 per cent holds the pegs, planks, hall, tree and pens.
- Look at it: node gpu.mjs node out/market/live2.mjs <tag> [a,b,c,d,e] [filled] makes a private bake (out/bake-market-try.bin) and takes live pictures at 5, 9 and 15 px/m. node gpu.mjs node out/market/live.mjs times changes of filled.
- Not baked for everybody: Look's next drawing brings it in.

**Next**: nothing half done.
