// Painted: a small oil on board, and a miniature in watercolour on ivory.
import { G, at, blendAngles, blur, canvas, clamp, clouds, dice, flow, hex, make, map, mix, mix3, noise, paint, pen, step } from '../image.mjs';
import { along } from '../lines.mjs';
import { coloured } from '../colour.mjs';
import { down, patches } from './drawn.mjs';
import { round } from './engraving.mjs';
import { view } from '../view.mjs';

const rgb = (c) => `rgb(${c.map((v) => Math.round(clamp(v) * 255)).join(',')})`;

// Brush over brush, broad ones first and fine ones only where the picture needs them, each with its bristles. A second
// canvas keeps how thick the paint lies, and light falls across it at the end
export function oil(s, W, H, px) {
  const w0 = Math.round(W * Math.max(px, W < 130 ? 5 : 3)),
    v = view(s, W, H, w0),
    { w, h, k } = v,
    col = coloured(s, v, { deep: 0.9 }),
    back = v.g('back'),
    skin = v.g('skin'),
    hair = v.g('hair'),
    beard = v.g('beard'),
    t = v.g('full'),
    q = [...s.key].reduce((a, c) => a + c.charCodeAt(0), 0);
  const dark = s.key === 'works' || s.key === 'staff' ? 1 : 0.9;
  const ref = [0, 1, 2].map(() => G(w, h));
  for (let i = 0; i < w * h; i++) {
    const x = (i % w) / w,
      y = ((i / w) | 0) / h;
    let c = col(i);
    // Behind: brown-olive, lighter beside the dark cheek
    const wall = mix3([0.2, 0.165, 0.11], hex(s.wall).map((z) => z * 0.92), clamp(1.15 - Math.hypot((x - 0.28) * 1.1, (y - 0.42) * 0.9) * 1.45 + (clouds(x * 4, y * 4, q) - 0.5) * 0.5));
    c = mix3(c, wall, clamp(back.d[i] * 1.1));
    const warm = 1 + 0.04 * (t.d[i] - 0.5);
    for (let j = 0; j < 3; j++) ref[j].d[i] = clamp(c[j] * [1.03, 0.985, 0.9][j] * warm * dark);
  }
  const hr = map(hair, (z, i) => Math.max(z, beard.d[i])),
    dir = blendAngles(w, h, [[flow(t, k * 7, k * 2).a, map(hr, (z, i) => 0.6 + z * 2)], [round(v, 1.0), map(skin, (z) => z * 0.8)], [make(w, h, (x, y) => 0.8 + 1.6 * (clouds(x / (60 * k) / 3, y / (60 * k) / 3, 3) - 0.5)), map(back, (z) => z * 1.6)]], k * 6),
    C = canvas(w, h),
    T = canvas(w, h),
    c = pen(C),
    z = pen(T);
  c.lineCap = z.lineCap = 'round';
  c.lineJoin = z.lineJoin = 'round';
  c.fillStyle = '#4a3a26';
  c.fillRect(0, 0, w, h);
  z.fillStyle = '#808080';
  z.fillRect(0, 0, w, h);
  const roll = dice(q * 77 + 5);
  const face = blur(map(skin, (a, i) => Math.max(a, hr.d[i])), k * 10);
  const important = make(w, h, (x, y) => {
    const e = s.marks;
    let m = 0;
    for (const p of [...e.leftEye, ...e.rightEye, ...e.outerLips, ...e.nose]) {
      const [a, b] = v.to(p);
      m = Math.max(m, Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * (26 * k) ** 2)));
    }
    return m;
  });
  for (const [size, blurBy, every, far, where] of [
    [46, 14, 0.5, 0, 0],
    [26, 8, 0.5, 0.035, 0],
    [14, 4, 0.5, 0.032, 0.05],
    [7.5, 1.8, 0.55, 0.034, 0.25],
    [4, 0.8, 0.62, 0.036, 0.5],
    [2.4, 0.3, 0.8, 0.03, 0.85],
  ]) {
    const r = size * k;
    if (r < 0.7) continue;
    const R = ref.map((g) => blur(g, blurBy * k)),
      now = c.getImageData(0, 0, w, h).data,
      gap = Math.max(1, r * every),
      list = [];
    for (let y = 0; y < h; y += gap)
      for (let x = 0; x < w; x += gap) {
        const X = clamp(x + (roll() - 0.5) * gap * 1.4, 0, w - 1),
          Y = clamp(y + (roll() - 0.5) * gap * 1.4, 0, h - 1),
          i = (Y | 0) * w + (X | 0);
        const care = Math.max(face.d[i] * 0.6, important.d[i]);
        if (care < where * 0.9) continue;
        const e = Math.hypot(...[0, 1, 2].map((j) => R[j].d[i] - now[i * 4 + j] / 255));
        if (e > far * (1.5 - care)) list.push([X, Y, i, roll()]);
      }
    list.sort((a, b) => a[3] - b[3]);
    for (const [X, Y, i] of list) {
      const base = [0, 1, 2].map((j) => R[j].d[i]),
        jit = (roll() - 0.5) * 0.045 * (1 - important.d[i] * 0.6),
        pts = [[X, Y]];
      let x = X,
        y = Y,
        dx = Math.cos(dir.d[i]),
        dy = Math.sin(dir.d[i]);
      if (roll() < 0.5) ((dx = -dx), (dy = -dy));
      const long = (size > 20 ? 3.2 : size > 6 ? 5 : 4) * r * (0.6 + roll() * 0.8),
        st = Math.max(1, r * 0.7);
      for (let l = 0; l < long; l += st) {
        x += dx * st;
        y += dy * st;
        if (x < 0 || y < 0 || x >= w || y >= h) break;
        const j = (y | 0) * w + (x | 0),
          d = Math.hypot(...[0, 1, 2].map((n) => R[n].d[j] - base[n]));
        if (d > 0.1 + size * 0.0015) break;
        let a = Math.cos(dir.d[j]),
          b = Math.sin(dir.d[j]);
        if (a * dx + b * dy < 0) ((a = -a), (b = -b));
        dx = dx * 0.45 + a * 0.55;
        dy = dy * 0.45 + b * 0.55;
        pts.push([x, y]);
      }
      if (pts.length < 2) pts.push([X + dx * r * 0.5, Y + dy * r * 0.5]);
      const n = r > 3 ? Math.min(9, Math.round(2 + r * 0.55)) : 1,
        nx = -dy,
        ny = dx,
        thick = 128 + (roll() - 0.35) * 90;
      for (let m = 0; m < n; m++) {
        const o = n === 1 ? 0 : (m / (n - 1) - 0.5) * r * 0.86,
          l = jit + (roll() - 0.5) * (n > 1 ? 0.05 : 0.02);
        c.strokeStyle = rgb(base.map((a) => a * (1 + l * 1.6) + l * 0.25));
        c.lineWidth = n === 1 ? r : (r / n) * 1.75;
        const line = (q) => {
          q.beginPath();
          pts.forEach(([a, b], f) => (f ? q.lineTo(a + nx * o, b + ny * o) : q.moveTo(a + nx * o, b + ny * o)));
          q.stroke();
        };
        line(c);
        const g = clamp(Math.round(thick + (roll() - 0.5) * 70), 40, 230);
        z.strokeStyle = `rgba(${g},${g},${g},.75)`;
        z.lineWidth = c.lineWidth;
        line(z);
      }
    }
  }
  const p = c.getImageData(0, 0, w, h).data,
    hg = z.getImageData(0, 0, w, h).data,
    u = W / w;
  const lie = G(w, h);
  for (let i = 0; i < w * h; i++) {
    const X = (i % w) * u,
      Y = ((i / w) | 0) * u;
    lie.d[i] = hg[i * 4] / 255 + 0.1 * noise(X / 0.9, Y / 0.9, 5);
  }
  const L = blur(lie, Math.max(0.5, 0.35 / u));
  const big = paint(w, h, (x, y, i) => {
    const r = i + (x < w - 1 ? 1 : 0),
      b = i + (y < h - 1 ? w : 0),
      light = ((L.d[i] - L.d[r]) * 0.7 + (L.d[i] - L.d[b]) * 1) * (0.55 / Math.max(0.35, u)) * 0.9,
      X = x * u,
      Y = y * u,
      // Old varnish: yellow, and cracked where the paint is thick
      crack = W > 130 ? step(0.035, 0.0, Math.abs(noise(X / 6.5, Y / 6.5, 31) - 0.5) + 0.02 * noise(X / 1.2, Y / 1.2, 32)) * step(0.5, 0.8, noise(X / 48, Y / 48, 33)) * 0.16 : 0,
      edge = 1 - 0.3 * (1 - step(0, 0.09, Math.min(X, W - X, Y, H - Y) / W));
    return [0, 1, 2].map((j) => clamp((p[i * 4 + j] / 255 + light) * (1 - crack) * edge * [1.04, 1.0, 0.9][j]));
  });
  return down(big, W * px, H * px);
}

// Thin colour on ivory, laid in small touches, in an oval of gilt brass under glass
export function miniature(s, W, H, px) {
  const over = W > 130 ? Math.max(1, 2 / px) : 4,
    f = { x: W * 0.5, y: H * 0.5, rx: W * 0.5 - 1, ry: H * 0.5 - 1 },
    rim = Math.max(3.4, W * 0.045),
    near = { ...s, close: [s.close[0], s.close[1] - 5, s.close[2] * 1.06] },
    v = view(near, W, H, W * px * over),
    { w, h, k } = v,
    u = 1 / (px * over),
    col = coloured(s, v),
    t = v.g('full'),
    back = v.g('back'),
    skin = v.g('skin'),
    hair = v.g('hair'),
    beard = v.g('beard'),
    coat = v.g('coat'),
    hr = map(hair, (q, i) => Math.max(q, beard.d[i])),
    roll = dice(91),
    dir = blendAngles(w, h, [[round(v, 0.7), map(skin, (q) => q)], [flow(t, k * 6, k * 1.5).a, map(hr, (q) => q * 3)], [-0.8, map(coat, (q) => q)], [0.9, back]], 2 / u),
    touch = along(blur(make(w, h, () => roll()), 0.45 / u), dir, 2.6 / u, 1);
  let m = 0;
  for (const q of touch.d) m += q / touch.d.length;
  let sd = 0;
  for (const q of touch.d) sd += (q - m) ** 2 / touch.d.length;
  sd = Math.sqrt(sd);
  const sky = s.key === 'staff' ? [[0.66, 0.7, 0.68], [0.5, 0.52, 0.46]] : s.key === 'candidate' ? [[0.72, 0.71, 0.62], [0.52, 0.55, 0.5]] : [[0.68, 0.69, 0.66], [0.45, 0.44, 0.38]];
  const big = paint(w, h, (x, y, i) => {
    const X = x * u,
      Y = y * u,
      a = (X - f.x) / f.rx,
      b = (Y - f.y) / f.ry,
      r = Math.sqrt(a * a + b * b),
      // how far inside the oval, in pixels
      deep = (1 - r) * Math.min(f.rx, f.ry) * 1.02;
    if (deep < -0.6) return [0, 0, 0, 0];
    const hide = clamp(deep + 0.6);
    if (deep < rim) {
      // The rim: a rounded band, a groove, an inner bead
      const q = deep / rim,
        n = Math.cos(Math.PI * (q < 0.68 ? q / 0.68 : (q - 0.68) / 0.32)),
        g = Math.atan2(b, a),
        l = 0.5 + 0.5 * n * Math.cos(g + 2.3),
        sh = Math.pow(clamp(l), 5) * 0.75,
        tar = (clouds(X / 5, Y / 5, 8) - 0.5) * 0.24 + (noise(X / 1.1, Y / 1.1, 9) - 0.5) * 0.08,
        groove = Math.abs(q - 0.68) < 0.06 ? 0.45 : 1,
        c = mix3([0.27, 0.17, 0.06], [0.83, 0.62, 0.28], clamp(l * 0.95 + tar));
      return [c[0] * groove + sh, c[1] * groove + sh * 0.92, c[2] * groove + sh * 0.66, hide];
    }
    let c = col(i);
    const st = clamp((touch.d[i] - m) / sd / 2.2, -1, 1);
    // Ivory shines through: everything lighter and thinner than in oil
    const ivory = [0.955, 0.925, 0.85],
      wall = mix3(sky[0], sky[1], clamp(0.25 + b * 0.55 + a * 0.25 + (clouds(X / 30, Y / 30, 4) - 0.5) * 0.5));
    c = mix3(c, wall, clamp(back.d[i] * 1.1));
    const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    c = c.map((q) => l + (q - l) * 1.12);
    const thin = mix(0.24, 0.1, coat.d[i]) + 0.1 * skin.d[i] * l;
    c = c.map((q, j) => mix(q, ivory[j], thin));
    const str = (0.07 + 0.06 * back.d[i] + 0.05 * hr.d[i]) * (1 - 0.45 * skin.d[i]);
    c = c.map((q) => q * (1 + st * str) + st * str * 0.12);
    // Shadow of the rim, and the glass
    const sh = 1 - 0.42 * (1 - step(rim, rim + W * 0.035, deep + (a + b) * 2.2));
    const glass = 0.2 * step(0.1, 0, Math.abs(Math.hypot(a + 0.22, b + 0.3) - 0.93) - 0.02) * step(-0.1, -0.7, a + b) * step(0.94, 0.8, r) + 0.07 * step(0.1, -1.2, a * 0.7 + b) ;
    return [...c.map((q) => clamp(q * sh + glass)), 1];
  });
  return down(big, W * px, H * px);
}
