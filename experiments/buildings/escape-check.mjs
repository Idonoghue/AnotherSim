// node gpu-run.mjs orbit escape
// Deliberately magnify the wall while keeping the incident's shadow texel
// size and filter. Only change the caster list, even in the control.
import { Scene, rng, faces } from './core.mjs';
import { mats, punched, fireEscape } from './parts.mjs';
import { LIGHT } from './light.mjs';
import { END, sun } from './orbit-gl.mjs';

export async function escapeCheck(g, post) {
  const wall = new Scene(), steel = new Scene(), r = rng(173);
  const front = s => faces(s, -6, 0, 6, 8)[0];
  punched(front(wall), mats(wall, r, {}, { hex: 0xa56950 }), r, { roll: rng(19) }, 0, 16, 5,
    { n: 4, win: [1.2, 1.85], mull: 1 });
  fireEscape(front(steel), mats(steel, r, {}), 4.5, 3.2, 16, 3.2);
  const panel = g.upload(wall), escape = g.upload(steel);
  const both = [panel, escape];
  const vol = g.bakeVolume(both, [-6, -2, -1], [6, 2, 17], .35);
  const items = both.map(m => ({ m, vol }));
  const mid = [0, 0, 8], ppm = 74, w = 640, h = 592;
  const a = .16, b = .21, c = Math.cos, s = Math.sin;
  const cam = { ppm, right: [c(a), s(a), 0], fwd: [-s(a)*c(b), c(a)*c(b), -s(b)],
    up: [-s(a)*s(b), c(a)*s(b), c(b)] };
  const v = { w, h, u0: -w / 2 / ppm, v1: mid[2] * c(b) + h / 2 / ppm };
  const result = [];
  for (const t of [0, END]) {
    const shots = [];
    for (const cast of [false, true]) {
      const target = g.live(items, v, cam, sun(t), LIGHT.day,
        { mid, R: 117, shadow: 2048, casters: cast ? both : [panel] });
      const { data } = g.read(target);
      await post(`/save?name=escape-${t}-${cast ? 'cast' : 'off'}&w=${w}&h=${h}`, data);
      shots.push(data);
    }
    // Projected steel ends before x = 1.6 m. Any darkening farther
    // right is on the building, independent of shading on the steel.
    let darker = 0;
    for (let y = 0; y < h; y++) for (let x = Math.ceil(w / 2 + 1.6 * ppm); x < w; x++) {
      const i = (y * w + x) * 4;
      if (shots[0][i] - shots[1][i] > 12) darker++;
    }
    if (darker < 100) throw Error('Missing fire escape shadow at t=' + t);
    result.push({ t, darker });
  }
  g.sync();
  return { triangles: steel.n, w, h, result };
}
