// Does every building of the record stand in the picture? Plays the journey on which they once vanished (a game some
// years old, fast months, far out, the map, Holm Weir, by road to Marrable, winter, night), with somebody building,
// buying and pulling down every month, and compares the two all the way.
//   node tools/test.mjs standing
//   node view/test-standing.mjs [runs=1] [seed=1] [cap=1536] [slow=0] [late=0] [cpu=1] [years=2] [w=1280] [h=800]
// cap: megabytes the card may hold. slow: up to so many ms more for every answer of a worker. late: how often, 0 to 1,
// the card is said to be behind. cpu: the page so many times slower. The seed sets the pauses between one step and the
// next. PICTURES=1: one at every step.
import fs from 'node:fs';
import path from 'node:path';
import { OUT } from '../page/drive.mjs';
import { alone } from '../tools/test/kit.mjs';
const arg = (k, or) => {
    const a = process.argv.find(a => a.startsWith(k + '='));
    return a ? +a.slice(k.length + 1) : or;
  },
  RUNS = arg('runs', 1),
  CAP = arg('cap', 1536),
  SLOW = arg('slow', 0),
  LATE = arg('late', 0),
  CPU = arg('cpu', 1),
  YEARS = arg('years', 2);
const GAME = 'Standing, January 1905';

// A game that has run since March 1904, for the trial server only.
async function oldGame(saves) {
  const f = path.join(saves, GAME + '.json'),
    sim = await import('../sim/index.mjs'),
    w = JSON.parse(fs.readFileSync(path.join(OUT, 'world-1.json'), 'utf8'));
  sim.start(w);
  while (w.t < 10) sim.month(w, {});
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(w));
}

// In the page: what the record says stands within reach of the camera, against what the picture holds. Its own
// reckoning, not the view's.
const watch = ([cap, late, seed]) => {
  const v = game.view,
    g = v.gpu,
    mark = b => JSON.stringify([b.kit, b.made.whole.look, b.seed, b.built, b.state, b.made.sign?.look]);
  if (cap < 1536)
    Object.defineProperty(g, 'available', {
      get() {
        return cap * 1048576 - this.bytes;
      },
    });
  if (late) {
    const own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(g), 'behind').get;
    Object.defineProperty(g, 'behind', {
      get() {
        return own.call(this) || Math.random() < late;
      },
    });
  }
  const J = (window.J = {
    log: [],
    worst: 0,
    most: 0,
    from: performance.now(),
    rest: performance.now(),
    at: '',
    out: new Map(),
  });
  J.look = () => {
    const w = game.world,
      s = v.sites.get(v.here),
      T = s?.town;
    if (!T || game.cam.mode !== '3d') return null;
    const [x, y] = v.cam.mid,
      R = Math.hypot(innerWidth, innerHeight / 0.5) / 2 / v.cam.ppm,
      gone = [],
      old = [];
    let all = 0;
    const far = new Map((T.distant || []).map(b => [b.m.id, b]));
    for (const b of Object.values(w.buildings)) {
      if (b.gone != null) continue;
      const p = w.plots[b.plot],
        c = p.poly[0];
      if (Math.hypot(c[0] - x, c[1] - y) > R) continue;
      all++;
      if (b.place === s.id && !p.far) {
        const it = T.items.get(b.id);
        if (!it || !T.order.includes(it) || (!it.far?.n && !it.near?.n)) gone.push(b.id);
        else if (it.mark !== mark(b)) old.push(b.id);
      } else if (!far.has(b.id) && T.country) gone.push('~' + b.id);
    }
    return { all, gone, old };
  };
  J.tick = () => {
    const n = performance.now(),
      l = J.look(),
      c = [...v.cam.mid, v.cam.ppm].map(q => Math.round(q * 20)).join();
    if (c !== J.at) {
      J.at = c;
      J.rest = n;
    }
    if (!l) {
      J.out.clear();
      return;
    }
    J.most = Math.max(J.most, l.gone.length);
    for (const id of J.out.keys()) if (!l.gone.includes(id)) J.out.delete(id);
    for (const id of l.gone) {
      if (!J.out.has(id)) J.out.set(id, n);
      J.worst = Math.max(J.worst, n - Math.max(J.out.get(id), J.rest));
    }
    J.log.push([
      Math.round((n - J.from) / 100) / 10,
      v.here,
      w0(),
      l.all,
      l.gone.length,
      l.old.length,
      Math.round(g.bytes / 1e6),
      [...v.sites.values()]
        .map(s => `${s.id}${s.live ? '' : '?'}:${s.town?.order?.length ?? '-'}/${s.queue.size}/${s.ready.length}`)
        .join(' '),
    ]);
    J.last = l;
  };
  const w0 = () => game.world.t;
  J.timer = setInterval(J.tick, 250);
  // The player: three plots built on and two houses pulled down or mended a month, wherever the camera is.
  let r = seed * 31 + 7,
    was = game.world.t;
  const rnd = n => {
      r = (r * 48271) % 2147483647;
      return Math.floor((n * r) / 2147483647);
    },
    pick = L => L[rnd(L.length)];
  J.did = { build: 0, demolish: 0 };
  import('/experiments/prototype/sim/acts.mjs').then(acts => {
    J.play = setInterval(() => {
      const w = game.world;
      if (w.t === was || game.cam.mode !== '3d') {
        was = w.t;
        return;
      }
      was = w.t;
      const act = (k, a) => {
          let x;
          try {
            x = acts[k](w, a);
          } catch {
            return;
          }
          if (x?.ok) {
            if (k in J.did) J.did[k]++;
            game.view.follow(w);
          }
        },
        here = p => p.gone == null && !p.far && p.place === v.here,
        free = Object.values(w.plots).filter(p => here(p) && !p.building),
        mine = Object.values(w.buildings).filter(b => b.gone == null && here(w.plots[b.plot]));
      w.parties.administration.cash = 9e5;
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
    }, 100);
  });
};
const slowly = ms =>
  `{ const W = Worker; window.Worker = class extends W { constructor(u, o) { super(u, o); this.slow = /work\\.mjs|country/.test(String(u)); this.due = 0; } set onmessage(f) { super.onmessage = !this.slow ? f : e => { const n = performance.now(); this.due = Math.max(this.due, n) + Math.random() * ${ms}; setTimeout(() => f(e), this.due - n); }; } get onmessage() { return super.onmessage; } }; }`;

async function journey(t, seed) {
  let r = (seed * 7919) % 2147483647;
  const rnd = (a, b) => {
      r = (r * 48271) % 2147483647;
      return a + ((b - a) * r) / 2147483647;
    },
    out = [],
    { d, nap } = t;
  try {
    if (SLOW) await d.ask('Page.addScriptToEvaluateOnNewDocument', { source: slowly(SLOW) });
    if (CPU > 1) await d.ask('Emulation.setCPUThrottlingRate', { rate: CPU });
    await t.open('go=marrable', { there: false });
    await d.until(() => !!window.game?.view, 90000);
    await d.run(watch, [CAP, LATE, seed]);
    const say = async what => {
      await d.run(() => J.tick());
      const s = await d.run(() => ({
        last: J.last,
        row: J.log.at(-1),
        mode: game.cam.mode,
        place: game.place,
        n: game.problems.length,
      }));
      console.log(
        `  ${what.padEnd(34)}`,
        JSON.stringify(s.row),
        s.mode,
        'faults',
        s.n,
        s.last?.gone.length ? 'GONE ' + s.last.gone.slice(0, 6).join() : '',
      );
      await d.shot(`standing-${seed}-${out.length}`);
      out.push(s);
    };
    const map = async place => {
      await d.run(() => {
        if (game.cam.mode === '3d') document.querySelector('#tomap').click();
      });
      await nap(rnd(300, 1500));
      await d.run(async p => {
        let was = '',
          n = 0;
        for (let i = 0; i < 300 && n < 6; i++) {
          await new Promise(requestAnimationFrame);
          const now = game.cam
            .toScreen(...game.world.places[p].centre)
            .map(Math.round)
            .join();
          n = now === was ? n + 1 : 0;
          was = now;
        }
      }, place);
      /* the sheet slides and turns into place: press what lies still */ const at = await d.run(p => {
        const s = game.cam.toScreen(...game.world.places[p].centre);
        return [s[0], s[1] + document.querySelector('#stage').getBoundingClientRect().top];
      }, place);
      await d.click(...at);
    };
    const speed = n => d.key(String(n), { code: 'Digit' + n }),
      arrive = p => d.until(p => game.cam.mode === '3d' && game.place === p && game.view.here === p, 90000, p);
    // A walk along the road, as a hand would push it.
    const walk = (from, to, ppm, pace) =>
      d.run(
        async ([a, b, ppm, pace]) => {
          const R = Object.values(game.world.roads).find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)),
            L = R.a === a ? R.pts : R.pts.slice().reverse();
          game.cam.want.ppm = ppm;
          let last = performance.now(),
            i = 1,
            u = 0;
          while (i < L.length) {
            await new Promise(requestAnimationFrame);
            if (game.cam.mode !== '3d') return;
            const t = performance.now();
            let go = (pace * Math.min(t - last, 60)) / 1000;
            last = t;
            while (i < L.length) {
              const l = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
              if (u + go < l) {
                u += go;
                break;
              }
              go -= l - u;
              u = 0;
              i++;
            }
            if (i >= L.length) break;
            const l = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) || 1,
              k = u / l;
            game.view.look({
              x: L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k,
              y: L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k,
            });
          }
        },
        [from, to, ppm, pace],
      );
    // The clock turned: a month in a quarter to half a second and not in 1.3. More comes in at once than in play, never
    // less
    const years = n =>
      d.run(
        async n => {
          for (let i = 0; i < n; i++) {
            await T.months(1);
            await new Promise(r => setTimeout(r, 250));
          }
        },
        Math.round(n * 12),
      );
    const load = () =>
      d.run(async name => {
        game.desk.sure = name;
        await game.desk.load(name);
      }, GAME);
    if (rnd(0, 1) < 0.5) {
      await arrive('marrable');
      await nap(rnd(0, 3000));
    }
    await load();
    await arrive('marrable');
    await say('January 1905, Marrable');
    await speed(3);
    await nap(rnd(2000, 5000));
    await say('months fly');
    // Far out over the country, near enough to another place that it is being fetched, and off to the map before it has
    // come.
    const other = ['stennet', 'gant', 'cray', 'lowmere'][Math.floor(rnd(0, 4))];
    await d.run(id => {
      const a = game.world.places[id].centre,
        b = game.world.places.marrable.centre;
      game.cam.want.ppm = 0.9;
      game.cam.glide = null;
      game.view.look({ x: b[0] + (a[0] - b[0]) * 0.93, y: b[1] + (a[1] - b[1]) * 0.93, ppm: 0.9 });
    }, other);
    await nap(rnd(100, 1200));
    await say('far out, towards ' + other);
    await map('holm');
    await arrive('holm');
    await say('Holm Weir by the map');
    await nap(rnd(500, 4000));
    await say('Holm Weir, later');
    await years(YEARS / 2);
    await say('years on in Holm');
    if (rnd(0, 1) < 0.5) await speed(rnd(0, 1) < 0.5 ? 1 : 2);
    await walk('holm', 'marrable', rnd(1.4, 2.8), rnd(200, 420));
    await arrive('marrable');
    const stop = rnd(0, 1) < 0.5;
    if (stop) await speed(0);
    await say('by road to Marrable');
    await nap(2200);
    await say(stop ? 'two seconds after, time stopped' : 'two seconds after');
    await d.run(() => {
      const c = game.world.places.marrable.centre;
      game.cam.fly({ x: c[0], y: c[1], ppm: 2.2 });
    });
    await nap(3500);
    await say('the middle of Marrable');
    await speed(3);
    await years(YEARS / 2);
    while (!(await d.run(() => [10, 11, 0].includes((game.world.t + 2) % 12)))) await years(1 / 12);
    await speed(0);
    await nap(2200);
    await say('winter');
    await d.run(() => game.view.sky({ hour: 21 }));
    await t.still();
    await say('night');
    await walk('marrable', 'holm', 1.2, 900);
    await say('by road to Holm');
    await walk('holm', 'marrable', 1.2, 900);
    await nap(2200);
    await say('and back to Marrable');
  } catch (e) {
    console.log('  stopped:', e.message.slice(0, 300));
    await t.photo(`standing-${seed}-error`).catch(() => {});
    out.broken = true;
  }
  const end = await d
    .run(() => {
      clearInterval(J.timer);
      clearInterval(J.play);
      return {
        did: J.did,
        worst: Math.round(J.worst),
        most: J.most,
        log: J.log,
        problems: game.problems.map(p => String(p).slice(0, 260)),
        noted: game.view?.stats.problems.map(p => p.slice(0, 200)),
        peak: Math.round((game.view?.gpu.peakBytes || 0) / 1e6),
      };
    })
    .catch(e => ({ worst: -1, log: [], problems: [e.message], noted: [] }));
  return { ...end, broken: !!out.broken };
}

export const test = {
  w: arg('w', 1280),
  h: arg('h', 800),
  async run(t) {
    await oldGame(t.server.saves);
    for (let seed = arg('seed', 1), i = 0; i < RUNS; i++, seed++) {
      console.log(
        `run ${seed}: cap ${CAP} MB, workers up to ${SLOW} ms slower, card late ${LATE}, page ${CPU} times slower`,
      );
      const busy = t.others(),
        e = await journey(t, seed),
        n = busy();
      fs.writeFileSync(path.join(OUT, `standing-${seed}.json`), JSON.stringify(e, null, 1));
      const seen = new Map();
      for (const p of e.problems) {
        const k = p.split('\n')[0].replace(/\b[bps]\d+\b/g, '#');
        seen.set(k, (seen.get(k) || 0) + 1);
      }
      t.ok(`run ${seed}: the journey was made to its end`, !e.broken);
      // Two seconds are a time: on a busy machine they say nothing. Ten say something on any
      t.ifQuiet(
        `run ${seed}: no building is out of the picture for more than two seconds at rest`,
        e.worst >= 0 && e.worst <= 2000,
        `${e.worst} ms at the longest, at most ${e.most} at once, ${e.did?.build} built and ${e.did?.demolish} pulled down, most memory ${e.peak} MB`,
        e.worst > 10000 || e.worst < 0 ? 0 : n,
      );
      for (const [k, n] of seen) console.log(`   ${n} x ${k}`);
    }
  },
};
await alone(import.meta, test);
