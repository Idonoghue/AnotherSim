// What the game of 1904 brings, put into the registries as soon as this is loaded (kits/index.mjs does, so whoever has
// buildings has goods and trades too). Everything else in this folder is still a trial, wrapped round the code of
// today.
import { G, enter } from '../../core/game.mjs';
import gazettes from './gazettes.mjs';
import goods from './goods.mjs';
import jobs from './jobs.mjs';
import kits from './kits.mjs';
import land from './land.mjs';
import marrable from './regions/marrable.mjs';
import large from './regions/marrable-large.mjs';
import scenarios from './scenarios.mjs';
import signs from './signs.mjs';
import surfaces from './surfaces.mjs';
import timelines from './timelines.mjs';
import trades from './trades.mjs';
import paper from './paper/index.mjs';

for (const [kind, entries] of Object.entries({
  goods,
  land,
  trades,
  kits,
  signs,
  surfaces,
  jobs,
  timelines,
  scenarios,
  gazettes,
}))
  enter(kind, entries);
enter('regions', { marrable, 'marrable-large': large });
// Of all its words only the newspaper's are played with already: trade/press/say.mjs asks for them by their keys
enter('words', { say: paper });
G.packs.push({ id: 'base', name: 'The Marrable Country, 1904', version: '1.0.0' }); // as pack.json has it
