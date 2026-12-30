# Settling: where it stands
- DONE and installed: kits/years.mjs (clock of a plot, steps), kits/homes-yard.mjs, all home kits, all works kits except the market; sim/settling.mjs, called from one line in month(); README "What gathers on a plot".
- Checked on seeds 1 to 3: sim/check, trade/check, every building of the region raised, both kit checks with settled at 0, 1, 3, 8, 20 and 50. Once settled, every kit but the pit (its tip goes on growing) still holds every triangle of the committed one: `node out/settle-same.mjs <kit>` against out/before/.
- Marrable: about 3 changes a month from settling by itself, never more than 3.
- Money: what a builder would quote for stands from the first day; the rest is own work or comes out of repairs already paid.
- For Life: the first day of a finished house has trodden earth all over, sand, broken and spare bricks, offcuts, planks to the door and a privy. Everything there is drawn by bare(), leavings() and trod() in kits/homes-yard.mjs.
- out/settle-tree.sh makes a snapshot of everybody's work for long tests; `node gpu.mjs node out/settle-live.mjs cray` runs the live test in it.
- Known: a bare patch, a shed or a porch comes in one step; only fences, beds, flowers, hedges and trees come bit by bit.
- (first round, may be in by now) **ASK OF LOOK, needed for this to look right in the game:** in view/index.mjs, settle(), the last line should be `plough(poly, { use: 'lawn', foot: m.foot, slabs: m.slabs })`. Without `use: 'lawn'` the ground under a rebuilt plot is only ever painted over, never cleared, so builders' mud never goes green again. Tried in my snapshot, with pictures: out/settle-live-*-years.png.

## Third round: creepers and walls (30 December)
- DONE and installed: kits/weather.mjs, used by every home kit through within() in homes-more.mjs. Sheds, porches, lean-tos and small works sheds go up in three stages (building(), staged(), risen() in years.mjs). Copies of my files: out/settling/kits/.
- **For Country, kits/works-farm.mjs** (tested in a snapshot, farmyard check clean): `import { onHouse } from './weather.mjs';` and, in farmyard(), just before the last `neglect(c, { blocks })`:
  `onHouse(c, { box: [H.x0, H.y0, H.x1, H.y1], z: fl * fh, axis: end ? 'y' : 'x', rise: hs * (hm ? .56 : .44), wall: Y.wall, kit: 'farmhouse', much: 1.2 });`
- **For Look, leaves on walls**: all go through sprig() in kits/weather.mjs, over a dark skin of leaf quads made in grow(). Each has leafSeed(brightness, the way the wall looks, sort). What I need from a cluster: it lies flat on a wall, about .27 to .45 m across, thicker low down. Ivy: evergreen all year, sort 'evergreen'. Virginia creeper: crimson from mid September, bare by November, KIN 'creeper' ('beech' until then). Wisteria: bare in winter, bloom in May, KIN 'wisteria' ('garden' until then). Vine and rose: 'garden'. The stems are ordinary bark and stay all winter.
- Pictures: `node kits/look-homes.mjs village cottage 5,20,60,60e14`; `node gpu.mjs node out/settling/live.mjs after|before marrable` (after = out/settle-tree.sh snapshot, before = the same with clothe() switched off). Counts: out/settling/count.mjs, sides.mjs.

## Yards and gardens, "nothing may look low-poly" (30 December)
- DONE: cabbages, root rows, beans, flowers, hedges, washing, sheds and privies, timber fences, butts, barrels, log piles, hens, coal, sand (kits/homes-yard.mjs); heaps, crates, bales, pitwood, wagon loads (kits/works-parts.mjs). warp() in years.mjs puts anything out of true.
- **For Look**: stuff('new', 'old') in homes-yard.mjs takes a new material as soon as TYPES has its name: cloth (washing), rough (staves, cut log ends), bark (logs), heap (coal), hide (hens). Things that should be lit round carry `round: 1` on their material; nothing reads it yet. Not switched yet, because they are made with c.m in works-parts: crates and wagons (rough), pitwood (bark), casks (rough, round), coal and spoil (heap).
- With `notes` set, raise() still gives washing as plain squares, because life/site-work.mjs measures them.
- NOT DONE: wheelbarrows, shop goods and the shop cart, wagon bodies, iron pots; the leaves of creepers are still single triangles until Look's clusters are in.
- Pictures: out/weather-marrable-close-june-after.png, out/weather-cray-close-june-after.png; `node out/settling/close.mjs cottage:8 terrace:9:60:0 ppm=30`.

## Last round (29 December, night)
- **How I work now**: a private copy, out/settling/tree. `out/settling/work.sh new` makes it, `check` runs every check in it, `save` copies my files to the shared folder only if those checks passed on exactly these files and nobody has changed the shared ones since `new`.
- Both kit checks now pack each model with packMesh(), near and at thin .25. Put the old fault back and look-homes.mjs check fails.
- Leaves on walls are cards (sprig() in kits/weather.mjs), over a dark skin that never reaches the edge. Virginia creeper and wisteria use KIN 'creeper' and 'wisteria'.
- **smart()** in kits/weather.mjs: 36 in a hundred houses are kept as new. No creeper, roof `old` at most .22, fainter marks on the walls. Not when empty or let go.
- Sides the usual camera sees weigh up to twice as much when a plant is given its wall: shown().
- Shop awnings: awning() in kits/homes-shop.mjs.
- **For Surfaces**, what kits/weather.mjs does to walls, after the kit has drawn them: it copies the wall's material and changes only these. `ivy`: north walls `old * (.03 + .19 * damp)`, garden walls `old * (.05 + .2 * damp)`, which the shader draws as green low down. `soot`: chimney stacks `.12 + .28 * old`. `c`: walls in smoky places up to 16 in a hundred darker, copings towards moss. `age` is never touched, and `old` only on the roofs of smart houses. mend() adds up to three patches a building, flat quads 14 mm out from the wall, `old` cut to a third. It finds walls by `part` on the material ('wall', 'stack', 'garden', 'cope') or by type brick, stone or clap, and openings by type glass or `hole: 1`. Please keep `part` and `hole` in paints() and chimney().
- SAVED to the shared files, 29 December about 23:20, after a full pass of work.sh check: ready for Look to draw the places again.
- Under a gutter old plants lean out past it, since that is what shows from above. Cray in the wide view is still quiet: it is seen best from about 9 px a metre.
- NOT DONE: names on awnings, because the `sign` lettering is 38 cm high and a valance about 20. Goods behind shop glass are flat patches still. `m.pale`, `m.plank` and `m.tarred` in the works are the old `wood`.

## Last touch: flatter creepers (29 December, late)
- kits/weather.mjs only. PLANTS now has `thick` (depth of the coat, metres), `open` (share of wall showing through) and `tip` (how far a spray turns from the wall). To make a plant fuller or thinner, change those.
- Ivy and Virginia creeper lie flat, go round corners, are darker inside and lighter at the rim, with single runners ahead. Wisteria, vine and roses are looser, with stems showing.
- `aged` in grow(): about 22 in a hundred of full-grown plants over 48 years bulge at the top or lean over a gutter. No others do.
