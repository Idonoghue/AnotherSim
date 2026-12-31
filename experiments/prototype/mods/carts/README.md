# Streets for carts

Which streets are worst for carts? A layer paints every street in a town by how hard a horse has to pull on it, and a sheet about each town lists its six hardest, each with the pounds of pull for a ton.

| File | What it is |
|---|---|
| `pulls.mjs` | The reckoning, for both |
| `layers/streets.mjs` | The layer: easy, heavy, worst |
| `sheets/town.mjs` | The sheet |

**What counts:** what the street is laid with, its steepest 40 metres, and wear. Heavy is a twentieth of the load, worst a tenth.

**What it leans on:** a layer can't paint a street, so the plots along it are painted. A street with no plot on it can't be painted: the sheet lists it all the same, and counts it apart if it is one of the worst. Lanes with nothing on them are left out. Tracks to farms outside the towns are left out, and so are the roads between towns, which the layer Roads has. The game doesn't wear out streets, only roads between towns, so a stretch of street that belongs to such a road is taken to be as worn as the road.

**Guessed:** the pull on each surface, and on a surface of another mod that isn't in the list, which counts as gravel. How many carts use a street isn't known to the game, so it isn't in it, nor is width.

It changes nothing in the game, so it can be added to a game under way and taken out again.
