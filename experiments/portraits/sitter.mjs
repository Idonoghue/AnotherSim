// A photograph made ready: even tones without specks, and soft masks of what is what. Every style from a photograph
// starts from this.   const s = await sitter('finance')
import { G, alpha, area, blur, canvas, clamp, fit, grey, like, make, map, mix, pen, share, step } from './image.mjs';
import { PEOPLE } from './areas.mjs';
const CAST = '/experiments/prototype/out/portraits/cast/';
const kept = new Map();

// Takes out dust and scratches: whatever is far from the middle value around it and small
function dust(g, r, far, where) {
  const { w, h, d } = g,
    o = new Float32Array(d),
    bins = 64,
    n = new Uint16Array(bins);
  for (let y = 0; y < h; y++) {
    n.fill(0);
    const a = Math.max(0, y - r),
      b = Math.min(h - 1, y + r);
    let total = 0;
    for (let Y = a; Y <= b; Y++) for (let x = 0; x < r; x++) (n[(d[Y * w + x] * 63.99) | 0]++, total++);
    for (let x = 0; x < w; x++) {
      if (x + r < w) for (let Y = a; Y <= b; Y++) (n[(d[Y * w + x + r] * 63.99) | 0]++, total++);
      if (x - r - 1 >= 0) for (let Y = a; Y <= b; Y++) (n[(d[Y * w + x - r - 1] * 63.99) | 0]--, total--);
      let c = 0,
        m = 0;
      while ((c += n[m]) < total / 2) m++;
      const i = y * w + x,
        v = (m + 0.5) / 64,
        k = step(far * 0.6, far * 1.4, Math.abs(d[i] - v)) * where.d[i];
      o[i] = mix(d[i], v, k);
    }
  }
  return G(w, h, o);
}

export async function sitter(key) {
  if (kept.has(key)) return kept.get(key);
  const p = PEOPLE[key],
    photo = await load(CAST + key + '/photo.png'),
    matte = grey(await load(CAST + key + '/matte.png')),
    marks = await (await fetch(CAST + key + '/marks.json')).json(),
    W = 960,
    H = 1200,
    raw = grey(photo),
    lo = share(raw, 0.004),
    hi = share(raw, 0.985),
    wide = map(raw, (v) => clamp((v - lo) / (hi - lo)));
  const rough = (a, soft = 3) => (a.length ? area(W, H, a, soft) : G(W, H));
  const whole = step;
  // The person: what the matte says, and what was drawn
  const drawn = ['hair', 'skin', 'linen', 'tie', 'beard'].map((k) => rough(p[k] ?? []));
  const person = map(matte, (v, i) => Math.max(whole(0.25, 0.75, v), ...drawn.map((a) => a.d[i])));
  const face = rough(p.skin, 4);
  const calm = map(face, (v, i) => clamp(1 - v * 1.4) * (1 - 0.9 * drawn[0].d[i]) * (1 - 0.8 * drawn[2].d[i] * 0)),
    clean = dust(dust(wide, 7, 0.07, calm), 3, 0.13, map(calm, (v) => 0.35 + v * 0.65));
  const guide = blur(clean, 0.8);
  const hair = fit(rough(p.hair), guide, 7),
    beard = p.beard ? fit(rough(p.beard, 5), guide, 7) : G(W, H),
    linen = fit(rough(p.linen), guide, 4),
    tie = fit(rough(p.tie), guide, 4),
    skin0 = fit(rough(p.skin), guide, 5);
  const skin = map(skin0, (v, i) => clamp(v * (1 - 0.85 * hair.d[i]) * (1 - 0.8 * beard.d[i])));
  const bust = p.bust ? area(W, H, p.bust, 3) : null;
  if (bust) for (let i = 0; i < person.d.length; i++) person.d[i] = Math.max(person.d[i], bust.d[i]);
  const coat = map(person, (v, i) => clamp(v - Math.max(hair.d[i], skin0.d[i], linen.d[i], tie.d[i], beard.d[i])));
  const s = { key, ...p, photo, raw, marks, W, H, tone: clean, hair, beard, linen, tie, skin, face, coat, person, lips: rough(p.lips, 4) };
  // The coat without the white fade of a vignette: as dark at the bottom as at the shoulder
  const dark = share(clean, 0.35, map(coat, (v) => (v > 0.8 ? 1 : 0)));
  s.full = map(clean, (v, i) => {
    const y = (i / W) | 0,
      c = coat.d[i];
    if (c < 0.02) return v;
    return bust
      ? mix(v, Math.min(v, dark + (v - dark) * 0.28), c * Math.max(step(800, 1040, y), step(0.6, 0.85, v)))
      : mix(v, Math.min(v, dark + (v - dark) * 0.35), c * step(820, 1150, y));
  });
  // Thin wire gets lost under a pencil or a knife, so it is drawn a little stronger for them
  if (p.glasses) {
    const c = canvas(W, H),
      x = pen(c),
      [[ax, ay, aw, ah], [bx, by, bw, bh]] = p.glasses;
    x.lineWidth = 5;
    x.lineCap = 'round';
    x.beginPath();
    x.ellipse(ax, ay, aw, ah, 0, 0, 7);
    x.moveTo(bx + bw, by);
    x.ellipse(bx, by, bw, bh, 0, 0, 7);
    x.moveTo(ax + aw - 1, ay + 4);
    x.quadraticCurveTo((ax + aw + bx - bw) / 2, ay - 12, bx - bw + 1, by);
    x.moveTo(bx + bw, by + 4);
    x.quadraticCurveTo(bx + bw + 70, by + 6, bx + bw + 125, by + 12);
    x.stroke();
    s.wire = blur(alpha(c, W, H), 0.8);
    s.full = map(s.full, (v, i) => mix(v, Math.min(v, 0.16), s.wire.d[i] * 0.85));
  }
  s.back = map(person, (v) => 1 - v);
  kept.set(key, s);
  return s;
}
export const ORDER = ['staff', 'finance', 'works', 'planning', 'candidate'];
export { PEOPLE, make, like };

// Somebody for whom nobody drew any areas: only what the measuring found (marks and matte). Good enough for a print, a
// halftone and an engraving; for flat colours a hand still has to draw them
export async function rough(key, name = '') {
  if (kept.has(key)) return kept.get(key);
  const raw = grey(await load(CAST + key + '/photo.png')),
    matte = grey(await load(CAST + key + '/matte.png')),
    marks = await (await fetch(CAST + key + '/marks.json')).json(),
    W = 960,
    H = 1200,
    lo = share(raw, 0.004),
    hi = share(raw, 0.985),
    tone = map(raw, (v) => clamp((v - lo) / (hi - lo))),
    c = marks.contour,
    l = Math.min(...c.map((q) => q[0])),
    r = Math.max(...c.map((q) => q[0])),
    chin = Math.max(...c.map((q) => q[1])),
    eye = (marks.leftEye[0][1] + marks.rightEye[0][1]) / 2,
    mx = (l + r) / 2,
    top = eye - (chin - eye) * 0.78,
    egg = area(W, H, [...c, [r - 6, eye - 90], [mix(mx, r, 0.62), top + 18], [mx, top], [mix(mx, l, 0.62), top + 18], [l + 6, eye - 90]], 5),
    person = map(matte, (v) => step(0.25, 0.75, v)),
    g = blur(tone, 5),
    light = share(tone, 0.55, egg),
    own = map(egg, (v, i) => v * (((i / W) | 0) < eye - 60 ? step(light - 0.3, light - 0.12, g.d[i]) : 1)),
    skin = fit(map(own, (v, i) => v * person.d[i]), blur(tone, 0.8), 6),
    low = (y, x) => step(chin - 50, chin + 30, y + Math.abs(x - mx) * 0.25),
    linen = blur(make(W, H, (x, y, i) => low(y, x) * person.d[i] * step(0.68, 0.8, g.d[i]) * step(230, 150, Math.abs(x - mx)) * step(chin + 420, chin + 330, y) * (1 - egg.d[i])), 1.5),
    hair = make(W, H, (x, y, i) => clamp(person.d[i] * (1 - low(y, x)) * (1 - skin.d[i]))),
    coat = make(W, H, (x, y, i) => clamp(person.d[i] * low(y, x) * (1 - linen.d[i]) * (1 - skin.d[i]))),
    none = G(W, H);
  const s = { key, name, W, H, raw, tone, full: tone, marks, hair, beard: none, linen, tie: none, skin, face: egg, coat, person, lips: none, back: map(person, (v) => 1 - v), close: [mx, eye + 50, 860] };
  kept.set(key, s);
  return s;
}
