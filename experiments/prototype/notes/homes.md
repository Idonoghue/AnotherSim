# Homes and town buildings (kits/homes*.mjs, kits/look-homes*.mjs)

- Done and registered in `kits/homes.mjs`: cottage, villa, terrace, shop, inn, church, school, station. One file each, `kits/homes-<kit>.mjs`; shared parts in homes-parts.mjs, homes-more.mjs, homes-yard.mjs.
- Homes: cottage 1, villa 1, shop 1, inn 1, terrace round(width / 4.9) and at least 2; church, school and station none.
- Look: `node kits/look-homes.mjs styles|sheet|states|pair|sizes|one|check <kit>`; on real plots: `node kits/look-homes-world.mjs view marrable villa 14 55 8`; every building through raise(): `node kits/look-homes-world.mjs`.
- `within()` in homes-more.mjs wraps every kit so nothing solid leaves the plot. `st.raw` turns it off, for the check only.
- The station's rails run edge to edge at y = railY(D) (homes-station.mjs), running line first, then siding.
- Known faults: a terrace that stands empty three years or more can cost 11,000 triangles, because the shared damage pass splits it. Terraces on plots of different styles do not share a building line. Not yet looked at in the live view.
