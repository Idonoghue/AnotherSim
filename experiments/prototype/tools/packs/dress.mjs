// As pour.mjs, with a drawing for each of its kits and styles, for tools that raise buildings.
//   dress(game) -> undo()
import { play } from '../../kits/index.mjs';
import { voices } from '../../trade/voices.mjs';

export function dress(G) {
  const back = [play(G), voices(G)];
  return () => back.reverse().forEach(f => f());
}
