// For the tools: a loaded game put in the place of today's, as the page does it (page/start/keep.mjs), for games
// without
// a picture: the registries, and how a mod's owners write. No drawing is loaded. Whoever draws takes dress.mjs.
//   pour(game) -> undo()
import { use } from '../../core/game.mjs';
import { voices } from '../../trade/voices.mjs';

export function pour(G) {
  const back = [use(G), voices(G)];
  return () => back.reverse().forEach(f => f());
}
