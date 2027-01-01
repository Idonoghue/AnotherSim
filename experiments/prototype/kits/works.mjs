// The workplaces of 1850 to 1904. Each kit's file holds its styles and rules; works-parts.mjs holds what they share,
// works-ruin.mjs the damage.
import { mill, MILL } from './works-mill.mjs';
import { pit, PIT } from './works-pit.mjs';
import { kiln, KILN, foundry, FOUNDRY, brewery, BREWERY } from './works-town.mjs';
import { market, MARKET, turned } from './market.mjs';
import { farmyard, FARMYARD, barn, BARN, common, COMMON } from './works-farm.mjs';
// name: { make(s, r, W, D, st) -> height, styles: { name: numbers that the drawing goes by }, tough?, smokes?: 0 never,
// 2 even when idle (somebody's kitchen), poly?: true to be given the plot's true outline, turn?(poly, street) => the
// way
// it is turned, if it covers all of its plot and isn't squared to the street: see raise.mjs }
// How large it is, what it is for and the years of its styles are on its card (packs/base-1904/kits.mjs).
export const ADD = {
  mill: { make: mill, styles: MILL, tough: 1.2 },
  pit: { make: pit, styles: PIT, tough: 1.2 },
  kiln: { make: kiln, styles: KILN, tough: 1.2 },
  foundry: { make: foundry, styles: FOUNDRY, tough: 1.2 },
  brewery: { make: brewery, styles: BREWERY, tough: 1.2 },
  market: { make: market, styles: MARKET, tough: 1, smokes: 0, poly: true, turn: turned },
  farmyard: { make: farmyard, styles: FARMYARD, tough: 1, smokes: 2, poly: true },
  common: { make: common, styles: COMMON, tough: 0.9, smokes: 0 },
  barn: { make: barn, styles: BARN, tough: 0.9, smokes: 0 },
};
