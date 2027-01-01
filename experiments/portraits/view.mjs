// What of a sitter is shown in a box of that size, and every mask at the size it is drawn at. A small box comes closer:
// at 62 x 76 there is only room for the face.
import { at, blur, clamp, make, mix, step } from './image.mjs';
export const crop = (s, W, H) => {
  const near = 1 - step(76, 215, H), // 0 at 300, 1 at 76
    [cx, cy, ch] = s.close,
    h0 = mix(s.H, ch, near),
    w = Math.min(s.W, (h0 * W) / H),
    h = (w * H) / W;
  let x = mix(s.W / 2, cx, near) - w / 2,
    y = mix(s.H / 2, cy, near) - h / 2;
  x = clamp(x, 0, s.W - w);
  y = clamp(y, 0, s.H - h);
  return { x, y, w, h };
};
export function view(s, W, H, w) {
  const c = crop(s, W, H),
    h = Math.round((w * H) / W),
    k = w / c.w,
    kept = {};
  w = Math.round(w);
  const g = (name) => {
    if (kept[name]) return kept[name];
    const src = typeof name === 'string' ? s[name] : name,
      q = k < 0.7 ? blur(src, 0.42 / k) : src;
    return (kept[name] = make(w, h, (x, y) => at(q, c.x + (x + 0.5) / k - 0.5, c.y + (y + 0.5) / k - 0.5)));
  };
  const to = ([x, y]) => [(x - c.x) * k, (y - c.y) * k];
  // The egg of the head: middle and half sizes
  const m = s.marks,
    xs = m.contour.map((q) => q[0]),
    l = Math.min(...xs),
    r = Math.max(...xs),
    eye = (m.leftEye[0][1] + m.rightEye[0][1]) / 2,
    chin = Math.max(...m.contour.map((q) => q[1])),
    nose = m.crest[Math.floor(m.crest.length / 2)] ?? [(l + r) / 2, eye],
    e = to([mix((l + r) / 2, nose[0], 0.5), eye + 30]);
  return { w, h, k, c, g, to, egg: [e[0], e[1], ((r - l) / 2) * k, (chin - eye) * 1.25 * k] };
}
// Cuts a finished 960 x 1200 picture to a box
export function shown(s, pic, W, H, px = 1) {
  const c = crop(s, W, H),
    o = document.createElement('canvas'),
    q = pic.width / s.W;
  o.width = W * px;
  o.height = H * px;
  const x = o.getContext('2d');
  x.imageSmoothingQuality = 'high';
  // In halves, or fine lines turn to dust
  let src = pic,
    r = [c.x * q, c.y * q, c.w * q, c.h * q];
  while (r[2] > o.width * 2) {
    const t = document.createElement('canvas');
    t.width = Math.ceil(r[2] / 2);
    t.height = Math.ceil(r[3] / 2);
    const z = t.getContext('2d');
    z.imageSmoothingQuality = 'high';
    z.drawImage(src, ...r, 0, 0, t.width, t.height);
    src = t;
    r = [0, 0, t.width, t.height];
  }
  x.drawImage(src, ...r, 0, 0, o.width, o.height);
  return o;
}
