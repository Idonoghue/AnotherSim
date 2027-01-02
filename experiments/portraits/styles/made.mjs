// The modelled head of head.mjs: as it is, cut in wood, and struck in bronze.
import { G, blur, canvas, clamp, clouds, make, map, mix, mix3, noise, paint, pen, step } from '../image.mjs';
import { MADE, modelled, trace } from '../head.mjs';
import { down } from './drawn.mjs';
import { woodcut } from './printed.mjs';
import { shown } from '../view.mjs';

const kept = new Map();
export const from = (s) => {
  const who = s.made ?? MADE[s.key],
    k = JSON.stringify(who);
  if (!kept.has(k)) kept.set(k, { ...modelled(s.key, who), name: s.name, post: s.post });
  return kept.get(k);
};
// Standing before a studio's grey cloth
export function model(s0, W, H, px) {
  const s = from(s0),
    pic = paint(s.W, s.H, (x, y, i) => {
      const a = s.look[i * 4 + 3] / 255,
        r = Math.hypot((x / s.W - 0.4) * 1.2, (y / s.H - 0.38) * 0.9),
        n = (clouds(x / 130, y / 200, 4) - 0.5) * 0.1,
        wall = [0.5, 0.45, 0.37].map((v) => clamp(v * (1.12 - r * 0.95) + n));
      return [0, 1, 2].map((j) => mix(wall[j], s.look[i * 4 + j] / 255, a));
    });
  const o = shown(s, pic, W, H, px),
    x = pen(o);
  x.strokeStyle = '#efe5cd';
  x.lineWidth = (H > 90 ? 8 : 5) * px;
  x.strokeRect(0, 0, W * px, H * px);
  return o;
}
export const made = (s, W, H, px) => woodcut(from(s), W, H, px);

// A plaquette: the head from the side in low relief, as engravers struck them for jubilees about 1900
export function medal(s0, W, H, px) {
  const who = { ...(s0.made ?? MADE[s0.key]), turn: -Math.PI / 2, nod: 0 },
    over = H < 200 ? 3 : Math.max(1, Math.ceil(2 / px)),
    w = Math.round(W * px * over),
    h = Math.round(H * px * over),
    u = W / w,
    tiny = H < 90,
    zoom = tiny ? 2.75 : 3.3,
    nn = trace(who, w, h, 2, zoom),
    on = blur(make(w, h, (x, y, i) => (nn[i * 4 + 2] > 0 ? 1 : 0)), 0.8 / u),
    flat = 0.55,
    NX = blur(make(w, h, (x, y, i) => (nn[i * 4 + 2] > 0 ? nn[i * 4] / 127.5 - 1 : 0)), 0.3 / u),
    NY = blur(make(w, h, (x, y, i) => (nn[i * 4 + 2] > 0 ? nn[i * 4 + 1] / 127.5 - 1 : 0)), 0.3 / u),
    // The edge of the relief rises out of the field
    rise = blur(on, 1.5 / u),
    deep = blur(make(w, h, (x, y, i) => NY.d[i] * 0.5 + on.d[i] * 0.5), 2 / u);
  const T = canvas(w, h),
    t = pen(T);
  t.fillStyle = '#fff';
  const m = tiny ? 2 : H < 200 ? 4 : 8,
    name = (s0.name ?? '').toUpperCase();
  if (!tiny) {
    t.textAlign = 'center';
    t.font = `${(H > 200 ? 15 : 8.5) / u}px OSB`;
    t.letterSpacing = (H > 200 ? 2.4 : 0.9) / u + 'px';
    t.fillText(name, w / 2, h - (H > 200 ? 20 : 10) / u, w * 0.84);
  }
  const text = blur(map(G(w, h, Float32Array.from({ length: w * h }, (_, i) => 0)), (v) => v), 0),
    td = t.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) text.d[i] = td[i * 4 + 3] / 255;
  const foot = tiny ? 0 : (H > 200 ? 40 : 19) / u;
  // Height of everything that isn't the head: field, rim, letters
  const rest = blur(
    make(w, h, (x, y, i) => {
      const X = x * u,
        Y = y * u,
        r = Math.min(X, Y, W - X, H - Y);
      return 2.0 * (1 - step(m * 0.55, m, r)) + text.d[i] * 0.75 + (foot ? 0.7 * (Math.abs(y - (h - foot)) < 0.7 / u ? 1 : 0) : 0) + 0.35 * clouds(X / 9, Y / 9, 3) + 0.12 * noise(X / 1.3, Y / 1.3, 4);
    }),
    0.45 / u,
  );
  const big = paint(w, h, (x, y, i) => {
    const X = x * u,
      Y = y * u,
      c = on.d[i] * (foot && y > h - foot ? 0 : 1),
      R = i + (x < w - 1 ? 1 : 0),
      D = i + (y < h - 1 ? w : 0);
    let nx = -(rest.d[R] - rest.d[i]) / u,
      ny = (rest.d[D] - rest.d[i]) / u;
    nx += -((rise.d[R] - rise.d[i]) / u) * 2.2 * (1 - c * 0.5);
    ny += ((rise.d[D] - rise.d[i]) / u) * 2.2 * (1 - c * 0.5);
    nx = mix(nx, NX.d[i] * flat * 1.7 + nx * 0.4, c);
    ny = mix(ny, NY.d[i] * flat * 1.7 + ny * 0.4, c);
    const l = Math.hypot(nx, ny, 1),
      a = nx / l,
      b = ny / l,
      z = 1 / l,
      dif = clamp(a * -0.52 + b * 0.62 + z * 0.58),
      sp = Math.pow(clamp(a * -0.3 + b * 0.36 + z * 0.885), 26),
      rub = clamp(0.35 + on.d[i] * 0.4 + (rest.d[i] > 1.2 ? 0.4 : 0) + (clouds(X / 14, Y / 14, 9) - 0.5) * 0.6),
      // Dark and greenish where no thumb comes, bright where many have been
      old = clamp(0.75 - dif * 0.9 + (clouds(X / 7, Y / 7, 12) - 0.5) * 0.5) * (1 - rub * 0.45);
    let col = mix3([0.15, 0.085, 0.035], [0.83, 0.58, 0.27], Math.pow(dif, 1.35));
    col = mix3(col, [0.2, 0.21, 0.14], old * 0.55);
    return [0, 1, 2].map((j) => clamp(col[j] + sp * [0.5, 0.4, 0.22][j] * (0.4 + rub)));
  });
  const o = down(big, W * px, H * px),
    q = pen(o);
  q.globalCompositeOperation = 'destination-in';
  q.beginPath();
  q.roundRect(0, 0, W * px, H * px, (tiny ? 2 : 4) * px);
  q.fill();
  return o;
}
