// How a street or a road of the record is laid, for whoever draws it: a place's picture (scape.mjs), and the view, when
// one has been laid anew since (view/paving.mjs). The record has its surface and wear; the footway and the kerb follow
// from the entry of the surface.
import { G } from '../core/game.mjs';
const walkOf = id => {
  const { footway = 'gravel', kerb = 'none' } = G.surfaces[id] ?? {};
  return { pave: footway, kerb };
};
export const lookOf = s => ({
  surface: s.surface,
  wear: s.wear ?? 0.3,
  ...(s.pave ? { pave: s.pave, kerb: 'none' } : s.walk ? walkOf(s.surface) : { pave: undefined, kerb: 'none' }),
});
// In the picture of a place. Beside a road there is grass, out in the country as in a village, but where setts are laid
// there is a footway; and so there is in a village beside whatever else has a kerb
export const laidIn = (place, s, beyond) => ({
  ...lookOf(s),
  ...(s.cls === 'road' &&
  s.surface !== 'setts' &&
  (beyond || (place !== 'marrable' && !(s.surface.includes(':') && G.surfaces[s.surface]?.kerb === 'stone')))
    ? { pave: 'verge', kerb: 'none' }
    : {}),
});
