// The uses of land: what a hectare gives in a year. As data: "corn": { "gives": "grain", "tonnes": 1.97, "work": 1.7 }
import { LAND } from '../../../../docs/design/models/goods-1900.mjs';

/** @type {import('../../contracts').Table<import('../../contracts').LandUse>} */
export default Object.fromEntries(
  Object.entries(LAND).map(([good, [tonnes, work]]) => [good, { gives: good, tonnes, work }]),
);
