# sim: where it stands

After the owners round: speed, farms, shut works, fewer letters. 29 December. Nothing is half done. sim/check.mjs passes on seeds 1 to 3 and the fake region, and so do trade/check.mjs and Words' measure.mjs.

- **Speed.** Free plots are measured once, when a game starts (`ready(world)`, `sim/holds.mjs`), and what every owner asks in the same month is worked out once. No month takes over twice the median.
- **Farms** (`sim/farms.mjs`): one by one, from `world.farms` when Country's record comes and from the farmyards until then. Wet ground and thin hill land bear less corn. They are drained, or go to cows, to sheep and cattle, or to a grazier. Fair land may get an orchard. Small farms share a thresher. After a bad harvest the tenant on the worst land may give up.
- **Shut works**: the machines get cheaper with time. A foreman may try with half of them if he finds backers, somebody Outside may buy the building for another trade, or a company may start it again. Sooner if the prospect is good, and not at all if it isn't.
- **Letters**: an owner writes once about a road. Again only if we broke our word about it, it was shut, or four years on it is much worse. Not answering costs nothing. A works sells machines over the rates only if it really can't carry them.
- **Owners** (`sim/owners.mjs`): tempers, choices and what each did, in `econ.owners[id].did`. `node sim/probes/owners.mjs 1,2,3 120 say deeds` prints the histories.

**For Paper**: call `ready(world)` from sim/index.mjs while a saved game is opening, or its first month is slow. `farmName(world, buildingId)` gives a farmyard its name.
**For Country**: `sim/farms.mjs` runs on your next record as it is (tried through your overlay). Put a `name` in `world.farms` if you want to choose them.

**For Words: four new kinds of letter.** They have one plain sentence each, in ANYBODY in trade/letters.mjs, and three or four fields in trade/facts.mjs. What each must say:
- `rates`: what the rates were (`F.rateWas`) and are (`F.rateNow`), how much they want taken off (`F.off`), for how long (`F.term`), that they would keep `F.hands` hands on, and that the works may not be able to carry them, in which case it will have to sell some of the machines. It is no threat and doesn't hang on an answer: nine months on, if the rates are still up and the works clears next to nothing, that is what happens. The plain sentence still sounds like a threat.
- `plots`: that hands have nowhere to live in `F.at`, that they want `F.plots` for `F.amount` (about a third of the usual price), will build houses for hands on them, and keep `F.hands` hands on for `F.term`.
- `works`: that they would buy `F.works` from us as it stands for `F.amount`. Nothing else is promised.
- `ahead`: that prices are good and they don't expect it to last; will we buy `F.tonnes` of `F.good` a month at `F.fixed` a tonne for `F.term`; the gain is ours if it rises, and so is the loss if it falls.
- Also: new firms can have owners' names on them ("Tolley printworks"), and `idle` now comes from people whose money has lain for nine months.
- The text in `did`, and the news from sim/owners.mjs, is plain too.

**For Paper.** No new slider is needed. Two things would help:
- An owner's card: `temper(w, id).says`, their age, and `econ.owners[id].did` as a short history.
- The part `works` has no field to set. The panel shows it with only its name and Remove.

**Known faults**
- A farm can buy a neighbour's field when the neighbour is short of money, but it never came up in six regions.
- What wet and hill land bear, and what fruit, cows and grazing bring in, are from memory.
- `own` villas are let to nobody but still counted as homes with a family in them.
- From memory, not looked up: what draining, threshers, boring and carts cost and bring in.
