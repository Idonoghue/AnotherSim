// What the game of 1904 brings, put into the registries as soon as this is loaded (kits/index.mjs does, so whoever has
// buildings has goods and trades too). Everything else in this folder is still a trial, wrapped round the code of
// today.
import { enter } from '../../core/game.mjs';
import goods from './goods.mjs';
import land from './land.mjs';
import trades from './trades.mjs';
import '../../kits/cards.mjs';

enter('goods', goods);
enter('land', land);
enter('trades', trades);
