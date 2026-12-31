// All trades and diggings. As data:
//   "brewery": { "makes": "beer", "uses": { "grain": 0.2, "coal": 0.1 }, "work": 0.12, "hands": 26, "kit": "brewery" }
import { WAYS, DIG } from '../../../../docs/design/models/goods-1900.mjs';
import { recipe } from '../../sim/money.mjs';
import { KIT } from '../../sim/index.mjs';

/** @type {import('../../contracts').Table<import('../../contracts').Trade>} */
export default Object.fromEntries([
  ...Object.entries(WAYS).map(([id, [makes, uses, also]]) => {
    const { work, usual } = recipe(id),
      [kit, small] = [KIT(id), KIT(id, 1)];
    return [
      id,
      { makes, uses, ...(also ? { also } : {}), work, hands: usual, kit, ...(small !== kit ? { small } : {}) },
    ];
  }),
  ...Object.entries(DIG).map(([id, [work, digs]]) => [
    id,
    { makes: id, work, hands: recipe(id).usual, digs, plant: recipe(id).plant, kit: KIT(id) },
  ]),
]);
