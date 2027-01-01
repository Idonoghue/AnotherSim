// A kept picture is put together from strips, bands and patches of many frames. Do they fit together while the light
// changes under way? The real view/ without a graphics card (dry.mjs), at 5 px a metre in a window of 1280 x 631, the
// day running: for spots of the picture it remembers by which shadow maps each was last drawn, and compares that with
// what the same spot would get if the whole picture were drawn now.
//   node view/test-strips.mjs [pans=stennet/19.3/280/0/-1,holm/12/400/1/0] [secs=5] [loud]
// pans: place/hour/pixels a second/across/up
// Wrong: a spot drawn without any shadow map, in even one frame, for it stays in the picture. And a line where a strip
// lit by the coarse map meets one lit by the light round the camera, though drawn whole there would be none, if it is
// still there after LINE frames.
import { dry } from './dry.mjs';
import { Keep } from './keep.mjs';
import { litBy } from './reach.mjs';
const arg = (k, or) => process.argv.find(a => a.startsWith(k + '='))?.slice(k.length + 1) ?? or,
  PANS = arg('pans', 'stennet/19.3/280/0/-1,stennet/12/280/0/-1,holm/19.3/560/0/-1,holm/12/400/1/0').split(','),
  SECS = +arg('secs', 5),
  LOUD = process.argv.includes('loud');
const W = 1280,
  H = 631,
  PPM = 5,
  LINE = 12, // a fifth of a second: the band of a hurried picture is round by then
  DX = 16, // from one spot to the next, in pixels
  DY = 8,
  NX = Math.floor(W / DX),
  NY = Math.floor(H / DY),
  APART = 0.3, // so much more of the light from another map is seen as a line
  WIDE = 3; // spots side by side

// What the picture was told to do in this frame
let step = null,
  part = null;
const { move, choose } = Keep.prototype;
Keep.prototype.move = function (...a) {
  part = null;
  return (step = move.apply(this, a));
};
Keep.prototype.choose = function (...a) {
  return (part = choose.apply(this, a));
};
let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
  D = await dry({ w: W, h: H, beat: 16, month: 3, rnd, open: { round: true, kept: {} } }),
  { view } = D;
let drawn = null;
const draw = view.stage.draw;
view.stage.draw = function (...a) {
  drawn = a;
  return draw.apply(this, a);
};
const frames = async n => {
  for (let i = 0; i < n; i++) view.frame(await D.tick());
};

let bad = 0;
for (const pan of PANS) {
  const [place, ...n] = pan.split('/'),
    [hour, speed, dx, dy] = n.map(Number),
    c = D.world.places[place].centre;
  await view.show(place);
  view.run(0);
  view.sky({ hour, season: 5.5 });
  view.look({ x: c[0], y: c[1], ppm: PPM });
  await frames(160);
  view.run(1);
  await frames(20);
  const t0 = performance.now(),
    swaps = view.stats.swaps,
    faults = [];
  let last = t0,
    count = 0,
    spots = new Map(),
    base = [0, 0], // where the picture's own pixels are counted from, in pixels of the whole pan
    bare = 0,
    lasts = 0,
    longest = 0;
  while (last - t0 < SECS * 1000) {
    const t = await D.tick(),
      dt = Math.min(50, t - last);
    last = t;
    count++;
    view.slide((dx * speed * dt) / 1000, (dy * speed * dt) / 1000);
    view.frame(t);
    const [T, , L] = drawn,
      K = view.stage.keep,
      F = K.from,
      own = T.countryBox || T.outer,
      whole = view.sites.get(view.here)?.whole?.sunT,
      lean = [0, 1].map(k => F.up[k] - (F.fwd[k] * F.up[2]) / F.fwd[2]);
    if (step.whole) {
      spots = new Map();
      base = [0, 0];
    } else if (step.moved) base = base.map((v, i) => v + step.moved.base[i]);
    const now = (i, j) => {
        const u = (i * DX - base[0] + 0.5 - F.vw / 2) / F.ppm,
          v = (j * DY - base[1] + 0.5 - F.vh / 2) / F.ppm,
          x = F.mid[0] + F.right[0] * u + lean[0] * v,
          y = F.mid[1] + F.right[1] * u + lean[1] * v;
        return litBy(L, [x, y, T.height(x, y)], own, whole);
      },
      key = (i, j) => (i + 5000) * 10000 + j + 5000;
    // Where two parts lie over each other the last one counts. What a spot held before hardly matters: the average is
    // held close to what is drawn now.
    const off = [0, 1].map(k => K.O[k] + base[k]);
    for (const [r] of step.whole ? [[K.inside.valid]] : part.parts)
      for (let j = Math.ceil((r[1] + off[1]) / DY); j * DY < r[3] + off[1]; j++)
        for (let i = Math.ceil((r[0] + off[0]) / DX); i * DX < r[2] + off[0]; i++) {
          const v = now(i, j);
          spots.set(key(i, j), v);
          if (v.bare > APART) bare++;
        }
    // Lines: from a spot to the next above it, or beside it, the kept picture changes its light and a whole one doesn't
    const I = Math.ceil((K.window[0] + base[0]) / DX),
      J = Math.ceil((K.window[1] + base[1]) / DY),
      E = [];
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const v = spots.get(key(I + i, J + j));
        E.push(v ? v.fine - now(I + i, J + j).fine : 0);
      }
    let line = 0;
    for (const [a, b, next, along] of [
      [NY - 1, NX, NX, 1],
      [NX - 1, NY, 1, NX],
    ])
      for (let j = 0; j < a; j++)
        for (let i = 0, side = 0; i < b; i++) {
          const q = (next === 1 ? j : j * NX) + i * along;
          side = Math.abs(E[q] - E[q + next]) > APART ? side + 1 : 0;
          line = Math.max(line, side);
        }
    lasts = line >= WIDE ? lasts + 1 : 0;
    longest = Math.max(longest, lasts);
    if (LOUD && line >= WIDE)
      console.log(
        `      ${((t - t0) / 1000).toFixed(2)} s: a line of ${line} spots, frame ${lasts} of it, ${view.stats.light}`,
      );
  }
  if (bare) faults.push(`${bare} spots were drawn without any shadow map`);
  if (longest > LINE) faults.push('a line between strips stays too long');
  if (view.stats.swaps === swaps && speed < 500) faults.push('the light never changed, so nothing was tried');
  if (D.faults.length) faults.push(...D.faults.splice(0).slice(0, 2));
  if (faults.length) bad++;
  console.log(
    `${faults.length ? 'WRONG' : 'ok   '} ${place} at ${hour}, ${speed} px a second ${dx},${dy}: ${count} frames, ${view.stats.swaps - swaps} new lights, the longest line stood ${longest} frames${faults.length ? '. ' + faults.join('; ') : ''}`,
  );
}
console.log(bad ? `${bad} pans wrong` : 'all good');
D.close();
process.exit(bad ? 1 : 0);
