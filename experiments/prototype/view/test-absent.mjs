// Is a building of the record ever out of the picture? The journey on which they once vanished, with the real view/
// code but no browser and no graphics card (dry.mjs), so it needn't wait for one. Life is on, and somebody builds, buys
// and pulls down every month, for that is what fills the queue:
//   node view/test-absent.mjs [runs=10] [seed=1] [fail=0] [cap=1536] [look=0.05] [at=3] [say]
// By a clock of its own (dry.mjs), not the machine's: a busy one plays the same journey, only later.
// Each seed has its own luck: how slow the workers and the card are, how long between frames, when months fly and when
// they stop. fail: how many of a hundred models the workers fail to make. at: how many journeys at a time.
// look: how strong a machine is played; 0.2 is a quarter of the usual one (dry.mjs).
// Counted while the camera rests: a building that ought to be in the picture may be out of it for two seconds and no
// longer. test-standing.mjs plays the same in Chrome.
import { spawn } from 'node:child_process';
import { dry } from './dry.mjs';
const arg = (k, or) => {
    const a = process.argv.find(a => a.startsWith(k + '='));
    return a ? +a.slice(k.length + 1) : or;
  },
  RUNS = arg('runs', 10),
  FIRST = arg('seed', 1),
  FAIL = arg('fail', 0),
  CAP = arg('cap', 1536),
  LOOK = arg('look', 0.05),
  SAY = process.argv.includes('say'),
  MOST = 2000;

if (!process.argv.includes('one')) {
  // a process for each, or they'd share one thread's time
  let bad = 0,
    next = FIRST;
  const out = new Set(); // stopped together with whoever stops this one
  process.on('exit', () => out.forEach(p => p.kill()));
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1));
  const run = () =>
    new Promise(yes => {
      const seed = next++,
        p = spawn(
          process.execPath,
          [
            import.meta.filename,
            'one',
            `seed=${seed}`,
            `fail=${FAIL}`,
            `cap=${CAP}`,
            `look=${LOOK}`,
            ...(SAY ? ['say'] : []),
          ],
          { stdio: ['ignore', 'pipe', 'inherit'] },
        );
      let t = '';
      out.add(p);
      p.stdout.on('data', d => {
        t += d;
      });
      p.on('exit', code => {
        out.delete(p);
        if (code) bad++;
        process.stdout.write(t);
        yes();
      });
    });
  await Promise.all(
    Array.from({ length: arg('at', 3) }, async () => {
      while (next < FIRST + RUNS) await run();
    }),
  );
  console.log(bad ? `${bad} of ${RUNS} wrong` : 'all good');
  process.exit(bad ? 1 : 0);
}

let r = (FIRST * 7919) % 2147483647;
const rnd = (a = 0, b = 1) => {
    r = (r * 48271) % 2147483647;
    return a + ((b - a) * r) / 2147483647;
  },
  beat = Math.round(rnd(16, 90)),
  slow = Math.round(rnd(0, 400)),
  late = rnd(0, 0.8),
  monthMs = 1300;
const D = await dry({ beat, slow, late, cap: CAP, look: LOOK, rnd, fail: FAIL / 100 }),
  { view, world, sim, faults, mark } = D,
  t0 = performance.now(),
  nap = ms => new Promise(yes => setTimeout(yes, ms)),
  centre = id => world.places[id].centre;
const acts = await import('../sim/acts.mjs'),
  { live } = await import('../life/index.mjs'),
  warn = console.warn;
console.warn = () => {};
live(view, () => world, {});
// The player: three plots built on and two houses pulled down or mended a month, wherever the camera is. No new
// streets, for the surveyor would stop the page for seconds.
const pick = L => L[Math.floor(rnd(0, L.length))],
  did = { build: 0, demolish: 0 },
  act = (k, a) => {
    let x;
    try {
      x = acts[k](world, a);
    } catch {
      return;
    }
    if (x?.ok) {
      if (k in did) did[k]++;
      view.follow(world);
    }
  };
function play() {
  world.parties.administration.cash = 9e5;
  const here = p => p.gone == null && !p.far && p.place === view.here,
    free = Object.values(world.plots).filter(p => here(p) && !p.building),
    mine = Object.values(world.buildings).filter(b => b.gone == null && here(world.plots[b.plot]));
  for (let i = 0; i < 3 && free.length; i++) {
    const p = pick(free);
    act('buyLand', { plot: p.id });
    act('build', { plot: p.id, kit: pick(['cottage', 'terrace', 'shop', 'villa', 'cottage']) });
  }
  for (let i = 0; i < 2; i++) {
    const b = pick(mine);
    act('buyLand', { plot: b.plot });
    act('demolish', { building: b.id });
    act('repair', { building: b.id });
  }
}
let shown = false,
  speed = 0,
  due = 0,
  on = true,
  rest = performance.now(),
  at = '',
  since = new Map(),
  worst = 0,
  most = 0,
  whose = '',
  old = 0,
  frames = 0;
// What ought to be there and isn't: its own reckoning, not the view's.
const absent = () => {
  const s = view.sites.get(view.here),
    T = s?.town;
  if (!T || !shown) return [];
  const [x, y] = view.cam.mid,
    R = 1100 / view.cam.ppm,
    L = [];
  for (const b of Object.values(world.buildings)) {
    if (b.gone != null) continue;
    const p = world.plots[b.plot],
      c = p.poly[0];
    if (Math.hypot(c[0] - x, c[1] - y) > R) continue;
    if (
      b.place === s.id && !p.far
        ? !T.order.includes(T.items.get(b.id))
        : T.country && !T.distant.some(q => q.m.id === b.id)
    )
      L.push(b.id);
  }
  return L;
};
const say = (...a) => {
  if (SAY)
    console.log(
      ((performance.now() - t0) / 1000).toFixed(1).padStart(6),
      `t${world.t}`,
      `${Math.round(view.gpu.bytes / 1e6)} MB`,
      [...view.sites.values()].map(s => (s.id === view.here ? '*' : '') + s.id + (s.live ? '' : '?')).join(' '),
      ...a,
    );
};
(async () => {
  let last = performance.now();
  while (on) {
    const t = await D.tick(),
      dt = t - last;
    last = t;
    if (speed) {
      due += dt;
      if (due > monthMs) {
        due = 0;
        if (shown) play();
        sim.month(world, {});
        view.follow(world);
      }
    }
    if (!shown) {
      since.clear();
      rest = t;
      continue;
    }
    view.run(speed);
    view.frame(t);
    frames++;
    const c = [...view.cam.mid, view.cam.ppm].map(v => Math.round(v * 20)).join();
    if (c !== at) {
      at = c;
      rest = t;
    }
    const L = absent();
    most = Math.max(most, L.length);
    for (const id of since.keys()) if (!L.includes(id)) since.delete(id);
    for (const id of L) {
      if (!since.has(id)) {
        since.set(id, t);
        say('out', id, world.buildings[id].kit, world.buildings[id].place);
      }
      const ms = t - Math.max(rest, since.get(id));
      if (ms > worst) {
        worst = ms;
        whose = id;
      }
    }
  }
})().catch(e => {
  faults.push('the frame: ' + e.stack);
  on = false;
});
const go = async id => {
    shown = false;
    const [x, y] = centre(id);
    await view.show(id, { x, y, ppm: 2.6 });
    shown = true;
    say('at', id);
  },
  look = (a, b, k, ppm) => {
    const [p, q] = [centre(a), centre(b)];
    view.look({ x: p[0] + (q[0] - p[0]) * k, y: p[1] + (q[1] - p[1]) * k, ppm });
  };
const walk = async (a, b, ppm, pace) => {
  const R = Object.values(world.roads).find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)),
    L = R.a === a ? R.pts : R.pts.slice().reverse();
  for (let i = 1; i < L.length; i++) {
    const p = L[i - 1],
      q = L[i],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let s = 0; s < l; s += (pace * beat) / 1000) {
      await D.tick();
      view.look({ x: p[0] + ((q[0] - p[0]) * s) / l, y: p[1] + ((q[1] - p[1]) * s) / l, ppm });
    }
  }
};
const taken = async (id, ms = 60000) => {
  const t = performance.now();
  while (view.here !== id && performance.now() - t < ms) await nap(20);
  if (view.here !== id) faults.push(`${id} never took over`);
};
let end = [];
try {
  await go('marrable');
  speed = 3;
  await nap(rnd(1000, 5000));
  look('marrable', rnd() < 0.5 ? 'stennet' : 'gant', 0.93, 0.86);
  await nap(rnd(60, 1500));
  say('to the map');
  shown = false;
  await nap(rnd(100, 900)); // left while another place was being fetched
  await go('holm');
  await nap(rnd(12000, 20000));
  await walk('holm', 'marrable', rnd(1.2, 2.6), rnd(300, 500));
  await taken('marrable');
  say('Marrable has taken over');
  const pause = rnd() < 0.5;
  if (pause) speed = 0;
  await nap(6000);
  end.push(absent().length);
  say(pause ? 'after a pause' : 'months flew on');
  speed = 3;
  await nap(4000);
  speed = 0;
  await nap(MOST + 1000);
  end.push(absent().length);
  {
    const s = view.sites.get(view.here),
      stale = Object.values(world.buildings).filter(
        b => b.gone == null && b.place === s.id && !world.plots[b.plot].far && s.town.items.get(b.id)?.mark !== mark(b),
      );
    old = stale.filter(b => !s.queue.has(b.id) && !s.tries.has(b.id)).length;
    /* waiting its turn, or for another try, is no fault */ const ghosts = [...s.town.items.keys()].filter(
      id => /^b\d/.test(id) && world.buildings[id]?.gone != null,
    );
    if (ghosts.length) faults.push(`${ghosts.length} buildings stand that are gone`);
    const over = [...s.town.items.keys()].filter(
      id => id.startsWith('site:') && !world.econ.sites.some(q => 'site:' + q.id === id),
    );
    if (over.length) faults.push(`${over.length} half-built houses stand whose work is over`);
  }
} catch (e) {
  faults.push(e.stack);
}
on = false;
const extra = [...view.sites.values()].filter(s => s.id !== view.here).length,
  own = faults.filter(f => !/on purpose|was missing/.test(f)),
  wrong = worst > MOST || old || extra || own.length;
console.log(
  `${wrong ? 'WRONG' : 'ok   '} seed ${FIRST}: longest out ${Math.round(worst)} ms (${whose || 'none'}), most at once ${most}, still out ${end.join(' and ')}, out of date and forgotten ${old}, places left behind ${extra}; ${beat} ms a frame, workers to ${slow} ms, card late ${late.toFixed(2)}, peak ${Math.round(view.gpu.peakBytes / 1e6)} MB, ${frames} frames, ${did.build} built and ${did.demolish} pulled down`,
);
{
  const n = new Map();
  for (const f of faults) {
    const k = f
      .split('\n')[0]
      .replace(/\b[bps]\d+\b/g, '#')
      .slice(0, 160);
    n.set(k, (n.get(k) || 0) + 1);
  }
  for (const [k, c] of n) console.log(`      ${c} x ${k}`);
}
D.close();
process.exit(wrong ? 1 : 0);
