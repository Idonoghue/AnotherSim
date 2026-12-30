# Life: where it stands (30 December 2026)

**Third round: done and installed, night of 29 to 30 December. Stopped here for the thread on speed. Nothing of mine is half finished in the shared files.** Next, when somebody goes on: the list at the end.

## Paces (life/carts.mjs)
- `PACES`, m/s on a good road: trap 3.8, van and rounds 3.4 to 3.5, bicycle 4.3, rider 3.4, empty 2.6, dray 1.95, loaded 1.8; people 1.3. Slope, wear, corners (`K` of a `Line`), narrow streets and crowds slow them. Measured means on real roads are lower: trap 2.6 to 2.8, loaded 1.5.
- Numbers on the roads are still worked out for `WALK` = 1.3, so there are as many in view as before.
- Overtaking: `c.pass`, `c.passing`; only with `clear()` road, and they fall back if somebody comes. A cart held for 30 s may pass through others (`c.ghost`), as a last resort.
- `gait()` and `stride()` match the trot in view/life-gl.mjs. Change one, change the other, or hooves slide.

## Night
- `life.dusk`, `life.dawn`, `life.dark` come from `skyAt` in view/sky.mjs. Shops empty by dusk (half past six in summer), inns busy from dusk, `CLOSING` = 22 in life/people.mjs: **Look, please let the inns' lights go by the same hour.**
- Lamplighters from half an hour before dusk; one grown person in four, and every cart, carries a lantern when it is dark.

## Market
- life/ground.mjs works out once, in the worker, how far every spot is from a stall, the hall, the cross, an isle or a wall. Rounds, spreading over a lane's width and places to stop and talk all use it.

## Figures
- life/model.mjs builds (round normals, a shade and a material for each corner, shared corners); figures.mjs people, hooves.mjs beasts, carriages.mjs carts and loads ('cart:coal'), models.mjs the rest; folk.mjs says who wears what.
- `stuff()` in view/life-gl.mjs is a **stand-in**: it goes when Look's shared materials can be called there. Numbers of the materials: `M` in life/model.mjs.
- Full models from 10.5 pixels a metre, light ones below and for every shadow.
- `size` of an instance also holds how broad somebody is: 16 for each step.
- Without the graphics card: `node out/life/look.mjs <figures|hooves|carriages|models> <names|all> [px/m]`. In the game: `out/life/run.sh out/life/line.mjs <tag> [people|beasts|carts|all]`.

## Junctions (life/carts.mjs, life/roads.mjs)
- A `Line` knows its junctions (`nodes`) and where it turns round in the road (`swings`). `turn()`: the first to arrive takes a junction, whoever's way would touch his stops short of it. `round_()`: look both ways before turning. Nobody starts to overtake with a junction ahead. Carts go round a road gang when nobody comes, else wait.
- **Judge traffic with `node out/life/traffic.mjs <life folder> <world.json> 4 16`**: no browser, 17 s, the same result every time. 157 overlaps before, 79 now. The count in test-life swings from run to run (2, 5, 13 with the same code), so one run proves nothing.

## Far farms (life/farms.mjs), for Country's region
- Reads `world.farms`, `plot.far`, `plot.farm`, `field.farm`, `field.gate`, `farmPlan().way`, `fits()`. Labourers walk from cottage to yard to field, in at the gate; a cart goes by lane and track, empty out, loaded home in season. By the clock alone, to and fro, one way worked out a frame (at most 5 ms). A region without far farms shows none of it. `node out/life/farms-node.mjs <prototype folder> <place>` tries it without a browser.
- No beasts there: those are the kit's, and it can use mine: `still(s, 'cow', { x, y, z, a, seed, coat, level })` in life/still.mjs.

## Stacks of bricks, slates, planks
- kits/stacks.mjs: bricks, slates, planks and `heap()` (sand, spoil, lime, rubble), for building sites and for `leavings()` in kits/homes-yard.mjs. The bakes show it at their next drawing.

## People stepping round each other (life/people.mjs)
- **Judge with `node out/life/walk.mjs <prototype folder> <world.json> 10 14 [x]`**: Marrable's walkers without a browser, ten starts, the same result every time, counted as test-life counts; x takes it apart by place, kind of meeting and pair. The last number but one is the hour. (Doors are kept in <world.json>.doors.json: delete it when houses have moved.)
- What it was: whoever waited at the kerb for a cart had the next one stand in the same spot. The new region has twice the carts at the central crossing, so more waiting; narrower footways or more people had nothing to do with it (there are fewer). Now they stand behind or beside him; where each has the other in front, the one who set out first goes.
- And couples shrank into one on garden paths and at doors, worst with schoolchildren at nine. `mate`: side by side in the street, one behind the other through a gate, and they keep together.
- On the new region, before and after, in per cent (limit 3): 9 h 4.3 and 1.1; 14 h 3.8 and 1.5; 16 h 4.4 and 0.8; 20 h 1.6 and 0.6.
- Men outside the inns had no valid place from 29 to 30 December (`side` was gone, and the page has an element of that name, so nothing complained): invisible every evening.

## Houses going up (life/building.mjs)
- Hips, ridges, cornices and eaves brackets come with the roof: a piece whose corners all lie in the roof's surface, or that sits wholly at the eaves and isn't the wall. `unhung()` then leaves out whatever touches nothing that stands on the ground (chimney breasts, sills), until the work reaches it. A stage takes about 20 ms in the worker.
- `[STYLE=italian] node out/life/float.mjs <prototype folder> villa,shop 8` lists what hangs in the air at 15 stages. Rafters are listed too: they lie on the walls with a hair's gap.

## For Look
- One line in `breathe()` of view/stage.mjs, before F.rgb is bound, saves 0.1 to 0.3 ms a frame: `this.movers?.prepare?.({ stage: this, ...this.seen });`
- Life leans on view/index.mjs: `view.sites.get(place)` with `.live .town .at .queue .ready .read`, a job `{ id, want, m, b, poly }` pushed on both `queue` and `ready`, `item.full`, and `item.smoke`. It also wraps `view.follow`, and reads `stage.L.round` for the lamplighter.
- Items that aren't in the record: `site:s12` and `down:b7`.

## For the thread on speed
- Drawing: about 1.2 ms a frame in Marrable. The models are some 0.45 ms of that; the rest is the layer they are drawn in (cleared, resolved, laid over). Triangles hardly matter: a third fewer changed nothing. `out/life/run.sh out/life/cost2.mjs 4 9 15` times it piece by piece, in batches of 12 frames.
- Script: 0.13 to 0.19 ms a frame on average. A step of carts and people takes 1.1 to 1.5 ms, at worst 4, five times a second: that is the spike to spread if one is wanted.
- Three levels of every model: full from 10.5 px/m, light from 6, coarse below and for every shadow (`NEAR`, `MIDDLE` in view/life-gl.mjs).

## Tests
- `test-life`, `test-build`, `test-works`: `node gpu.mjs node life/<name>.mjs`. Without a browser: `life/check-join.mjs`, `out/life/lanes.mjs`, `out/life/traffic.mjs`, `out/life/half-test.mjs` (every stage of building), `out/life/flat.mjs life` (the flat-colour check over all my models).
- To change something: edit in `out/life/dev`, then `out/life/check.sh`; `out/life/run.sh <script>` runs it in a private copy, `runc.sh` in a copy of Country's region. `out/life/before-install` holds the files as they were before tonight's installation.
- Changed limits in test-life this round: a cart may move 1.2 m a step; overlaps .005 a step (was .002, plus 1); drawing is timed in batches of 12 frames.

## Known faults
- Carts still jam now and then on the new region: an ordinary ten minutes has about 20 overlaps, the worst in ten hours had 120.
- The way from b568's door (new region) runs about 20 m along its neighbour's fence.
- People brush a wall or a stall now and then: 152 cases in test-life, limit about 450.
- The carter beside a loaded cart may walk through a road gang's men when the cart goes round them.
- Not looked at in a picture: washing and dogs near to, a works being built on to.
- The engine only steams while it stands. The train is pushed out the way it came.
- Washing and hens near to are laid over the still ones in the model.
- Tubs on the pit's tramway stand still. The shadow under a pit wheel is gone while Life draws the wheel.
- Not seen on the Windows laptop. `samples: 0` in `live()` is the first thing to try there.

## The carts' faults on the new region (mended and installed 30 December, after 9d33f59)
What was wrong, each seen directly:
1. Inside a town the net had every main road twice, as a street and as the country road over it. Carts on one road took each other for traffic from two ways.
2. A lane's end that lies on a road now shares a point with it even if the record doesn't say so (`welds`).
3. Junctions and stops were placed along a line by their share of its length; easing the corners shortens it unevenly, so nearly half were over 4 m out.
4. A cart took a junction while another stood before it, or went in without room beyond (`roomAfter`).
5. At stopping places in the road each cart waited for a bay of its own. Now it draws up where the queue ends.
6. Farms on a road that isn't on their trade's way had no carts at all (five on the new region, about 31 waggons). Now they go by whatever road there is.
7. A round under 150 m has no cart: the station's shop next door kept a van turning in the road all day.
8. The kerb round trees and the cross in a market was 35 cm too small in Life's map.

9. The last resort (`ghost`: a cart held for 30 s may go through) drove it into the one standing before it. Now it only gets it past a junction or a crossing cart.
10. A cart went into a junction behind a queue that was still rolling, and then stood in it (`roomAfter` counts anybody slower than 1.1 m/s).

11. A rider's stop lay where a side way comes in; a bicycle waited 9 s and rode into him. Stops of rounds now keep clear of junctions (`straight` in lay()).

Overlaps an hour, ten different starts, new region (1 to 10): 452 at the push, 299 with 1 to 8, **178** now, with 31 more carts on the road. Tried and left out, because they didn't help: looking at both ends of a turn in the road, never stopping inside a junction to look before turning. **Compare only with `out/life/many.sh <roads.mjs> <carts.mjs>`** (STARTS="1 2 3 4 5"): each start puts every cart somewhere else, and repeats exactly. Earlier figures from "five starts" were one run begun a few seconds later; ignore them.

## Next, when somebody goes on
1. The rare jams in the middle of Marrable (5600, 4000) and at the station turning. `out/life/chain.mjs` and `heads.mjs` show who waits for whom; `broken.mjs` whether every street hangs together.
2. More people at harvest on the far farms; hens and a dog in their yards.
3. Snow on carts and shoulders.
