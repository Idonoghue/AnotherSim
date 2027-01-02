// Lays out new land in a world that is already there, in many spots, and checks that nothing old moved.   node
// world/test-extend.mjs [seed] [only=spots:1/3,grow,single,money]     only: a part of it, for several side by side
import { load, extend } from './make.mjs';
import { check } from '../record.mjs';
import { faults } from './test.mjs';
import { raise } from '../raise.mjs';
import * as R from '../record.mjs';
import { rng } from '../../buildings/core.mjs';
import { overlaps } from './lay.mjs';
import { waste, RULES } from './divide.mjs';
import { area, inPoly, toSeg } from '../../buildings/parcels.mjs';
const only = process.argv
    .find(a => a.startsWith('only='))
    ?.slice(5)
    .split(','),
  want = k => !only || only.some(o => o.split(':')[0] === k),
  [nth, of] = (only?.find(o => o.startsWith('spots:'))?.slice(6) || '1/1').split('/').map(Number);
const seed = +(process.argv.slice(2).find(a => /^\d+$/.test(a)) || 1),
  base = JSON.stringify(await load(seed)),
  r = rng(7),
  rows = [];
let bad = 0;
const fail = s => {
  bad++;
  console.log('  WRONG', s);
};
const old = (a, b) => {
  for (const k of ['plots', 'streets', 'buildings', 'things', 'places'])
    for (const id in a[k]) if (JSON.stringify(a[k][id]) !== JSON.stringify(b[k][id])) return `${k} ${id}`;
  return null;
};
// The fields. Hectares add up to the last hundredth, plot by plot and farm by farm; nothing lies on what is left, which
// can be ploughed and has a gate in its hedge that nothing stands before; and no field was touched but those that say
// so
const hundredths = x => Math.round(x * 100),
  live = w => Object.values(w.fields).filter(f => f.gone == null),
  sumOf = L => L.reduce((n, f) => n + hundredths(f.ha), 0);
function fields(a, b, q, at) {
  const cut = new Set(q.fields.map(id => b.fields[id].of || id)),
    wrong = s => fail(`${at}: ${s}`);
  if (sumOf(live(a)) !== sumOf(live(b)) + sumOf(q.fields.map(id => b.fields[id]))) wrong('hectares do not add up');
  for (const id in b.fields) {
    const f = b.fields[id],
      g = a.fields[id];
    if (g && !cut.has(id)) {
      const { gate, ...x } = f,
        { gate: was, ...y } = g;
      if (JSON.stringify(x) !== JSON.stringify(y)) wrong(`${id} changed, and nobody said so`);
    }
    if (!g && f.of === undefined) wrong(`${id} came from nowhere`);
  }
  for (const id of cut) {
    const g = a.fields[id],
      L = Object.values(b.fields).filter(f => f.id === id || (f.of === id && !a.fields[f.id]));
    if (sumOf(L) !== hundredths(g.ha)) wrong(`${id}: ${sumOf(L)} of ${hundredths(g.ha)}`);
    for (const f of L) {
      if (f.gone != null) continue;
      const A = area(f.poly);
      if (Math.abs(A / 1e4 - f.ha) > 0.02 + 0.03 * f.ha)
        wrong(`${f.id} is ${(A / 1e4).toFixed(2)} ha and says ${f.ha}`);
      if (f.crop !== g.crop || f.owner !== g.owner || f.farm !== g.farm) wrong(`${f.id} is another field now`);
      if (A < RULES.least * 1e4 * 0.98 || waste(f.poly) > 0.47 * A) wrong(`${f.id} is a scrap`);
      if (!f.gate || !f.poly.some((p, i) => toSeg(f.gate, p, f.poly[(i + 1) % f.poly.length]) < 1))
        wrong(`${f.id} has no gate in its hedge`);
      for (const p of q.plots) if (overlaps(b.plots[p].poly, f.poly, 0.5)) wrong(`${p} stands on ${f.id}`);
    }
  }
  for (const h of Object.keys(b.farms))
    if (
      Math.abs(
        a.farms[h].ha -
          b.farms[h].ha -
          q.fields.filter(id => b.fields[id].farm === h).reduce((n, id) => n + b.fields[id].ha, 0),
      ) > 0.006
    )
      wrong(`${h} counts its land wrong`);
  for (const id of q.fields)
    for (const p of [b.log.filter(e => e.type === 'field-gone').map(e => e.id)])
      if (!p.includes(id)) wrong(`the log does not say that ${id} is gone`);
  for (const id of q.left)
    if (!b.log.some(e => e.type === 'field' && e.id === id && e.why)) wrong(`the log does not say that ${id} changed`);
}
const inside = ([x, y], w) => live(w).find(f => inPoly(f.poly, [x, y]));
if (!process.argv.includes('short') && want('spots'))
  for (const [k, place] of Object.keys(JSON.parse(base).places).entries()) {
    if (k % of !== nth - 1) {
      for (let i = 0; i < 5; i++) r(); // the same spots for everybody, whoever plays which place
      continue;
    }
    const w0 = JSON.parse(base),
      C = w0.places[place].centre;
    for (let i = 0; i < 5; i++) {
      const w = JSON.parse(base),
        a = r() * 6.283,
        d = i * 45,
        near = i ? [C[0] + Math.cos(a) * d, C[1] + Math.sin(a) * d] : undefined,
        homes = [10, 16, 24, 12, 40][i],
        t = performance.now(),
        q = extend(w, { place, homes, near }),
        ms = Math.round(performance.now() - t);
      rows.push({
        place,
        near: near?.map(Math.round).join(),
        asked: homes,
        ms,
        ...(q.ok
          ? {
              homes: q.homes,
              plots: q.plots.length,
              streets: q.streets.length,
              fields: q.fields.length,
              rebake: q.rebake,
            }
          : { why: q.why }),
      });
      if (!q.ok) {
        if (JSON.stringify(w) !== base) fail(`${place} ${i}: refused, but the world changed`);
        continue;
      }
      const moved = old(w0, w),
        f = faults(w, place),
        c = check(w);
      if (moved) fail(`${place} ${i}: ${moved} changed`);
      if (f.length) fail(`${place} ${i}: ${f.slice(0, 3)}`);
      if (c.length) fail(`${place} ${i}: ${c[0]}`);
      fields(w0, w, q, `${place} ${i}`);
      const v = JSON.parse(base);
      extend(v, { place, homes, near });
      if (JSON.stringify(v) !== JSON.stringify(w)) fail(`${place} ${i}: a second time gave something else`);
      for (const id of q.plots) {
        let up = false;
        for (const kit of ['terrace', 'cottage', 'shop'])
          try {
            const b = R.build(v, id, { kit });
            raise(v, b.id);
            up = true;
            break;
          } catch {
            if (v.plots[id].building) {
              delete v.buildings[v.plots[id].building];
              v.plots[id].building = null;
            }
          }
        if (!up) fail(`${place} ${i}: nothing can be built on ${id}`);
      }
      const m = JSON.parse(base),
        mill = extend(m, { place, near, use: 'works' });
      rows.push({
        place,
        near: near?.map(Math.round).join(),
        asked: 'works',
        ...(mill.ok
          ? {
              homes: mill.size.join(' x '),
              plots: mill.plots.length,
              streets: mill.streets.length,
              fields: mill.fields.length,
              rebake: mill.rebake,
            }
          : { why: mill.why }),
      });
      if (mill.ok) {
        fields(w0, m, mill, `${place} ${i}, works`);
        const moved = old(w0, m),
          f = faults(m, place);
        if (moved || f.length || check(m).length) fail(`${place} ${i}, works: ${moved || f[0] || check(m)[0]}`);
        const p = m.plots[mill.plots[0]];
        if (
          !['kiln', 'foundry', 'brewery'].some(k => {
            try {
              const b = R.build(m, p.id, { kit: k });
              raise(m, b.id);
              return true;
            } catch {
              if (p.building) {
                delete m.buildings[p.building];
                p.building = null;
              }
              return false;
            }
          })
        )
          fail(`${place} ${i}: no works fits`);
      }
      const w1 = JSON.parse(JSON.stringify(w)),
        again = extend(w, { place, homes: 8, near });
      if (again.ok) fields(w1, w, again, `${place} ${i}, a second time`);
      if (again.ok && faults(w, place).length) fail(`${place} ${i}, a second time: ${faults(w, place).slice(0, 2)}`);
    }
  }
// More homes add to the plan: at a step of the slider hardly anything that was in it goes. And what is left of a field
// can be divided again and again
if (want('grow')) {
  let had = 0,
    lost = 0;
  for (const place of Object.keys(JSON.parse(base).places)) {
    const C = JSON.parse(base).places[place].centre;
    for (const [dx, dy] of [
      [0, 0],
      [-110, 70],
      [120, -60],
    ]) {
      let was = null;
      for (let homes = 6; homes <= 60; homes += 6) {
        const w = JSON.parse(base),
          q = extend(w, { place, homes, near: [C[0] + dx, C[1] + dy], few: true });
        if (!q.ok) continue;
        const P = new Set(q.plots.map(id => w.plots[id].poly.join()));
        if (was) {
          had += was.size;
          lost += [...was].filter(p => !P.has(p)).length;
        }
        was = P;
      }
    }
  }
  console.log(`a plan that grows: ${lost} of ${had} plots gave way to a new street`);
  if (lost > 0.03 * had) fail('the plan does not grow, it changes');
}
// One plot for one building, all along the streets
if (want('single')) {
  const w = JSON.parse(base),
    T = { asked: 0, got: 0, cut: 0 },
    S = Object.values(w.streets).filter(s => !s.far && s.cls !== 'steps' && s.cls !== 'path' && !s.bridge),
    kits = ['inn', 'church', 'school', 'cottage', 'terrace', 'shop', 'villa', 'brewery'];
  let k = 0;
  for (let i = 0; i < S.length; i += 2) {
    const s = S[i],
      a = s.pts[(s.pts.length >> 1) - 1],
      b = s.pts[s.pts.length >> 1],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      sd = i % 4 ? 1 : -1,
      near = [b[0] - ((b[1] - a[1]) / l) * 17 * sd, b[1] + ((b[0] - a[0]) / l) * 17 * sd];
    if (!inside(near, w)) continue;
    const kit = kits[k++ % kits.length],
      v = JSON.parse(JSON.stringify(w)),
      q = extend(w, { place: s.place, kit, near });
    T.asked++;
    if (!q.ok) {
      if (JSON.stringify(v) !== JSON.stringify(w)) fail(`${kit} on ${s.id}: refused, but the world changed`);
      continue;
    }
    T.got++;
    T.cut += q.fields.length;
    const at = `${kit} on ${s.id}`;
    fields(v, w, q, at);
    if (q.plots.length !== 1 || q.streets.length) fail(`${at}: more than one plot`);
    const f = faults(w, s.place).filter(t => t.includes(q.plots[0]));
    if (f.length) fail(`${at}: ${f[0]}`);
    const b2 = JSON.parse(JSON.stringify(w));
    try {
      raise(b2, R.build(b2, q.plots[0], { kit }).id);
    } catch (e) {
      fail(`${at}: ${e.message}`);
    }
  }
  console.log(`single plots: ${T.got} of ${T.asked}, all in one world, ${T.cut} pieces cut off fields`);
  if (T.got < 0.6 * T.asked) fail('too few single plots');
  const deep = live(w).find(f => {
    const m = f.poly.reduce((a, p) => [a[0] + p[0] / f.poly.length, a[1] + p[1] / f.poly.length], [0, 0]);
    f.m = m;
    const P = w.places[f.place];
    return (
      f.ha > 1.5 &&
      m[0] > P.at[0] + 9 &&
      m[1] > P.at[1] + 9 &&
      m[0] < P.at[0] + P.W - 9 &&
      m[1] < P.at[1] + P.D - 9 &&
      inPoly(f.poly, m) &&
      Object.values(w.streets).every(s => s.pts.every(p => Math.hypot(p[0] - m[0], p[1] - m[1]) > 56))
    );
  });
  if (deep) {
    const q = extend(w, { place: deep.place, kit: 'inn', near: deep.m });
    console.log('in the middle of a field:', q.why);
    if (q.ok || !/No street/.test(q.why)) fail('an inn in the middle of a field');
  } else console.log('no field lies far from every street');
}
// Money: what the button says is what is paid, only for what is taken, and the farm reckons with what it has left
if (want('money')) {
  const { start, month, allMoney } = await import('../sim/index.mjs'),
    A = await import('../sim/acts.mjs'),
    { farms } = await import('../sim/farms.mjs'),
    w = start(JSON.parse(base)),
    C = w.places.marrable.centre,
    US = 'administration',
    round = x => Math.round(x * 100) / 100,
    tried = [{ place: 'marrable', homes: 24, near: [C[0] - 250, C[1] + 40], few: true, since: 0 }];
  {
    const s = Object.values(w.streets).find(
      s =>
        s.place === 'cray' &&
        s.cls === 'road' &&
        s.pts.length > 6 &&
        [1, -1].some(sd => {
          const [a, b] = [s.pts[2], s.pts[3]],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]),
            p = [b[0] - ((b[1] - a[1]) / l) * 17 * sd, b[1] + ((b[0] - a[0]) / l) * 17 * sd];
          return (
            inside(p, w) &&
            A.quote(w, 'layOut', { place: 'cray', kit: 'inn', near: p }).ok &&
            tried.push({ place: 'cray', kit: 'inn', near: p, since: 0 })
          );
        }),
    );
    if (!s) fail('no spot for an inn in Cray');
  }
  for (const args of tried) {
    const before = JSON.stringify(w),
      q = A.quote(w, 'layOut', args);
    if (JSON.stringify(w) !== before) fail('a quote changed the world');
    if (!q.ok) {
      fail(`no quote: ${q.why}`);
      continue;
    }
    console.log(`${q.say}. ${q.taken}. ${q.cost} pounds, ${q.now} now`);
    const v = JSON.parse(before),
      all = allMoney(w),
      ha = p => farms(w, p).reduce((n, h) => n + h.ha, 0),
      h0 = ha(args.place),
      r = A.layOut(w, { ...args, shown: q.drawing });
    if (!r.ok) {
      fail(r.why);
      continue;
    }
    if (Math.abs(allMoney(w) - all) > 1e-6) fail('money was made or lost');
    const gone = Object.values(w.fields).filter(f => f.gone != null && v.fields[f.id]?.gone == null),
      took = gone.reduce((n, f) => n + f.ha, 0),
      paid = v.parties[US].cash - w.parties[US].cash,
      due = gone.filter(f => f.owner !== US).reduce((n, f) => n + A.fieldPrice(v, f), 0),
      whole = [...new Set(gone.map(f => f.of || f.id))].reduce((n, id) => n + A.fieldPrice(v, v.fields[id]), 0);
    console.log(`  ground: ${round(due)} pounds for ${round(took)} ha; whole fields would have been ${round(whole)}`);
    if (Math.abs(paid - q.now) > 0.02) fail(`paid ${paid}, asked ${q.now}`);
    if (args.kit ? due > q.cost : Math.abs(paid - due) > 0.02) fail(`paid ${paid} for ground worth ${due}`);
    if (!(due < whole)) fail('the whole of the fields was paid for');
    if (Math.abs(h0 - ha(args.place) - took) > 1e-6)
      fail(`the farms of ${args.place} still reckon with ${ha(args.place)} ha`);
    if (args.kit && !A.quote(w, 'build', { plot: r.plots[0], kit: args.kit }).ok)
      fail('the inn cannot be built on its plot');
  }
  const f = JSON.parse(JSON.stringify(w));
  for (let i = 0; i < 14; i++) {
    month(w);
    month(f);
  }
  if (JSON.stringify(w) !== JSON.stringify(f))
    fail('saved and loaded after a field was divided, it goes on differently');
  if (check(w).length) fail(check(w)[0]);
}
if (rows.length) console.table(rows);
console.log(bad ? bad + ' wrong' : 'nothing wrong');
process.exit(bad ? 1 : 0);
