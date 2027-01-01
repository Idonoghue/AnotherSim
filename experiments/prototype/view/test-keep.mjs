// Is what view/keep.mjs keeps always a picture of the right spot? Plays it in Node, without a graphics card, on a small
// picture of its own: every pixel holds the spot of land it was drawn for and when.
//   node view/test-keep.mjs [runs=60] [of=1/4] [tune=areas:1,band:9]     of: every
// fourth run, from the first on, for four side by side
// Wrong: a pixel of the window that was never drawn, holds another spot, or wasn't drawn again after something changed
// there; an area outside the targets; more areas in a frame than are allowed without need; a spot older than 40 frames,
// or 90 where band and strips take turns (this camera turns round once a second).
// And do shadows reach across the window while the camera pans? The real view/ without a graphics card (dry.mjs), at 5
// px a metre in a window of 1280 x 631, day running: 5 s each at 560 and 900 pixels a second, sideways, up and askew.
//   node view/test-keep.mjs only=light [keep=1] [places=stennet,holm] [speeds=280,560,900] [loud]
// Wrong: a frame in which any of the window lies beyond every shadow map. `coarse` only says how much is lit by the
// coarser map behind the light round the camera.
import { Keep, KEPT, tuned } from './keep.mjs';
const RUNS = +(process.argv.find(a => a.startsWith('runs='))?.slice(5) || 60),
  VW = 480,
  VH = 270,
  T = { margin: 48, least: 12, ...tuned(process.argv.find(a => a.startsWith('tune='))?.slice(5)) },
  W = VW + 96,
  H = VH + 96;
const [NTH, OF] = (process.argv.find(a => a.startsWith('of='))?.slice(3) || '1/1').split('/').map(Number);
let bad = 0;
const pitch = 0.8,
  cam0 = {
    right: [1, 0, 0],
    up: [0, Math.cos(pitch), Math.sin(pitch)],
    fwd: [0, Math.sin(pitch), -Math.cos(pitch)],
    ppm: 4,
  };
for (let run = NTH; run <= RUNS; run += OF) {
  let r = (run * 7919) % 2147483647;
  const rnd = (a = 0, b = 1) => {
      r = (r * 48271) % 2147483647;
      return a + ((b - a) * r) / 2147483647;
    },
    K = new Keep(T),
    town = {},
    fault = m => {
      if (faults.length < 4) faults.push(m);
    },
    faults = [];
  let sets = [0, 1].map(() => new Int32Array(W * H * 3).fill(-1e9)),
    on = 0,
    mid = [500, 500, 0],
    v = [0, 0],
    base = [0, 0],
    most = 0,
    over = 0,
    partial = 0,
    shares = 0,
    sum = 0,
    oldest = 0,
    changes = [];
  for (let f = 1; f < 900; f++) {
    if (f % 60 === 1) v = rnd() < 0.2 ? [0, 0] : [rnd(-14, 14) * rnd(), rnd(-9, 9) * rnd()];
    const wobble = rnd() < 0.1 ? -1 : 1;
    mid = mid.map((q, i) => q + ((cam0.right[i] * v[0] + cam0.up[i] * v[1]) * wobble) / cam0.ppm);
    const cam = { ...cam0, mid },
      m = K.move(town, cam, VW, VH, W, H);
    if (m.moved) {
      const { from, to, rect: q } = m.moved,
        a = sets[on],
        b = sets[1 - on].fill(-1e9);
      for (let y = q[1]; y < q[3]; y++)
        for (let x = q[0]; x < q[2]; x++) {
          const i = ((y - from[1]) * W + x - from[0]) * 3,
            j = ((y - to[1]) * W + x - to[0]) * 3;
          if (
            x < from[0] ||
            y < from[1] ||
            x >= from[0] + W ||
            y >= from[1] + H ||
            x < to[0] ||
            y < to[1] ||
            x >= to[0] + W ||
            y >= to[1] + H
          ) {
            fault(`frame ${f}: copied from or to outside`);
            continue;
          }
          b[j] = a[i];
          b[j + 1] = a[i + 1];
          b[j + 2] = a[i + 2];
        }
      on = 1 - on;
      base = base.map((q, i) => q + m.moved.base[i]);
    }
    if (m.whole) {
      sets[on].fill(-1e9);
      changes = [];
      base = [0, 0];
    } else if (rnd() < 0.04) {
      const c = mid.map((q, i) => q + cam0.right[i] * rnd(-30, 30) + cam0.up[i] * rnd(-16, 16)),
        lo = c.map(q => q - 1),
        hi = c.map(q => q + 1);
      K.changed(lo, hi);
      changes.push({ f, r: K.shown([lo, hi]).map((q, i) => q + base[i % 2]) });
    }
    const c = m.whole ? { areas: [K.inside.valid], parts: [[K.inside.valid, 0]], share: 1 } : K.choose(4),
      [ox, oy] = K.O.map((q, i) => q + base[i]);
    if (!m.whole) {
      partial++;
      shares += c.share;
      most = Math.max(most, c.areas.length);
      sum += c.areas.length;
      if (c.areas.length > Math.max(2, KEPT.areas)) over++;
    }
    const lit = new Uint8Array(W * H);
    for (const a of c.areas) {
      if (a[0] < 0 || a[1] < 0 || a[2] > W || a[3] > H) fault(`frame ${f}: an area outside the targets ${a}`);
      for (let y = a[1]; y < a[3]; y++) lit.fill(1, y * W + a[0], y * W + a[2]);
    }
    const weigh = new Float32Array(W * H).fill(-1);
    // the last one counts
    for (const [q, k] of c.parts) for (let y = q[1]; y < q[3]; y++) weigh.fill(k, y * W + q[0], y * W + q[2]);
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) {
        const k = weigh[i],
          s = sets[on],
          j = i * 3;
        if (k < 0) continue;
        if (!lit[i]) fault(`frame ${f}: averaged where nothing was drawn`);
        if (k > 0 && !m.whole && (s[j] !== x + ox || s[j + 1] !== y + oy))
          fault(`frame ${f}: averaged with another spot, at ${x},${y}`);
        s[j] = x + ox;
        s[j + 1] = y + oy;
        s[j + 2] = f;
      }
    const win = K.inside.window;
    for (let y = win[1] - 3; y < win[3] + 3; y++)
      for (let x = win[0] - 3; x < win[2] + 3; x++) {
        const i = (y * W + x) * 3;
        if (sets[on][i] !== x + ox || sets[on][i + 1] !== y + oy) {
          fault(
            `frame ${f}: ${sets[on][i] < -1e8 ? 'nothing' : 'another spot'} at ${x - win[0]},${y - win[1]} of the window, speed ${v.map(q => q.toFixed(1))}`,
          );
          y = 1e9;
          break;
        }
        oldest = Math.max(oldest, m.whole ? 0 : f - sets[on][i + 2]);
      }
    changes = changes.filter(q => {
      if (f - q.f < 14) return true;
      const a = [
        Math.max(q.r[0] - ox, win[0]),
        Math.max(q.r[1] - oy, win[1]),
        Math.min(q.r[2] - ox, win[2]),
        Math.min(q.r[3] - oy, win[3]),
      ];
      for (let y = a[1]; y < a[3]; y++)
        for (let x = a[0]; x < a[2]; x++)
          if (sets[on][(y * W + x) * 3 + 2] < q.f) {
            fault(`a change of frame ${q.f} not in by frame ${f}`);
            return false;
          }
      return false;
    });
  }
  if (over > partial * 0.06) fault(`more than ${KEPT.areas} areas in ${over} of ${partial} frames`);
  if (oldest > (K.T.areas > 1 ? 40 : 90)) fault(`a pixel ${oldest} frames old`);
  if (faults.length) {
    bad++;
    console.log(`WRONG run ${run}: ${faults.join('; ')}`);
  } else if (run <= 4)
    console.log(
      `ok    run ${run}: ${partial} frames in part, ${((shares / partial) * 100).toFixed(0)}% of the window each, ${(sum / partial).toFixed(2)} areas, at most ${most}, nothing older than ${oldest} frames`,
    );
}
console.log(bad ? `${bad} of ${RUNS} wrong` : 'all good');

const arg = (k, or) => process.argv.find(a => a.startsWith(k + '='))?.slice(k.length + 1) ?? or;
if (arg('only', 'light') === 'light') {
  const { dry } = await import('./dry.mjs'),
    { shadowReach } = await import('./reach.mjs'),
    D = await dry({
      w: 1280,
      h: 631,
      beat: 16,
      month: 3,
      open: { round: true, kept: arg('keep', '1') === '0' ? null : tuned(arg('tune', '')) },
    }),
    { view } = D,
    W = 1280,
    H = 631,
    nap = n =>
      (async () => {
        for (let i = 0; i < n; i++) view.frame(await D.tick());
      })();
  let L = null;
  const draw = view.stage.draw;
  view.stage.draw = function (...a) {
    L = a;
    return draw.apply(this, a);
  };
  let worse = 0;
  for (const place of arg('places', 'stennet,holm').split(',')) {
    await view.show(place);
    const c = D.world.places[place].centre;
    for (const [when, hour] of [
      ['noon', 12],
      ['sunset', 19.3],
    ])
      for (const speed of arg('speeds', '560,900').split(',').map(Number))
        for (const [way, dir] of [
          ['sideways', [1, 0]],
          ['up', [0, 1]],
          ['askew', [0.8, -0.6]],
        ]) {
          view.run(0);
          view.sky({ hour, season: 5.5 });
          const p = D.world.places[place],
            half = Math.min(p.W, p.D) / 2;
          view.look({ x: c[0], y: c[1], ppm: 5 });
          view.slide(dir[0] * (half * 5 - speed * 2.5), dir[1] * (half * 5 - speed * 2.5));
          /* the edge of the place lies in the middle of the way */ await nap(160);
          view.run(1);
          await nap(20);
          let frames = 0,
            bare = 0,
            worst = 0,
            coarse = 0,
            work = 0,
            making = 0,
            last = performance.now();
          const swaps = view.stats.swaps,
            t0 = last;
          while (last - t0 < 5000) {
            const t = await D.tick(),
              dt = Math.min(50, t - last);
            last = t;
            view.slide((dir[0] * speed * dt) / 1000, (dir[1] * speed * dt) / 1000);
            view.frame(t);
            const [T, cam, lights] = L,
              b = cam,
              lean = [0, 1, 2].map(k => b.up[k] - (b.fwd[k] * b.up[2]) / b.fwd[2]);
            const at = (u, v) => {
                const x = (u * W) / 2 / 5,
                  y = (v * H) / 2 / 5,
                  X = b.mid[0] + b.right[0] * x + lean[0] * y,
                  Y = b.mid[1] + b.right[1] * x + lean[1] * y;
                return [X, Y, T.height(X, Y)];
              },
              r = shadowReach(lights, at, T.countryBox || T.outer, view.sites.get(view.here)?.whole?.sunT);
            frames++;
            if (r.bare) bare++;
            worst = Math.max(worst, r.bare);
            coarse += r.coarse;
            if (view.stats.slices) making++;
          }
          if (bare) worse++;
          console.log(
            `${bare ? 'WRONG' : 'ok   '} ${place}, ${when}, ${speed} px a second ${way}: shadows end inside the window in ${Math.round((bare / frames) * 100)}% of ${frames} frames, at worst over ${Math.round(worst * 100)}% of it; ${Math.round((coarse / frames) * 100)}% coarse, ${view.stats.swaps - swaps} new lights, light made in ${Math.round((making / frames) * 100)}% of frames`,
          );
        }
  }
  if (D.faults.length) {
    worse++;
    console.log('faults', D.faults.slice(0, 4));
  }
  console.log(worse ? `${worse} pans wrong` : 'all good');
  bad += worse;
  D.close();
}
process.exit(bad ? 1 : 0);
