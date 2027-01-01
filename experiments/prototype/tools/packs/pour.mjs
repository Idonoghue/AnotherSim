// For the tools: a loaded game put in the place of today's, as the page does it (page/start/keep.mjs). Registries and
// drawings through kits/index.mjs, and how a mod's owners write through trade/voices.mjs.
//   pour(game) -> undo()
import { play } from '../../kits/index.mjs';
import { voices } from '../../trade/voices.mjs';

export function pour(G) {
  const back = [play(G), voices(G)];
  return () => back.reverse().forEach(f => f());
}
