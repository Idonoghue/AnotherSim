// Does everything that moves by itself behave?   node ../gpu.mjs node test-life.mjs [pictures]
// A pause stops it dead and play goes on from the same spot. Nobody jumps, walks through walls, water or each other, or
// comes and goes in sight except through a door. Traffic follows trade. What it costs.
import fs from 'node:fs';
import { rig } from './rig.mjs';
const { d, strip, end, go, nap } = await rig({ limit: 330 });
let bad = 0;
const ok = (what, yes, more = '') => {
    if (!yes) bad++;
    console.log(yes ? 'ok   ' : 'WRONG', what, more);
  },
  pictures = process.argv.includes('pictures');
const key = n => d.key(String(n), { code: 'Digit' + n });
try {
  await d.run(async () => {
    if (!globalThis.life) (await import('/experiments/prototype/life/crowd.mjs')).live(game.view, () => game.world);
  });
  await d.run(async () => {
    const sim = await import('/experiments/prototype/sim/index.mjs');
    for (let i = 0; i < 2; i++) sim.month(game.world);
    game.view.follow(game.world);
  });
  await go({ x: 5590, y: 4022, ppm: 9, turn: 0 });
  await key(1);
  await nap(3500);
  const n = await d.run(() => ({
    ...life.movers.stats,
    carts: life.carts.list.length,
    people: life.people.list.length,
    herds: life.beasts.herds.length,
    fault: String(life.movers.fault?.stack || ''),
  }));
  ok(
    'carts, people and beasts are there',
    n.carts > 60 && n.people > 30 && n.herds > 20 && !n.fault,
    JSON.stringify(n),
  );

  // ---- The pause
  const where = () =>
    d.run(() =>
      JSON.stringify([
        game.view.stage.now,
        life.carts.list.map(c => [c.s, c.u]),
        life.people.list.map(p => [p.id, p.s, p.u, p.look]),
      ]),
    );
  await key(0);
  await nap(700);
  const a = await where();
  // The picture goes on sharpening in a pause, and models still come in from the country: that isn't movement. It has
  // to come to rest, though, and then stay the same.
  const rest = async () => {
      let last = -1,
        since = Date.now();
      const t = Date.now();
      while (Date.now() - t < 60000) {
        const [n, busy] = await d.run(() => [
          game.view.stats.frame + ':' + (game.view.sites.get(game.view.here)?.town?.distant?.length ?? 0),
          game.view.busy,
        ]);
        /* the country's models come in batches, up to 3 s apart */ if (n !== last || busy) {
          last = n;
          since = Date.now();
        }
        if (Date.now() - since > 6000) return ((Date.now() - t) / 1000).toFixed(1) + ' s';
        await nap(200);
      }
      return null;
    },
    rested = await rest();
  ok('the picture comes to rest', rested, rested || '');
  const p1 = fs.readFileSync(await d.shot('life-pause-1'));
  await nap(1500);
  const p2 = fs.readFileSync(await d.shot('life-pause-2'));
  ok('a pause stops everybody dead', a === (await where()));
  ok('and the picture stays as it is', p1.equals(p2));
  const s0 = await d.run(() => life.people.list.map(p => [p.id, p.x, p.y]));
  await key(1);
  await nap(250);
  await key(0);
  const s1 = new Map(await d.run(() => life.people.list.map(p => [p.id, [p.x, p.y]])));
  ok(
    'and they go on from the same spot',
    s0.every(([id, x, y]) => !s1.has(id) || Math.hypot(s1.get(id)[0] - x, s1.get(id)[1] - y) < 1.2),
  );

  // ---- Four minutes of life, step by step, looking hard at each step
  await go({ x: 5590, y: 4022, ppm: 6 });
  const r = await d.run(async () => {
    const S = game.view.stage,
      { planOf, corners } = await import('/experiments/prototype/life/doors.mjs'),
      G = await import('/experiments/prototype/world/region.mjs'),
      w = game.world,
      L = life,
      plans = [],
      o = {
        steps: 0,
        jump: [],
        pop: [],
        wall: [],
        wet: [],
        carts: [],
        bump: 0,
        pairs: 0,
        run: [],
        stuck: [],
        cartsIn: 0,
      };
    const T = L.town,
      at = [L.ox, L.oy];
    // What counts as a wall: whatever a building's model has between knee and head (38 cm to 1.65 m, planOf in
    // doors.mjs): walls, fences, stalls, trunks, and hedges and bushes, which are leaves too.
    // What doesn't: leaves that hang, with nothing of them lower than 1.2 m. People walk under branches; a tree in a
    // market lane once made 270 "walls" out of nothing. The model only knows a material's number, so what it is comes
    // from the card's own table.
    const g = game.view.gpu.gl,
      LEAF = (await import('/experiments/buildings/glsl.mjs')).TYPES.indexOf('leaf'),
      table = g.createFramebuffer(),
      solid = it => {
        const f = corners(it.full),
          u = new Uint32Array(f.buffer, f.byteOffset, f.length),
          px = new Float32Array(1020 * it.rows * 4),
          was = g.getParameter(g.FRAMEBUFFER_BINDING);
        g.bindFramebuffer(g.FRAMEBUFFER, table);
        g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, T.mats.tex, 0);
        g.readPixels(0, it.first / 340, 1020, it.rows, g.RGBA, g.FLOAT, px);
        g.bindFramebuffer(g.FRAMEBUFFER, was);
        const o = new Float32Array(f.length);
        let n = 0;
        for (let i = 0; i < f.length; i += 15) {
          if (Math.round(px[u[i + 4] * 12 + 3]) === LEAF) {
            leaves.all++;
            if (Math.min(f[i + 2], f[i + 7], f[i + 12]) > 1.2) {
              leaves.hang++;
              continue;
            }
          }
          o.set(f.subarray(i, i + 15), n);
          n += 15;
        }
        return o.subarray(0, n);
      },
      leaves = { all: 0, hang: 0 };
    for (const b of Object.values(w.buildings))
      if (b.place === L.place && b.gone == null) {
        const it = T.items.get(b.id),
          p = w.plots[b.plot];
        if (it?.full)
          plans.push({
            id: b.id,
            kit: b.kit,
            m: planOf(
              solid(it),
              p.poly.map(([x, y]) => [x - at[0], y - at[1]]),
              { pad: 0.3 },
            ),
          });
      }
    const cell = new Map();
    for (const p of plans)
      for (let i = Math.floor(p.m.x0 / 40); i <= (p.m.x0 + p.m.nx * 0.25) / 40; i++)
        for (let j = Math.floor(p.m.y0 / 40); j <= (p.m.y0 + p.m.ny * 0.25) / 40; j++) {
          const k = i * 1000 + j;
          (cell.get(k) || cell.set(k, []).get(k)).push(p);
        }
    const walled = (x, y) => {
      for (const p of cell.get(Math.floor(x / 40) * 1000 + Math.floor(y / 40)) || []) if (p.m.at(x, y)) return p;
      return null;
    };
    let was = new Map(),
      cw = new Map();
    const seen = { stage: S, ...S.seen };
    const t0 = performance.now();
    let worst = 0,
      total = 0;
    for (let i = 0; i < 1200; i++) {
      S.now += 0.2;
      for (const l of L.movers.lists.values()) l.n = 0;
      const t = performance.now();
      L.fill(seen);
      const ms = performance.now() - t;
      worst = Math.max(worst, ms);
      total += ms;
      o.steps++;
      const now = new Map(),
        cn = new Map();
      for (const p of L.people.list) {
        now.set(p.id, p);
        const q = was.get(p.id);
        if (q) {
          const k = Math.hypot(p.x - q[0], p.y - q[1]);
          if (k > 0.65) o.jump.push([p.id, k]);
        } else if (i && p.s > 0.6 && L.sees(p.x, p.y, -1)) o.pop.push(['came', p.x, p.y]);
        const inn = Math.min(p.s, p.line.L - p.s);
        if (inn > 2.2) {
          const h = walled(p.x - at[0], p.y - at[1]);
          if (h) o.wall.push([h.id, h.kit, +inn.toFixed(1), +p.x.toFixed(1), +p.y.toFixed(1)]);
          const e = p.line.E[p.i];
          if (!e.deck && G.wet(p.x, p.y) > 0.3) o.wet.push([p.x, p.y]);
        }
      }
      for (const [id, q] of was) if (!now.has(id) && !q[2] && L.sees(q[0], q[1], -1)) o.pop.push(['went', q[0], q[1]]);
      was = new Map([...now].map(([id, p]) => [id, [p.x, p.y, p.s > p.line.L - 0.6]]));
      for (const c of L.carts.list) {
        const id = c.key + c.i,
          q = cw.get(id);
        if (q) {
          const k = Math.hypot(c.x - q[0], c.y - q[1]);
          if (k > 1.2) o.jump.push([id, k]);
        } else if (i && L.sees(c.x, c.y, 0)) o.pop.push(['cart', c.x, c.y]);
        cn.set(id, [c.x, c.y]);
        if (c.held > 40) o.stuck.push([id, +c.x.toFixed(), +c.y.toFixed()]);
        const e = c.line.E[c.at || 0];
        if (Number.isNaN(c.line.Z[c.at || 0]) && G.wet(c.x, c.y) > 0.5) o.wet.push(['cart', c.x, c.y]);
        if (e.place === L.place) {
          o.cartsIn++;
          const h = walled(c.x - at[0], c.y - at[1]);
          if (h) o.wall.push(['cart ' + id, h.id, h.kit]);
        }
      }
      cw = cn;
      if (i % 5 === 0) {
        const C = L.carts.list;
        for (let a = 0; a < C.length; a++)
          for (let b = a + 1; b < C.length; b++) {
            const p = C[a],
              q = C[b];
            if (Math.abs(p.x - q.x) < 2.6 && Math.abs(p.y - q.y) < 2.6) {
              const x = q.x - p.x,
                y = q.y - p.y,
                f = Math.abs(x * Math.cos(p.a) + y * Math.sin(p.a)),
                l = Math.abs(y * Math.cos(p.a) - x * Math.sin(p.a));
              if (f < 2.4 && l < 0.75)
                o.carts.push([+p.x.toFixed(), +p.y.toFixed(), +l.toFixed(2), p.key + p.i, q.key + q.i]);
            }
          }
        const P = L.people.list;
        for (let a = 0; a < P.length; a++)
          for (let b = a + 1; b < P.length; b++) {
            const k = Math.hypot(P[a].x - P[b].x, P[a].y - P[b].y);
            if (k < 1.5) {
              o.pairs++;
              if (k < 0.28) o.bump++;
            }
          }
      }
      if (i % 60 === 59) await new Promise(r => setTimeout(r));
    }
    const few = L => {
      const m = new Map();
      for (const q of L) {
        const k = q.filter(v => typeof v === 'string').join(' ') || 'x';
        m.set(k, (m.get(k) || 0) + 1);
      }
      return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8);
    };
    g.deleteFramebuffer(table);
    return {
      leaves,
      steps: o.steps,
      script: +(total / o.steps).toFixed(3),
      worst: +worst.toFixed(2),
      jumps: o.jump.length,
      jump: o.jump.slice(0, 4),
      pops: o.pop.length,
      pop: o.pop.slice(0, 4),
      walls: o.wall.length,
      wall: few(o.wall),
      wallAt: o.wall.slice(0, 4),
      wet: o.wet.length,
      wetAt: o.wet.slice(0, 3),
      carts: o.carts.length,
      cartsAt: few(o.carts),
      where: o.carts.slice(0, 5),
      pairs: o.pairs,
      bump: o.bump,
      stuck: few(o.stuck),
      out: L.people.list.length,
      cartSteps: o.cartsIn,
      fault: String(L.movers.fault || ''),
    };
  });
  if (pictures) console.log(JSON.stringify(r, null, 1));
  ok('nobody jumps', !r.jumps, JSON.stringify(r.jump));
  ok('nobody comes or goes in sight', !r.pops, r.pops + ' ' + JSON.stringify(r.pop));
  ok('nobody walks through a wall', r.walls < r.steps * r.out * 0.0015, r.walls + ' ' + JSON.stringify(r.wall));
  ok(
    'leaves are told from walls',
    r.leaves.hang > 0 && r.leaves.hang < r.leaves.all,
    `${r.leaves.hang} of ${r.leaves.all} hang and don't count`,
  );
  ok('or through water', !r.wet, JSON.stringify(r.wetAt));
  ok('carts keep clear of each other', r.carts < r.steps * 0.005, `${r.carts} ${JSON.stringify(r.where)}`);
  ok('people step round each other', r.bump <= r.pairs * 0.03, `${r.bump} of ${r.pairs} close meetings`);
  ok('no cart is stuck', !r.stuck.length, JSON.stringify(r.stuck));

  // ---- Trade: the pit shuts
  const t = await d.run(() => {
    const coal = () => life.carts.list.filter(c => c.key.includes('>coal>')).length,
      o = [coal()],
      E = game.world.econ,
      S = game.view.stage,
      seen = { stage: S, ...S.seen };
    const keep = E.moved;
    E.moved = Object.fromEntries(Object.entries(keep).filter(([k]) => !k.endsWith('>coal')));
    life.month = -1;
    for (let i = 0; i < 1500; i++) {
      S.now += 0.2;
      for (const l of life.movers.lists.values()) l.n = 0;
      life.fill(seen);
    }
    o.push(coal());
    E.moved = keep;
    return o;
  });
  ok('no coal, no coal carts', t[0] > 10 && t[1] === 0, t.join(' then '));

  // ---- What it costs, with a wait that is one: on this machine only
  await go({ x: 5600, y: 4010, ppm: 4 });
  const script = await d.run(async () => {
      const S = game.view.stage,
        seen = { stage: S, ...S.seen };
      let sum = 0;
      for (let i = 0; i < 900; i++) {
        S.now += 1 / 60;
        for (const l of life.movers.lists.values()) l.n = 0;
        const t = performance.now();
        life.fill(seen);
        sum += performance.now() - t;
      }
      return sum / 900;
    }),
    cost = await d.run(async () => {
      const v = game.view,
        S = v.stage,
        g = v.gpu,
        run = on => {
          S.movers = on ? life.movers : null;
          const a = [];
          for (let i = 0; i < 9; i++) {
            /* twelve frames at a time, or it is mostly the waiting that is measured */ const t = performance.now();
            for (let k = 0; k < 12; k++) {
              S.now += 0.033;
              S.breathe();
            }
            g.sync();
            a.push((performance.now() - t) / 12);
          }
          return a.sort((x, y) => x - y)[4];
        };
      run(true);
      const off = run(false),
        on = run(true),
        off2 = run(false),
        on2 = run(true);
      S.movers = life.movers;
      return { on: +((on + on2) / 2).toFixed(2), off: +((off + off2) / 2).toFixed(2), ...life.movers.stats };
    });
  console.log('cost at 4 pixels a metre:', JSON.stringify(cost));
  ok('under 2 ms to draw', cost.on - cost.off < 2, (cost.on - cost.off).toFixed(2) + ' ms');
  ok(
    'under 1 ms of script a frame',
    script < 1,
    `${script.toFixed(2)} ms; a step of the carts and people, five a second, ${r.script}, at worst ${r.worst}`,
  );
  ok(
    'no problems',
    !(await d.run(() => game.problems)).length,
    JSON.stringify(await d.run(() => game.problems)).slice(0, 400),
  );
  if (pictures) {
    for (const [k, i] of [
      ['person', 0],
      ['cart', 1],
    ]) {
      const at = await d.run(i => {
        const v = game.view.look(),
          L = (
            i
              ? life.carts.list.filter(c => c.kind === 'cart' && c.v > 1)
              : life.people.list.filter(p => Math.min(p.s, p.line.L - p.s) > 25)
          ).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y));
        return [L[0].x, L[0].y];
      }, i);
      await go({ x: at[0], y: at[1], ppm: 15 });
      await d.run(() => {
        game.view.run(false);
        game.speed = 0;
      });
      await strip(
        'life-strip-' + k,
        await d.run(() => game.view.stage.now),
        10,
        0.1,
        i ? [540, 260, 200, 150] : [590, 290, 100, 100],
        i ? 2 : 4,
        5,
      );
    }
    await go({ x: 5590, y: 4022, ppm: 14 });
    await strip('life-strip-street', await d.run(() => game.view.stage.now), 8, 0.2, [400, 200, 480, 300], 1, 4);
    await go({ x: 5600, y: 4010, ppm: 5 });
    await strip('life-strip-town', await d.run(() => game.view.stage.now), 6, 1.2, [320, 180, 640, 360], 1, 3);
  }
} catch (e) {
  bad++;
  console.error(e.stack || e.message);
}
const L = d.log.filter(l => !/404/.test(l));
if (L.length)
  console.log(
    L.slice(-5)
      .map(s => s.slice(0, 600))
      .join('\n'),
  );
console.log(bad ? bad + ' wrong' : 'all good');
await end(bad ? 1 : 0);
