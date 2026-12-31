// Puts every layer on, on the map and over the town, and compares what the legend says and what is painted with the
// record. Then: showing a part for a moment, a layer that isn't built in, going to and fro without being turned round,
// a journey given up, and what a layer costs.
//   node ../gpu.mjs node test-layers.mjs [quick]     Pictures: out/layers-*.png
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const PORT = 1930,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--port', String(PORT), '--keep'],
    { stdio: 'ignore' },
  );
process.on('exit', () => srv.kill());
await nap(900);
let bad = 0;
const ok = (what, yes, more = '') => {
    if (!yes) bad++;
    console.log(yes ? 'ok   ' : 'WRONG', what, more);
  },
  quick = process.argv.includes('quick');
const d = await drive(`http://127.0.0.1:${PORT}/?go=marrable`, { limit: 330, quiet: true });
// The record, counted here once more and not through the layers. place: only there
const TRUE = place => {
  const w = game.world,
    here = o => o.gone == null && (!place || o.place === place),
    P = Object.values(w.plots).filter(here),
    B = Object.values(w.buildings).filter(here),
    sum = (L, f) => L.reduce((s, x) => s + f(x), 0),
    F = Object.values(w.firms).filter(f => !place || f.place === place),
    len = L =>
      sum(
        L.slice(1).map((p, i) => Math.hypot(p[0] - L[i][0], p[1] - L[i][1])),
        x => x,
      ) / 1609.34,
    wear = [
      ...Object.values(w.roads)
        .filter(r => r.mode !== 'rail' && (!place || r.a === place || r.b === place))
        .map(r => [r.wear, r.km * 0.62137]),
      ...Object.values(w.streets)
        .filter(s => here(s) && !s.road)
        .map(s => [s.wear, len(s.pts)]),
    ],
    ways = (a, b) =>
      sum(
        wear.filter(q => q[0] >= a && q[0] < b),
        q => q[1],
      );
  const want = f => Math.max(f.hands, f.wanted * f.work) + (f.office || 0),
    has = f => f.hands + (f.office || 0),
    short = f => f.open && Math.round(has(f)) < Math.round(want(f)) * 0.97 - 0.5;
  return {
    ownership: {
      ours: P.filter(p => p.owner === 'administration').length,
      outside: P.filter(p => p.owner === 'outside').length,
      private: P.filter(p => !['administration', 'outside'].includes(p.owner)).length,
    },
    homes: {
      empty: sum(B, b => (b.homes && !b.people ? b.homes : 0)),
      lived: sum(B, b => (b.homes && b.people ? b.homes : 0)),
      worn: sum(B, b => (b.homes && b.state.ruin >= 1 ? b.homes : 0)),
    },
    work: {
      full: F.filter(f => f.open && !short(f)).length,
      short: F.filter(short).length,
      shut: F.filter(f => !f.open).length,
    },
    roads: {
      good: ways(0, 0.2),
      fair: ways(0.2, 0.5),
      rutted: ways(0.5, 0.75),
      bad: ways(0.75, 9),
      work: sum(
        w.econ.sites.filter(
          s => s.kind === 'road' && (!place || [w.roads[s.road].a, w.roads[s.road].b].includes(place)),
        ),
        s => w.roads[s.road].km * 0.62137,
      ),
    },
  };
};
// The legend as the player reads it, and whether each thing in sight has been painted: its middle, with the layer and
// without
const SEEN = async id => {
  const nap = ms => new Promise(r => setTimeout(r, ms)),
    three = game.cam.mode === '3d',
    v = game.view,
    L = game.layers,
    [W, H] = game.cam.size(),
    grab = async () => {
      const c = new OffscreenCanvas(W, H),
        x = c.getContext('2d', { willReadFrequently: true });
      if (three) {
        v.wake(2);
        v.frame(performance.now());
        x.drawImage(v.gpu.gl.canvas, 0, 0, W, H);
      } else {
        await nap(250);
        x.drawImage(game.map.canvas, 0, 0, W, H);
      }
      return x.getImageData(0, 0, W, H).data;
    };
  L.set(id);
  await nap(400);
  const legend = Object.fromEntries(
      [...document.querySelectorAll('#layers [data-tone]')].map(e => [e.dataset.tone, e.textContent]),
    ),
    S = L.now.shapes,
    a = await grab();
  L.set(null);
  await nap(120);
  const b = await grab();
  L.set(id);
  await nap(120);
  let seen = 0,
    painted = 0;
  for (const s of S) {
    const [x, y] = (three ? v.project(s.mid) : game.cam.toScreen(...s.mid)).map(Math.round);
    if (s.kind === 'field' || x < 3 || y < 3 || x > W - 4 || y > H - 4) continue;
    seen++;
    let most = 0;
    for (let j = -2; j <= 2; j += 2)
      for (let i = -2; i <= 2; i += 2) {
        const o = ((y + j) * W + x + i) * 4;
        most = Math.max(most, Math.abs(a[o] - b[o]) + Math.abs(a[o + 1] - b[o + 1]) + Math.abs(a[o + 2] - b[o + 2]));
      }
    if (most > 9) painted++;
  }
  return { legend, seen, painted, shapes: S.length };
};
const num = x => (x > 0 && x < 0.875 ? ['¼', '¼', '½', '¾'][Math.round(x * 4)] : Math.round(x).toLocaleString('en-GB')),
  all = (s, id) => s.seen > 1 && s.painted >= s.seen * (id === 'roads' ? 0.9 : 0.97),
  /* the middle of a street may lie behind a house */ same = (legend, truth) =>
    Object.entries(truth).every(([k, n]) => legend[k] === num(n)),
  spot = () =>
    d.run(() => {
      const s = game.cam.spot();
      return {
        mode: game.cam.mode,
        x: s.x,
        y: s.y,
        ppm: s.ppm,
        turn: game.cam.mode === '3d' ? s.turn : game.cam.spin,
        north: game.cam.heading,
      };
    });
try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 90000);
  await d.run(() => game.layers.ready);
  await nap(1500);
  ok(
    'the four first layers, then the others in the folder, and no complaints',
    (await d.run(() => game.layers.all.map(q => q.id).join())) ===
      'ownership,homes,work,roads,building,crowding,schools,trade' && !(await d.run(() => game.problems.length)),
    JSON.stringify(await d.run(() => game.problems)),
  );
  // Something of every tone: a house in ruins, a works that found too few hands, one shut, one road being made and one
  // gone to mud. Only in this copy of the world
  await d.run(async () => {
    const w = game.world,
      R = await import('/experiments/prototype/record.mjs'),
      A = await import('/experiments/prototype/sim/acts.mjs'),
      E = Object.values(w.buildings).filter(b => b.gone == null && b.homes && !b.people && b.place === 'marrable'),
      F = Object.values(w.firms);
    for (const b of E.slice(0, 3)) R.alter(w, b.id, { ruin: 2 });
    const f = w.firms.pallister || F.find(f => f.way === 'linen mill');
    f.hands *= 0.6;
    F.find(f => f.way === 'brewery').open = false;
    A.road(w, { road: 'marrable-lowmere', mode: 'metalled' });
    w.roads['marrable-gant'].wear = 0.8;
    w.roads['marrable-holm'].wear = 0.55;
    w.roads['marrable-stennet'].wear = 0.1;
    game.view.follow(w);
  });
  await nap(2500);
  for (const id of ['ownership', 'homes', 'work', 'roads']) {
    if (id === 'work') {
      await d.run(() => {
        game.cam.want.ppm = 1.15;
      });
      await nap(1500);
    }
    const s = await d.run(SEEN, id),
      t = await d.run(TRUE, 'marrable');
    ok(`${id} over Marrable: the legend and the record agree`, same(s.legend, t[id]), JSON.stringify(s.legend));
    ok(`${id} over Marrable: what is in sight is painted`, all(s, id), `${s.painted} of ${s.seen}`);
    await nap(900);
    if (id !== 'ownership') await d.shot(`layers-${id}-town`);
    if (id === 'work') {
      await d.run(() => {
        game.cam.want.ppm = 2.6;
      });
      await nap(1500);
    }
  }
  // A part of a layer, for a moment, and back
  const lit = await d.run(() => {
    const L = game.layers;
    L.set('roads');
    const n = L.show('homes', { tone: 'empty', place: 'marrable' }),
      kinds = [...new Set(L.now.shapes.map(s => s.tone))].join(),
      free = L.show('ownership', { tone: 'ours', free: true, place: 'marrable' });
    L.clear();
    return {
      n,
      kinds,
      free,
      back: L.now.q.id,
      on: L.on,
      true: Object.values(game.world.buildings)
        .filter(b => b.gone == null && b.place === 'marrable' && b.homes && !b.people)
        .reduce((s, b) => s + b.homes, 0),
      plots: Object.values(game.world.plots).filter(
        p => p.gone == null && !p.building && p.place === 'marrable' && p.owner === 'administration',
      ).length,
    };
  });
  ok(
    'show() lights a part, clear() brings back what was on',
    lit.n === lit.true && lit.free === lit.plots && lit.kinds === 'empty' && lit.back === 'roads' && lit.on === 'roads',
    JSON.stringify(lit),
  );
  await d.click(
    ...(await d.run(() => {
      const b = document.querySelector('[data-layer=roads]').getBoundingClientRect();
      return [b.x + b.width / 2, b.y + b.height / 2];
    })),
  );
  await nap(200);
  ok(
    'the same button takes it off',
    await d.run(() => game.layers.on === null && !document.querySelector('#layers dl')),
  );

  // Out to the map and back in with the wheel, from a turned picture: nothing may jump
  await d.run(() => {
    game.cam.want.turn = 0.4;
  });
  await nap(1500);
  const watch = () =>
      d.run(() => {
        window.steps = [];
        const f = () => {
          const c = game.cam,
            m = c.mode;
          steps.push([m, c.heading, m === '3d' ? c.view.cam.ppm : c.ppm]);
          if (window.steps && !window.enough) requestAnimationFrame(f);
        };
        window.enough = false;
        f();
      }),
    jumps = () =>
      d.run(() => {
        window.enough = true;
        let turn = 0,
          size = 0,
          at = 0;
        for (let i = 1; i < steps.length; i++) {
          turn = Math.max(turn, Math.abs(steps[i][1] - steps[i - 1][1]));
          if (steps[i][0] !== steps[i - 1][0]) {
            at++;
            size = Math.max(size, Math.abs(Math.log(steps[i][2] / steps[i - 1][2])));
          }
        }
        return { turn: +(turn * 57.3).toFixed(1), size: +size.toFixed(2), changes: at };
      });
  const a = await spot();
  await watch();
  for (let i = 0; i < 20 && (await spot()).mode === '3d'; i++) {
    await d.wheel(640, 330, 120);
    await nap(120);
  }
  await d.until(() => game.cam.mode === 'map', 8000);
  await nap(900);
  const b = await spot(),
    j1 = await jumps();
  await d.shot('layers-turned-map');
  await watch();
  for (let i = 0; i < 6; i++) {
    await d.wheel(640, 330, -120);
    await nap(60);
  }
  await d.until(() => game.cam.mode === '3d', 60000);
  await nap(1200);
  const c = await spot(),
    j2 = await jumps();
  ok(
    'out to the map: same turn, no jump in turn or size',
    Math.abs(b.north - a.north) < 0.02 && j1.turn < 4 && j1.size < 0.1,
    JSON.stringify(j1),
  );
  ok(
    'and in again: the same',
    Math.abs(c.north - a.north) < 0.02 && j2.turn < 4 && j2.size < 0.12 && Math.hypot(c.x - a.x, c.y - a.y) < 60,
    JSON.stringify({ ...j2, off: Math.round(Math.hypot(c.x - a.x, c.y - a.y)) }),
  );
  await d.run(() => document.querySelector('#tomap').click());
  await nap(1700);
  const far = await spot();
  ok('the whole sheet lies north up', Math.abs(Math.sin(far.north)) < 0.01, JSON.stringify(far));
  // The user's "wrong town": Holm Weir is asked for, the player goes to Lowmere instead
  await d.run(() => {
    const w = game.world,
      h = w.places.holm.centre,
      l = w.places.lowmere.centre,
      c = game.cam;
    c.toMap(...h, 0.9);
    c.hooks.enter(...h, 1.2, 640, 330);
    setTimeout(() => {
      c.zoom(0.5, 640, 330);
      c.toMap(...l, 0.9);
      c.zoom(1.5, 640, 330);
    }, 350);
  });
  await d.until(() => game.cam.mode === '3d', 60000);
  await nap(5000);
  ok(
    'zooming in at Lowmere opens Lowmere, though Holm Weir was on its way',
    (await d.run(() => game.place)) === 'lowmere',
    await d.run(() => game.place),
  );

  // The map, with the legend for all of the region, and a layer nobody has told the page of but its name
  await d.run(() => {
    document.querySelector('#tomap').click();
  });
  await nap(1500);
  for (const id of ['ownership', 'homes', 'work', 'roads']) {
    await d.run(() => {
      const c = game.cam;
      c.want.turn = -0.25;
      c.toMap(5600, 4000, 0.85);
    });
    await nap(1200);
    const s = await d.run(SEEN, id),
      t = await d.run(TRUE);
    ok(`${id} on the map: the legend and the record agree`, same(s.legend, t[id]), JSON.stringify(s.legend));
    ok(`${id} on the map: what is in sight is painted`, all(s, id), `${s.painted} of ${s.seen}`);
    if (id !== 'ownership') await d.shot(`layers-${id}-map`);
  }
  await d.run(() => {
    game.layers.set('homes');
    game.cam.toMap(5500, 4100, game.cam.fit());
  });
  await nap(900);
  await d.shot('layers-homes-region');
  // A few months go by with the map in view: the answer goes along with them
  await d.run(() => {
    game.cam.toMap(5600, 4000, 0.85);
    game.speed = 3;
  });
  await nap(5500);
  await d.run(() => {
    game.speed = 0;
  });
  await nap(500);
  {
    const l = await d.run(() =>
        Object.fromEntries(
          [...document.querySelectorAll('#layers [data-tone]')].map(e => [e.dataset.tone, e.textContent]),
        ),
      ),
      t = await d.run(TRUE);
    ok(
      'after some months the legend still agrees',
      same(l, t.homes),
      JSON.stringify([await d.run(() => game.world.t), l]),
    );
  }
  // As a player feels it: the time between frames while the sheet is pushed about
  for (const id of [null, 'ownership'])
    for (const ppm of [0.3, 0.9]) {
      await d.run(
        (id, ppm) => {
          game.layers.set(id);
          game.cam.toMap(5600, 4000, ppm);
        },
        id,
        ppm,
      );
      await nap(1500);
      await d.run(() => {
        window.gaps = [];
        let l = 0;
        window.tick = t => {
          if (l) gaps.push(t - l);
          l = t;
          if (window.tick) requestAnimationFrame(window.tick);
        };
        requestAnimationFrame(window.tick);
      });
      await d.drag(900, 450, 600, 330, { steps: 60 });
      const g = await d.run(() => {
        window.tick = null;
        const a = gaps.sort((x, y) => x - y);
        return { median: +a[a.length >> 1].toFixed(1), p95: +a[Math.floor(a.length * 0.95)].toFixed(1) };
      });
      console.log(`dragging the map, ${id || 'no layer'}, ${ppm} px a metre, ms between frames`, JSON.stringify(g));
    }
  console.log(
    'drawing the map, calls only, ms',
    JSON.stringify(
      await d.run(async () => {
        const o = {},
          c = game.cam,
          m = game.map;
        for (const id of [null, 'ownership'])
          for (const ppm of [c.fit(), 0.3, 0.9]) {
            game.layers.set(id);
            c.toMap(5600, 4000, ppm);
            await new Promise(r => setTimeout(r, 1500));
            const T = [];
            for (let i = 0; i < 20; i++) {
              const t = performance.now();
              m.draw(game.world);
              T.push(performance.now() - t);
            }
            o[`${id || 'none'} ${ppm.toFixed(2)}`] = +T.sort((a, b) => a - b)[10].toFixed(1);
          }
        return o;
      }),
    ),
  );
  const errs = await d.run(async () => {
    const M = await import('/experiments/prototype/page/layers/index.mjs'),
      told = [],
      L = await M.load(['homes', 'no-such-layer'], m => told.push(m)),
      broken = M.answer(
        {
          id: 'x',
          name: 'X',
          legend: [{ tone: 'a', name: 'A', wash: 'blue' }],
          paint: () => [
            { plot: 'p0', tone: 'a' },
            { field: Object.keys(game.world.fields)[0], tone: 'b' },
            { road: 'marrable-holm', tone: 'a' },
          ],
        },
        game.world,
      );
    return { loaded: L.map(q => q.id).join(), told: told.length, left: broken.items.length, bad: broken.bad.length };
  });
  ok(
    'a faulty layer is told of and left out',
    errs.loaded === 'homes' && errs.told === 1 && errs.left === 1 && errs.bad === 2,
    JSON.stringify(errs),
  );

  // What it costs: the 3D picture turned a little in every frame, every other frame with the layer on, waiting for the
  // card each time
  if (!quick) {
    await d.run(() => game.desk.jump({ place: 'marrable' }));
    await d.until(() => game.cam.mode === '3d' && game.place === 'marrable', 60000);
    await nap(3000);
    await d.run(() => {
      const s = document.querySelector('#side');
      game.desk.close();
    });
    for (const id of ['ownership', 'roads'])
      for (const ppm of [1, 2.6, 7]) {
        const r = await d.run(
          async (id, ppm) => {
            const L = game.layers,
              v = game.view,
              mid = game.world.places.marrable.centre,
              o = document.querySelector('#over').getContext('2d'),
              [W, H] = game.cam.size();
            L.set(id);
            v.look({ x: mid[0], y: mid[1], ppm });
            game.cam.want.ppm = ppm;
            await new Promise(r => setTimeout(r, 2500));
            const T = [[], []],
              O = [];
            v.scale = 1;
            let turn = v.cam.turn;
            for (let i = 0; i < 160; i++) {
              const on = i % 4 < 2;
              L.land.on = on;
              turn += 0.002;
              v.about(W / 2, H / 2, { turn });
              v.gpu.sync();
              const t = performance.now();
              v.frame(t);
              v.gpu.sync();
              T[+on].push(performance.now() - t);
              const u = performance.now();
              L.over(o, W, H, true);
              O.push(performance.now() - u);
            }
            L.land.on = true;
            v.scale = 0;
            game.cam.want.turn = turn;
            const med = a => a.sort((x, y) => x - y)[a.length >> 1];
            return { without: +med(T[0]).toFixed(2), with: +med(T[1]).toFixed(2), lettering: +med(O).toFixed(2) };
          },
          id,
          ppm,
        );
        ok(
          `${id} at ${ppm} px a metre costs under 2 ms`,
          r.with - r.without + r.lettering < 2,
          JSON.stringify({ more: +(r.with - r.without + r.lettering).toFixed(2), ...r }),
        );
      }
  }
  // Far out at night: the names of the towns
  await d.run(() => {
    const v = game.view,
      m = game.world.places.marrable.centre;
    game.layers.set(null);
    game.desk.close();
    v.sky({ hour: 22.5 });
    v.look({ x: m[0], y: m[1], ppm: 0.9 });
    game.cam.want.ppm = 0.9;
  });
  await nap(3500);
  await d.shot('layers-names-night');
  ok(
    'no faults',
    !(await d.run(() => game.problems.length)),
    JSON.stringify(await d.run(() => game.problems)).slice(0, 900),
  );
} catch (e) {
  bad++;
  console.error(e.stack);
  await d.shot('layers-error');
  console.log(JSON.stringify(await d.run(() => window.game?.problems)).slice(0, 1500));
}
console.log(bad ? bad + ' wrong' : 'all good');
await d.close();
srv.kill();
process.exit(bad ? 1 : 0);
