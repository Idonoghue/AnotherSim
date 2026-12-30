# Painted signs on gables

43 signs, one to three lines (parted by /), at most eleven characters a line with spaces. Characters used: `&'ABCDEFGHIKLMNOPRSTUVWY` and the space.

- The kind is the building's kit, and for a shop the trade that homes-shop.mjs gives it (`s.info.trade`), so that the gable doesn't contradict the shop front.
- Owner: only if that party is in `world.parties` and still owns an open works. Otherwise take another of the same kind.
- kits/blank.mjs paints only shops and inns today. The last five are for the works' own walls, if they are ever painted.
- Not the same sign twice in one street.

| Kind | Sign | Owner |
|---|---|---|
| inn | TOLLEY'S / ALES | tolley |
| inn | TOLLEY'S / FINE ALES / & STOUT | tolley |
| inn | GOOD / STABLING |  |
| inn | WINES / & SPIRITS |  |
| inn | LIVERY / AND BAIT / STABLES |  |
| inn | DINNERS / & TEAS |  |
| inn | WELL AIRED / BEDS |  |
| inn | COMMERCIAL / HOTEL |  |
| shop, grocer | TEAS & / PROVISIONS |  |
| shop, grocer | FAMILY / GROCER |  |
| shop, grocer | TEA DEALER / & GROCER |  |
| shop, grocer | HAMS / & BACON |  |
| shop, grocer | COFFEE / ROASTED / DAILY |  |
| shop, butcher | FAMILY / BUTCHER |  |
| shop, butcher | PORK / BUTCHER |  |
| shop, baker | BREAD / & FLOUR |  |
| shop, baker | BAKER & / CORN DEALER |  |
| shop, draper | DRAPER / & HOSIER |  |
| shop, draper | MILLINERY / & MANTLES |  |
| shop, draper | FAMILY / MOURNING |  |
| shop, draper | PALLISTER / LINENS / HOLM WEIR | pallister |
| shop, ironmonger | FURNISHING / IRONMONGER |  |
| shop, ironmonger | LAMPS / OIL & PAINT |  |
| shop, ironmonger | TOOLS / & CUTLERY |  |
| shop, ironmonger | CYCLES / REPAIRED |  |
| shop, ironmonger | OCKENDEN / STOVES / & GRATES | ockenden |
| shop, chemist | CHEMIST / & DRUGGIST |  |
| shop, chemist | DISPENSING / CHEMIST |  |
| shop, chemist | HORSE / & CATTLE / MEDICINES |  |
| shop, boots | BOOT & SHOE / MAKER |  |
| shop, boots | BOOTS / REPAIRED |  |
| shop, boots | LEATHER / & GRINDERY |  |
| shop, general | GENERAL / STORES |  |
| shop, general | COAL & COKE |  |
| shop, general | TOBACCO / & SNUFF |  |
| shop, general | CROCKERY / & GLASS |  |
| shop, general | CORN / & SEEDS |  |
| shop, general | BROOME / COLLIERY / HOUSE COAL | broome |
| brewery | TOLLEY / BREWER | tolley |
| foundry | OCKENDEN / IRONFOUNDER | ockenden |
| mill | PALLISTER / LINEN MILL | pallister |
| pit | BROOME / COLLIERY | broome |
| kiln | LORRIMER / BRICKMAKER | lorrimer |
