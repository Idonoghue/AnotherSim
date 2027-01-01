// What is shown before paying is what is built: streets and a building, drawn, left alone, paid for, compared.
//   node tools/test.mjs build
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'go=marrable',
  async run(t) {
    const { d, ok, calm, still, months, nap } = t,
      press = async sel => {
        const r = await d.run(s => {
          const e = [...document.querySelectorAll(s)].find(e => e.offsetParent && !e.disabled);
          if (!e) return null;
          e.scrollIntoView({ block: 'nearest' });
          const b = e.getBoundingClientRect();
          return [b.x + b.width / 2, Math.min(b.y + b.height / 2, innerHeight - 8)];
        }, sel);
        if (!r) throw Error('no button ' + sel);
        await d.click(...r);
        await calm();
      },
      text = () => d.run(() => document.querySelector('#side').innerText.replace(/\n+/g, ' | ').slice(0, 600)),
      world = () => d.run(() => JSON.stringify(game.world)),
      button = () => d.run(() => document.querySelector('#side [data-press=yes]')?.textContent.trim());
    const at = p =>
        d.run(p => {
          const q = game.cam.mode === '3d' ? game.view.project(p) : game.cam.toScreen(...p);
          return [q[0], q[1] + document.querySelector('#stage').getBoundingClientRect().top];
        }, p),
      planned = () => d.until(() => game.desk.plans.right(), 20000),
      slide = v =>
        d.run(v => {
          const e = document.querySelector('#side [data-field=homes]');
          e.value = v;
          e.dispatchEvent(new Event('input', { bubbles: true }));
        }, v);
    // Do the fields that were divided look it? From the record and the picture alone: where the plough has been is read
    // back from the painted ground, and the hedges from what is drawn. root: one field, or all of them.
    const divided = async (when, root) => {
      await d.until(() => !game.view.busy, 60000);
      const at0 = await d.run(root => {
        const F = Object.values(game.world.fields),
          t = F.find(f => f.gone != null && f.of && (!root || f.of === root)),
          P = t.poly,
          m = [0, 1].map(k => P.reduce((a, p) => a + p[k], 0) / P.length);
        game.cam.fly({ x: m[0], y: m[1], ppm: 3 });
        return t.of;
      }, root);
      await still();
      const r = await d.run(root => {
        const w = game.world,
          v = game.view,
          s = v.sites.get(v.here),
          T = s.town,
          F = Object.values(w.fields),
          inn = (P, [x, y]) => {
            let c = false;
            for (let i = 0, j = P.length - 1; i < P.length; j = i++)
              if (
                P[i][1] > y !== P[j][1] > y &&
                x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]
              )
                c = !c;
            return c;
          },
          far = (p, a, b) => {
            const x = b[0] - a[0],
              y = b[1] - a[1],
              t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
            return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t);
          },
          rim = (p, P) => Math.min(...P.map((a, i) => far(p, a, P[(i + 1) % P.length])));
        const parts = F.filter(f => f.id === root || f.of === root),
          taken = parts.filter(f => f.gone != null),
          left = parts.filter(f => f.gone == null),
          H = T.plants
            .filter(q => /^hedge/.test(q.kind || ''))
            .flatMap(q =>
              Array.from({ length: q.spots.length / 4 }, (_, i) => [
                q.spots[i * 4] + s.at[0],
                q.spots[i * 4 + 1] + s.at[1],
                q.spots[i * 4 + 2],
              ]),
            )
            .filter(p => p[2] > -5000),
          P = Object.values(w.plots).filter(p => p.gone == null && taken.some(f => p.poly.some(q => inn(f.poly, q))));
        let along = 0,
          green = 0;
        for (const f of left)
          f.poly.forEach((a, i) => {
            const b = f.poly[(i + 1) % f.poly.length],
              L = Math.hypot(b[0] - a[0], b[1] - a[1]),
              m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            if (!taken.some(q => rim(m, q.poly) < 0.3)) return;
            for (let d = 3; d < L - 3; d += 2) {
              const p = [a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L];
              if (f.gate && Math.hypot(p[0] - f.gate[0], p[1] - f.gate[1]) < 6) continue;
              along++;
              if (H.some(h => Math.hypot(h[0] - p[0], h[1] - p[1]) < 3.2)) green++;
            }
          });
        // What the painter wrote down for each spot: from 16 on it is a field
        const R = v.stage.land.ring,
          g = v.gpu,
          gl = g.gl,
          fb = g.fbo([R.sort]),
          px = new Uint8Array(4),
          sort = p => {
            const i = Math.floor(p[0] / R.span),
              j = Math.floor(p[1] / R.span),
              m = a => ((a % R.N) + R.N) % R.N,
              q = R.slots[m(j) * R.N + m(i)];
            if (!q || q[0] !== i || q[1] !== j) return null;
            const t = p.map(x => ((Math.floor(x / R.step) % R.side) + R.side) % R.side);
            gl.readPixels(t[0], t[1], 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            return px[0];
          };
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        const count = L => {
            let n = 0,
              ploughed = 0;
            for (const f of L) {
              const X = f.poly.map(p => p[0]),
                Y = f.poly.map(p => p[1]);
              for (let x = Math.min(...X) + 1; x < Math.max(...X); x += 4)
                for (let y = Math.min(...Y) + 1; y < Math.max(...Y); y += 4) {
                  const p = [x, y];
                  if (!inn(f.poly, p) || rim(p, f.poly) < 1.5) continue;
                  const k = sort(p);
                  if (k === null) continue;
                  n++;
                  if (k >= 16) ploughed++;
                }
            }
            return [ploughed, n];
          },
          out = {
            along,
            green,
            taken: count(taken),
            left: count(left),
            inPlots: H.filter(h => P.some(p => inn(p.poly, h))).length,
          };
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(fb);
        return out;
      }, at0);
      ok(
        `${when}: a hedge along the new edge of ${at0}`,
        r.along > 0 && r.green >= 0.85 * r.along,
        `${r.green} of ${r.along} spots`,
      );
      ok(
        `${when}: no plough on what was taken`,
        r.taken[1] > 20 && r.taken[0] === 0,
        `${r.taken[0]} of ${r.taken[1]} spots`,
      );
      ok(
        `${when}: and the rest is still a field`,
        r.left[1] > 20 && r.left[0] >= 0.97 * r.left[1],
        `${r.left[0]} of ${r.left[1]} spots`,
      );
      ok(`${when}: no old hedge on the new plots`, r.inPlots === 0, String(r.inPlots));
      return at0;
    };
    await still();
    const C = await d.run(() => game.world.places.marrable.centre),
      spot = [C[0] - 250, C[1] + 40];
    // Streets
    await d.run(([x, y]) => game.cam.fly({ x, y, ppm: 3.2 }), spot);
    await calm();
    const before = await world();
    await press('[data-open=build]');
    await press('[data-tab=streets]');
    let p = await at(spot);
    await d.move(p[0] - 30, p[1]);
    await nap(100);
    await d.move(...p);
    await d.until(() => game.desk.plans.plan?.x.ok, 20000);
    ok(
      'a plan lies under the hand before anything is pressed',
      await d.run(() => !game.desk.q && game.desk.plans.plan.x.plots.length > 0),
    );
    await d.click(...p);
    await planned();
    await calm();
    console.log(await text());
    ok('the sum stands on the button', /^Lay out for £\d/.test(await button()), await button());
    const T = await d.run(async () => {
      const e = document.querySelector('#side [data-field=homes]'),
        P = game.desk.plans,
        out = [];
      for (const v of [8, 12, 20, 24, 30, 36, 44, 52, 60, 40, 28, 18, 10]) {
        e.value = v;
        e.dispatchEvent(new Event('input', { bubbles: true }));
        const t = performance.now();
        while (!P.right()) await new Promise(r => setTimeout(r, 4));
        out.push([v, Math.round(performance.now() - t)]);
      }
      return out;
    });
    console.log('milliseconds behind the slider', T.map(t => t.join(': ')).join(', '));
    {
      const L = await d.run(async () => {
        const e = document.querySelector('#side [data-field=homes]'),
          P = game.desk.plans,
          out = [];
        for (let v = 6; v <= 40; v += 2) {
          e.value = v;
          e.dispatchEvent(new Event('input', { bubbles: true }));
          while (!P.right()) await new Promise(r => setTimeout(r, 4));
          out.push(P.plan.x.plots.map(id => P.plan.plots[id].poly.join()));
        }
        return out;
      });
      const lost = L.map((p, i) => (i ? L[i - 1].filter(q => !p.includes(q)).length : 0));
      ok(
        'more homes add to the plan on the screen',
        lost.reduce((a, b) => a + b, 0) <= 3,
        `plots that gave way, step by step: ${lost.join(' ')}`,
      );
    }
    // How soon a plan comes is judged in test-plans.mjs
    const n = await d.run(() => game.desk.plans.stats.plans.length);
    for (let v = 6; v <= 60; v += 2) {
      await slide(v);
      await nap(12); // a hand on the slider
    }
    await slide(24);
    ok(
      'while a plan is being drawn nothing can be paid',
      await d.run(() => document.querySelector('#side [data-press=yes]').disabled || game.desk.plans.right()),
    );
    await planned();
    const last = await d.run(() => ({
      homes: game.desk.plans.plan.args.homes,
      drawn: game.desk.plans.stats.plans.length,
    }));
    ok('dragged fast, the last place of the slider wins', last.homes === 24, `${last.drawn - n} plans for 29 steps`);
    if (await d.run(() => !!document.querySelector('#side [data-press=frame]'))) {
      await press('[data-press=frame]');
      await calm();
      ok('all of it can be brought into sight', await d.run(() => !game.desk.plans.hidden()));
      p = await at(spot);
    }
    await d.move(20, 300);
    await calm();
    await d.shot('build-1-streets');
    console.log(await text());
    await press('[data-press=no]');
    ok('a proposal left alone changes nothing in the world', before === (await world()));
    await d.run(([x, y]) => game.cam.fly({ x, y, ppm: 3.2 }), spot);
    await calm();
    p = await at(spot);
    await d.click(...p);
    await planned();
    await slide(24);
    await planned();
    await calm();
    const shown = await d.run(() => {
      const q = game.desk.plans.plan;
      return {
        plots: q.x.plots.map(id => q.plots[id].poly),
        streets: q.x.streets.map(id => q.streets[id].pts),
        fields: q.x.fields,
        left: q.x.left.map(id => q.fields[id]),
        ha: q.x.fields.map(id => q.fields[id].ha),
        sum: game.desk.q.sum,
        cash: game.world.parties.administration.cash,
      };
    });
    ok('and still nothing', before === (await world()));
    await press('[data-press=yes]');
    await calm();
    const made = await d.run(() => {
      const w = game.world,
        s = w.econ.sites.at(-1),
        P = s.plots.map(id => w.plots[id]),
        S = Object.values(w.streets).slice(-1);
      return {
        ids: s.plots,
        plots: P.map(p => p.poly),
        q: !!game.desk.q,
        all: Object.values(w.streets).map(s => s.pts),
        gone: Object.values(w.fields)
          .filter(f => f.gone != null)
          .map(f => f.id),
        fields: w.fields,
        cash: w.parties.administration.cash,
      };
    });
    ok(
      'the plots laid out are those that were shown',
      JSON.stringify(made.plots) === JSON.stringify(shown.plots),
      `${made.plots.length} plots`,
    );
    ok(
      'and the streets',
      JSON.stringify(made.all.slice(-shown.streets.length)) === JSON.stringify(shown.streets),
      `${shown.streets.length} streets`,
    );
    ok(
      'and the fields taken',
      shown.fields.every(f => made.gone.includes(f)) && made.gone.length === shown.fields.length,
      `${shown.ha.reduce((a, b) => a + b, 0).toFixed(2)} ha`,
    );
    ok(
      'the rest of each field stays, as it was shown',
      shown.left.length > 0 && shown.left.every(f => JSON.stringify(made.fields[f.id]) === JSON.stringify(f)),
      shown.left.map(f => `${f.id} ${f.ha}`).join(', '),
    );
    {
      const old = JSON.parse(before).fields,
        cut = [...new Set(shown.fields.map(id => made.fields[id].of || id))],
        c = x => Math.round(x * 100);
      ok(
        'hectares add up',
        cut.every(
          id =>
            c(old[id].ha) ===
            Object.values(made.fields)
              .filter(f => f.id === id || f.of === id)
              .reduce((n, f) => n + c(f.ha), 0),
        ),
        cut.join(', '),
      );
      const A = shown.cash - made.cash,
        due = await d.run(async ids => {
          const { fieldPrice } = await import('../sim/acts.mjs');
          return ids.reduce((n, id) => n + fieldPrice(game.world, game.world.fields[id]), 0);
        }, shown.fields);
      ok('only what was taken is paid for', Math.abs(A - due) < 0.02, `£${A.toFixed(2)}`);
    }
    {
      const was = await d.run(() => ({ ...game.cam.spot() }));
      await d.run(() => game.desk.close());
      await divided('at once', await d.run(ids => game.world.fields[ids[0]].of, shown.fields));
      await d.shot('build-9-divided');
      await d.run(o => game.cam.fly(o), was);
      await calm();
      p = await at(spot);
      await press('[data-open=build]');
      await press('[data-tab=streets]');
    }
    // Months go by over an open proposal
    await d.click(...p);
    await planned();
    const m0 = await d.run(() => [game.world.t, game.desk.plans.plan.x.drawing]);
    await months(2);
    await planned();
    await calm();
    ok('months later it is still the same plan', m0[1] === (await d.run(() => game.desk.plans.plan.x.drawing)));
    ok('and can still be paid for', /£\d/.test(await button()));
    await press('[data-press=no]');
    // A building
    await d.key('Escape');
    const w1 = await world();
    await press('[data-open=build]');
    await press('[data-tab=homes]');
    await press('[data-kit=cottage]');
    await d.until(() => game.desk.plots(game.place).length && !game.desk.plans.asking.size);
    const pick = await d.run(() => {
      const L = game.desk.plots('marrable').map(id => {
          const p = game.world.plots[id];
          return [id, p.poly.reduce((a, q) => [a[0] + q[0] / p.poly.length, a[1] + q[1] / p.poly.length], [0, 0])];
        }),
        near = L.map(([id, m]) => [id, m, L.filter(q => Math.hypot(q[1][0] - m[0], q[1][1] - m[1]) < 90).length]).sort(
          (a, b) => b[2] - a[2],
        )[0];
      return near;
    });
    await d.run(([, [x, y]]) => game.cam.fly({ x, y, ppm: 4.5 }), pick);
    await calm();
    await d.shot('build-2-plots');
    p = await at(pick[1]);
    await d.move(p[0], p[1]);
    await d.until(id => [...game.desk.plans.ghosts.keys()].some(k => k.startsWith(id + '{')), 8000, pick[0]);
    await calm();
    console.log('beside the pointer:', await d.run(() => document.querySelector('#tip').textContent));
    ok('looking at plots changes nothing', w1 === (await world()));
    await d.run(([, [x, y]]) => game.cam.fly({ x, y, ppm: 11 }), pick);
    await calm();
    p = await at(pick[1]);
    await d.click(p[0], p[1]);
    await calm();
    await d.shot('build-3-ghost');
    console.log(await text());
    ok('the sum stands on the button', /^Build for £\d/.test(await button()), await button());
    ok('still nothing paid', w1 === (await world()));
    const ghost = await d.run(id => {
      const [k, g] = [...game.desk.plans.ghosts].filter(([k]) => k.startsWith(id + '{')).at(-1);
      return { n: g.n, corners: g.corners, height: g.height, b: JSON.parse(k.slice(id.length)) };
    }, pick[0]);
    await press('[data-press=yes]');
    await calm();
    await d.key('Escape');
    for (let i = 0; i < 24 && !(await d.run(id => game.world.plots[id].building, pick[0])); i++) await months(1);
    const real = await d.run(async id => {
        const { raise } = await import('/experiments/prototype/raise.mjs'),
          w = game.world,
          b = w.buildings[w.plots[id].building],
          r = raise({ ...w }, b.id),
          at = w.places[b.place].at;
        return {
          n: r.s.n,
          corners: r.Q.map(q => [q[0] + at[0], q[1] + at[1]]),
          height: r.height,
          b: { kit: b.kit, seed: b.seed, homes: b.homes, use: b.use },
          look: b.made.whole.look,
        };
      }, pick[0]),
      same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const { state, style, ...asShown } = ghost.b;
    ok(
      'the house that was built is the one that was shown',
      same(asShown, real.b) && (style ?? real.look) === real.look,
      JSON.stringify([real.b, real.look]),
    );
    ok(
      'on the same ground, at the same height',
      same(ghost.corners, real.corners) && ghost.height === real.height,
      `${real.height.toFixed(2)} m`,
    );
    console.log('triangles', ghost.n, real.n);
    // An inn on farmland: a plot beside the street, and just that
    {
      await d.run(() => game.desk.close());
      const w3 = await world(),
        at0 = await d.run(async () => {
          const { extend } = await import('../world/extend.mjs'),
            w = game.world,
            inn = (P, [x, y]) => {
              let c = false;
              for (let i = 0, j = P.length - 1; i < P.length; j = i++)
                if (
                  P[i][1] > y !== P[j][1] > y &&
                  x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]
                )
                  c = !c;
              return c;
            };
          for (const s of Object.values(w.streets).filter(
            s => s.place === 'marrable' && !s.far && s.cls !== 'steps' && s.cls !== 'path' && !s.bridge,
          ))
            for (let i = 2; i < s.pts.length - 1; i++)
              for (const sd of [1, -1]) {
                const a = s.pts[i - 1],
                  b = s.pts[i],
                  l = Math.hypot(b[0] - a[0], b[1] - a[1]),
                  n = [(-(b[1] - a[1]) / l) * sd, ((b[0] - a[0]) / l) * sd],
                  p = k => [b[0] + n[0] * k, b[1] + n[1] * k],
                  f = Object.values(w.fields).find(f => f.gone == null && f.ha > 3 && inn(f.poly, p(18)));
                if (!f) continue;
                const x = extend(structuredClone(w), { place: 'marrable', kit: 'inn', near: p(18) });
                if (!x.ok || !x.fields.length) continue;
                const deep = [80, 95, 110]
                  .map(p)
                  .find(
                    q =>
                      inn(f.poly, q) &&
                      /No street/.test(extend(structuredClone(w), { place: 'marrable', kit: 'inn', near: q }).why),
                  );
                if (deep) return { near: p(18), deep };
              }
          return null;
        });
      if (!at0) throw Error('no field beside a street');
      await d.run(
        ([x, y]) => game.cam.fly({ x, y, ppm: 4.2 }),
        at0.near.map((v, i) => (v + at0.deep[i]) / 2),
      );
      await calm();
      await press('[data-open=build]');
      await press('[data-tab=homes]');
      await press('[data-kit=inn]');
      await d.until(() => !game.desk.plans.asking.size);
      const hand = async q => {
          const p = await at(q);
          await d.move(p[0] - 40, p[1]);
          await nap(140); // the page looks under the hand eleven times a second
          await d.move(...p);
          await d.until(() => game.desk.plans.right(), 20000);
          await calm();
          return p;
        },
        slip = () =>
          d.run(() => {
            const s = document.querySelector('#planned');
            return s.hidden ? '' : s.textContent;
          });
      await hand(at0.deep);
      ok('no street beside it: it says so', /No street runs beside it/.test(await slip()), await slip());
      const s = await hand(at0.near);
      await calm();
      ok(
        'a plot for an inn lies under the hand',
        await d.run(() => game.desk.plans.plan.x.ok && game.desk.plans.plan.x.plots.length === 1 && !game.desk.q),
        await slip(),
      );
      await d.click(...s);
      await planned();
      await d.move(20, 300);
      await calm();
      await d.shot('build-5-inn');
      console.log(await text());
      ok('the sum stands on the button', /^Buy for £\d/.test(await button()), await button());
      ok('still nothing taken or paid', w3 === (await world()));
      const p = await d.run(() => {
        const q = game.desk.plans.plan;
        return {
          id: q.x.plots[0],
          poly: q.plots[q.x.plots[0]].poly,
          left: q.x.left.map(id => q.fields[id]),
          ghost: [...game.desk.plans.ghosts].filter(([k, g]) => g.img && k.startsWith(q.x.plots[0])).at(-1)?.[1]
            .corners,
          sum: game.desk.q.sum,
          cash: game.world.parties.administration.cash,
        };
      });
      await press('[data-press=yes]');
      await calm();
      const r = await d.run(
        id => ({
          poly: game.world.plots[id]?.poly,
          owner: game.world.plots[id]?.owner,
          cash: game.world.parties.administration.cash,
          fields: game.world.fields,
          q: game.desk.q?.args,
          ghost: [...game.desk.plans.ghosts].filter(([k, g]) => g.img && k.startsWith(id)).at(-1)?.[1].corners,
        }),
        p.id,
      );
      ok(
        'the plot bought is the one that was shown, for the sum on the button',
        JSON.stringify(r.poly) === JSON.stringify(p.poly) &&
          r.owner === 'administration' &&
          Math.abs(p.cash - r.cash - p.sum) < 0.02,
        `£${(p.cash - r.cash).toFixed(2)}`,
      );
      ok(
        'the rest is still a field',
        p.left.length > 0 && p.left.every(f => JSON.stringify(r.fields[f.id]) === JSON.stringify(f)),
        p.left.map(f => `${f.id} ${f.ha} ha`).join(),
      );
      ok(
        'and the inn is asked for on it, the same inn',
        r.q?.act !== 'layOut' &&
          r.q?.plot === p.id &&
          r.q.kit === 'inn' &&
          /^Build for £\d/.test(await button()) &&
          JSON.stringify(r.ghost) === JSON.stringify(p.ghost),
        await button(),
      );
      await press('[data-press=no]');
      await d.key('Escape');
    }
    // A works, looked at only
    const w2 = await world();
    await press('[data-open=build]');
    await press('[data-tab=works]');
    await press('[data-way=bakery]');
    await d.until(() => !game.desk.plans.asking.size);
    const shop = await d.run(() => game.desk.plots('marrable')[0]);
    console.log('plots for a bakery', await d.run(() => game.desk.plots('marrable').length));
    if (shop) {
      await d.run(id => {
        const p = game.world.plots[id].poly[0];
        game.cam.fly({ x: p[0], y: p[1], ppm: 7 });
        game.desk.choose(id);
      }, shop);
      await calm();
      console.log(await text());
      ok(
        'a works has its ghost and its price',
        (await d.run(id => [...game.desk.plans.ghosts].some(([k, g]) => k.startsWith(id + '{') && g.img), shop)) &&
          /£\d/.test(await button()),
        await button(),
      );
      await press('[data-press=no]');
    }
    ok('and nothing has changed', w2 === (await world()));
    await d.key('Escape');
    await t.replays(); // what the draughtsman drew is what the rules draw by themselves
    // Work in hand: the list says what the record says, a job can be stopped, taken up again and put before another,
    // and pressing one goes there. The same jobs in the layer and under the pointer
    {
      await d.run(async () => {
        const A = await import('/experiments/prototype/sim/acts.mjs'),
          w = game.world,
          P = Object.values(w.plots).filter(p => p.gone == null && !p.building && p.owner === 'administration'),
          n = () => w.econ.sites.filter(s => s.payer === 'administration').length,
          to = n() + 3;
        w.parties.administration.cash += 9000;
        w.parties.outside.cash -= 9000;
        for (const q of ['marrable', 'holm'])
          for (const p of P.filter(p => p.place === q))
            if (n() < to - (q === 'marrable' ? 1 : 0)) A.build(w, { plot: p.id, kit: 'cottage' });
        A.road(w, { road: 'lowmere-gant', mode: 'road' });
        game.desk.changed(true);
      });
      const read = () =>
        d.run(async () => {
          const B = await import('/experiments/prototype/sim/builders.mjs'),
            w = game.world,
            L = w.econ.sites.filter(s => s.payer === 'administration'),
            T = B.tally(w);
          return {
            ids: L.map(s => s.id),
            held: L.filter(s => s.held).map(s => s.id),
            rows: [...document.querySelectorAll('#side [data-job]')].map(b => b.dataset.job),
            line: document.querySelector('#side .card p:not(.form)')?.textContent,
            T,
            cash: w.parties.administration.cash,
          };
        });
      await press('[data-open=build]');
      await press('[data-tab=hand]');
      await calm();
      let r = await read();
      ok(
        'every job of ours is in the list, in its turn',
        r.rows.length >= 4 && r.rows.join() === r.ids.join(),
        `${r.rows.length} jobs`,
      );
      ok(
        'the line above it adds up',
        r.T.ours + r.T.others + r.T.free === r.T.all && r.line.startsWith(`${r.T.all} builders`),
        r.line,
      );
      {
        const size = (width, height, deviceScaleFactor) =>
          d.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
        await size(1280, 631, 1.5);
        await calm();
        await d.shot('build-6-hand');
        await size(1280, 720, 1);
        await calm();
      }
      /* the user's window */ console.log(await text());
      const last = r.ids.at(-1),
        before = r.cash;
      await press(`[data-first=${last}]`);
      r = await read();
      ok('Sooner puts a job one place up', r.ids.indexOf(last) === r.ids.length - 2 && r.rows.join() === r.ids.join());
      await press(`[data-stop=${last}]`);
      ok('stopping is asked first', (await read()).held.length === 0, await button());
      await press('[data-press=yes]');
      await calm();
      r = await read();
      ok(
        'then it stands still',
        r.held.join() === last && r.rows.length === r.ids.length,
        await d.run(id => document.querySelector(`[data-job=${id}] .bad`)?.textContent, last),
      );
      await press(`[data-on=${last}]`);
      r = await read();
      ok('and goes on, at the end of the queue', !r.held.length && r.ids.at(-1) === last && r.cash === before);
      await press('[data-press=sites]');
      await calm();
      const lay = await d.run(() => ({
        on: game.layers.on,
        jobs: new Set(game.layers.now.items.filter(a => a.job).map(a => a.job)).size,
        sites: game.world.econ.sites.length,
        n: Object.values(game.layers.counts).reduce((a, b) => a + b, 0),
      }));
      ok(
        'the layer marks every job in the region',
        lay.on === 'building' && lay.jobs === lay.sites,
        JSON.stringify(lay),
      );
      const house = await d.run(() => {
        const s = game.world.econ.sites.find(s => s.payer === 'administration' && s.kind === 'building');
        return {
          id: s.id,
          plot: s.plot,
          mid: game.world.plots[s.plot].poly.reduce(
            (a, q, i, P) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length],
            [0, 0],
          ),
        };
      });
      await press(`[data-job=${house.id}]`);
      await d.until(p => game.sel?.plot === p && game.cam.mode === '3d', 60000, house.plot);
      await calm();
      p = await at(house.mid);
      ok('pressing a job goes to it', p[0] > 0 && p[0] < 1280 && p[1] > 0 && p[1] < 700, p.map(Math.round).join());
      await d.move(p[0] - 5, p[1]);
      await d.move(...p);
      await calm();
      const said = await d.run(() =>
        document.querySelector('#tip').hidden ? '' : document.querySelector('#tip').textContent,
      );
      ok('the pointer says whose it is and when it is done', /ours\. .*(Done \w+ 19|No b)/.test(said), said);
      await d.shot('build-7-layer');
      await d.key('Escape');
      await press('[data-open=build]');
      await press('[data-tab=hand]');
      await press(`[data-job=${last}]`);
      await calm();
      ok('a road is shown on the map', await d.run(() => game.cam.mode === 'map' && !!game.sel?.road));
      await d.shot('build-8-road');
      await d.run(() => game.layers.set(null));
      await d.key('Escape');
    }
    // The map
    await d.run(
      ([x, y]) => {
        game.cam.toMap(x, y, 1.1);
        document.body.classList.remove('three');
        game.cam.dirty = true;
      },
      [C[0] - 250, C[1] + 40],
    );
    await press('[data-open=build]');
    await press('[data-tab=streets]');
    p = await at([C[0] - 250, C[1] + 40]);
    await d.move(p[0] - 9, p[1]);
    await d.move(...p);
    await d.click(...p);
    await planned();
    await calm();
    await d.shot('build-4-map');
    ok('the map shows a plan too', await d.run(() => game.cam.mode === 'map' && game.desk.plans.plan.x.ok));
    // Saved, another game opened, and this one again: first with the town on show, then with its drawing fetched afresh
    {
      await d.key('Escape');
      const roots = await d.run(() => [
          ...new Set(
            Object.values(game.world.fields)
              .filter(f => f.of && f.place === 'marrable')
              .map(f => f.of),
          ),
        ]),
        name = 'Divided fields';
      await d.run(async n => {
        await game.desk.save(n);
        game.desk.adopt(game.fresh());
      }, name);
      const go = () =>
        d.run(async () => {
          const [x, y] = game.world.places.marrable.centre;
          await game.view.show('marrable', { x: x - 250, y: y + 40, ppm: 3 });
        });
      await d.run(() => game.desk.jump?.({ place: 'marrable' }));
      await d.until(() => game.cam.mode === '3d' && game.place === 'marrable', 60000);
      await calm();
      await still();
      ok(
        'another game has its fields whole',
        await d.run(() => {
          const T = game.view.sites.get('marrable').town;
          return T.cut.state.size === 0 && T.cut.groups.length === 0;
        }),
      );
      await d.run(async n => {
        game.desk.sure = n;
        await game.desk.load(n);
      }, name);
      ok('the saved game is back', await d.run(n => Object.values(game.world.fields).some(f => f.of === n), roots[0]));
      await d.run(() => game.desk.jump?.({ place: 'marrable' }));
      await d.until(() => game.cam.mode === '3d', 60000);
      await calm();
      for (const r of roots) await divided('opened again', r);
      await d.run(async () => {
        await game.view.show('holm');
      });
      await go();
      for (const r of roots) await divided('drawn afresh', r);
      await d.shot('build-10-again');
      await d.run(
        n => fetch('/saves/' + encodeURIComponent(n), { method: 'DELETE', headers: { 'x-anothersim': '1' } }),
        name,
      );
    }
    await t.noProblems();
  },
};
await alone(import.meta, test);
