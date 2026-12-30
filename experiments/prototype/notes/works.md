# kits/works: where it stands

Second worker, 29 December. Everything on the list is done.
- Kits: mill, pit, kiln, foundry, brewery, market, farmyard, barn (works.mjs registers them). Model: weir (works-weir.mjs, raiseWeir). README has the signatures, state.work and smoke.
- works-ruin.mjs: lighter copy of the damage pass. look-works.mjs: pictures and checks. look-works-count.mjs: triangles by surface and state.
- Waiting on others: sim writes state.work; view draws s.info.smoke; world bakes raiseWeir().
- Known faults: foundry and brewery look much the same busy or idle from far off until smoke is drawn. Farmyards share one plan, mirrored, with the barn, rickyard and house turned about. The tip's runs are straight-edged close up. Pit and mill ponds are flat. People and beasts stand still. Not yet seen in the live renderer.
