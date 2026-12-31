// The layers of today keep to the contract already: each is a file of page/layers/, taken as it is.
import building from '../../page/layers/building.mjs';
import crowding from '../../page/layers/crowding.mjs';
import homes from '../../page/layers/homes.mjs';
import ownership from '../../page/layers/ownership.mjs';
import roads from '../../page/layers/roads.mjs';
import schools from '../../page/layers/schools.mjs';
import trade from '../../page/layers/trade.mjs';
import work from '../../page/layers/work.mjs';

/** @type {import('../../contracts').Table<import('../../contracts').Layer>} */
export default Object.fromEntries(
  Object.entries({ building, crowding, homes, ownership, roads, schools, trade, work }).map(([k, { id, ...layer }]) => [
    k,
    layer,
  ]),
);
