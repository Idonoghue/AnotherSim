// The street lamp of 1904. view/night.mjs has an electric one ready, for the whole region at once.
import { LAMPS } from '../../view/night.mjs';

/** @type {import('../../contracts').Table<import('../../contracts').Lamp>} */
export default { gas: { for: ['lamp'], colour: LAMPS.gas.hue, reach: LAMPS.gas.reach } };
