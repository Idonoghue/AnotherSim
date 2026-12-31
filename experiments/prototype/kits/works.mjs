// The workplaces of 1850 to 1904. Each kit's file holds its styles and rules; works-parts.mjs holds what they share,
// works-ruin.mjs the damage.
import { mill, MILL } from './works-mill.mjs';
import { pit, PIT } from './works-pit.mjs';
import { kiln, KILN, foundry, FOUNDRY, brewery, BREWERY } from './works-town.mjs';
import { market, MARKET, turned } from './market.mjs';
import { farmyard, FARMYARD, barn, BARN, common, COMMON } from './works-farm.mjs';
// name: { make(s, r, W, D, st) -> height, W, D, styles: { name: { built: [from, to] } }, tough?, stretch?: [least,
// most], uses: [...], homes?(W, D, st), smokes?: 0 never, 2 even when idle (somebody's kitchen), poly?: true to be
// given the plot's true outline, whole?: true if it covers all of the plot, or (poly, street) => the way it is turned,
// see raise.mjs }
export const ADD = {
  mill: { make: mill, W: 80, D: 55, styles: MILL, tough: 1.2, stretch: [0.7, 1.3], uses: ['works'] },
  pit: { make: pit, W: 110, D: 80, styles: PIT, tough: 1.2, stretch: [0.75, 1.25], uses: ['works'] },
  kiln: { make: kiln, W: 60, D: 50, styles: KILN, tough: 1.2, uses: ['works'] },
  foundry: { make: foundry, W: 50, D: 40, styles: FOUNDRY, tough: 1.2, uses: ['works'] },
  brewery: { make: brewery, W: 38, D: 34, styles: BREWERY, tough: 1.2, uses: ['works'] },
  market: {
    make: market,
    W: 45,
    D: 45,
    styles: MARKET,
    tough: 1,
    smokes: 0,
    poly: true,
    whole: turned,
    uses: ['civic', 'open'],
  },
  farmyard: {
    make: farmyard,
    W: 60,
    D: 54,
    styles: FARMYARD,
    tough: 1,
    smokes: 2,
    stretch: [0.9, 1.12],
    poly: true,
    whole: true,
    uses: ['farm'],
  },
  common: {
    make: common,
    W: 8,
    D: 10,
    styles: COMMON,
    tough: 0.9,
    smokes: 0,
    stretch: [0.8, 1.25],
    uses: ['home', 'farm'],
  },
  barn: { make: barn, W: 24, D: 20, styles: BARN, tough: 0.9, smokes: 0, uses: ['farm'] },
};
