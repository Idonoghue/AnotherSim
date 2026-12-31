// A town's sheet: every tab in two towns, each figure against the record, and each figure that leads to the ground
// against what lights up there.
//   node ../gpu.mjs node test-figures.mjs [look <tab> | laptop <tab>]     look: one picture and nothing else; laptop:
//   the same at 1280 x 631 with 1.5 dots to a pixel
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const [mode, only = 'work'] = process.argv.slice(2),
  small = mode === 'laptop',
  PORT = 1921,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--port', String(PORT), '--keep'],
    { stdio: 'ignore' },
  );
process.on('exit', () => srv.kill());
await nap(900);
const d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?go=marrable`, {
  limit: 200,
  quiet: true,
  w: 1280,
  h: small ? 631 : 720,
  dpr: small ? 1.5 : 1,
});
let bad = 0;
const ok = (what, yes, more = '') => {
  if (!yes) bad++;
  if (!yes || !mode) console.log(yes ? 'ok  ' : 'BAD ', what, more);
};
const open = async (place, tab) => {
  await d.run(
    (place, tab) => {
      game.desk.select({ place });
      document.querySelector(`#side [data-figtab=${tab}]`).click();
    },
    place,
    tab,
  );
  await nap(900);
};

// The same figures, counted here from the record in another way
const TRUTH = place => {
  const w = game.world,
    E = w.econ,
    a = E.at[place],
    B = Object.values(w.buildings).filter(b => b.gone == null && b.place === place),
    H = B.filter(b => b.homes),
    n = L => L.reduce((s, b) => s + b.homes, 0),
    num = x => Math.round(x).toLocaleString('en-GB'),
    F = B.filter(b => b.use === 'shop' || b.use === 'inn'),
    shut = F.filter(b => b.state.shut || b.state.empty > 0 || (b.homes && !b.people)).length,
    M = E.market?.at?.[place],
    pct = x => (x > 0 && x < 0.005 ? 'under 1%' : Math.round(x * 100) + '%'),
    S = B.filter(b => b.kit === 'school');
  const lived = H.reduce((s, b) => s + (b.people ? Math.min(b.homes, Math.ceil(b.people / 4.5)) : 0), 0),
    roads = Object.values(w.roads).filter(r => r.mode !== 'rail' && [r.a, r.b].includes(place)),
    word = x => ['Good', 'Fair', 'Rutted', 'Very bad'][[0.2, 0.5, 0.75].filter(k => x >= k).length],
    sent = Object.entries(E.moved)
      .filter(([k]) => k.startsWith(place + '>'))
      .reduce((s, [k, q]) => s + q * E.prices[place][k.split('>')[2]], 0),
    wage = Math.round(E.wage * 240),
    money = d =>
      [
        d >= 240 ? '£' + Math.floor(d / 240) : '',
        d % 240 >= 12 || (d >= 240 && d % 12) ? Math.floor((d % 240) / 12) + 's' : '',
        d % 12 ? (d % 12) + 'd' : '',
      ]
        .filter(Boolean)
        .join(' ');
  return {
    work: {
      idle: pct(a.idle / a.want),
      'idle small': `${num(a.idle)} ${Math.round(a.idle) === 1 ? 'person' : 'people'}`,
      open: num(a.open),
      wage: money(wage),
    },
    homes: {
      empty: num(n(H.filter(b => !b.people))),
      crowded: num(n(H.filter(b => b.people / b.homes > 6))),
      worn: num(n(H.filter(b => b.state.ruin >= 1))),
      rent: pct((E.rent[place] * (1 + E.rates) * lived) / a.inc),
      plots: num(
        Object.values(w.plots).filter(
          p => p.gone == null && p.place === place && !p.building && p.owner === 'administration',
        ).length,
      ),
    },
    trade: {
      took: '£' + num(E.history.at(-1).places[place].takings),
      open: num(F.length - shut),
      shut: num(shut),
      ...(M ? { stalls: num(M.taken) } : {}),
      sent: '£' + num(sent),
    },
    services: {
      roads: word(roads.reduce((s, r) => s + r.wear * r.km, 0) / roads.reduce((s, r) => s + r.km, 0)),
      schools: num(S.filter(b => !b.state.shut).length),
      teachers: pct(E.crew.schools),
      water: pct(E.crew.water),
      menders: pct(E.crew.roads),
    },
    jobs: Math.round(a.jobs),
    firms: Object.fromEntries(
      Object.values(w.firms)
        .filter(f => f.place === place)
        .map(f => [f.id, f.open ? num(f.books.at(-1).hands) : f.building ? 'Shut' : 'Building']),
    ),
  };
};
const SAID = () => {
  const o = {};
  for (const e of document.querySelectorAll('#side .fg')) {
    o[e.dataset.says] = e.querySelector('b').textContent;
    const s = e.querySelector('small');
    if (s) o[e.dataset.says + ' small'] = s.textContent;
  }
  return o;
};

try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 90000);
  await d.run(async () => {
    const sim = await import('../sim/index.mjs');
    for (let i = 0; i < 64; i++) sim.month(game.world);
    game.desk.changed(true);
  });
  await nap(2500);
  if (mode) {
    await open('marrable', only);
    if (only === 'homes') await d.run(() => document.querySelector('#side [data-fig]').click());
    await nap(1800);
    console.log(await d.shot(`figures-${only}${small ? '-laptop' : ''}`));
    console.log(
      JSON.stringify(
        await d.run(() => {
          const s = document.querySelector('#side');
          return { sheet: s.scrollHeight, room: s.clientHeight, problems: game.problems };
        }),
      ),
    );
  } else
    for (const place of ['marrable', 'stennet']) {
      const T = await d.run(TRUTH, place);
      for (const tab of ['work', 'homes', 'trade', 'services']) {
        await open(place, tab);
        const S = await d.run(SAID),
          name = `${place}, ${tab}`,
          wrong = Object.entries(T[tab]).filter(([k, v]) => S[k] !== v);
        ok(
          `${name}: ${Object.keys(T[tab]).length} figures are the record's`,
          !wrong.length,
          wrong.map(([k, v]) => `${k}: ${S[k]}, record ${v}`).join('; '),
        );
        const at = await d.run(() => ({
          figures: document.querySelectorAll('#side .fg:not(.hands)').length,
          chart: document.querySelector('#side .years canvas')?.width || 0,
          on: game.layers.on,
          foot: document.querySelector('#side .sub').textContent,
        }));
        ok(
          `${name}: at most five figures, a chart, and its layer on`,
          at.figures <= 5 && at.chart > 300 && at.on === (tab === 'services' ? 'roads' : tab),
          JSON.stringify(at),
        );
        if (tab === 'work') {
          const firms = Object.entries(T.firms).filter(([k, v]) => S[k] !== v),
            all = await d.run(() =>
              [...document.querySelectorAll('#side .hands b')].reduce(
                (s, b) => s + (+b.textContent.replace(/,/g, '') || 0),
                0,
              ),
            );
          ok(
            `${name}: hands at each works, and all of them together`,
            !firms.length && Math.abs(all - T.jobs) <= 1,
            `${all}, record ${T.jobs}`,
          );
        }
        // Pointed at with the mouse, one after another
        for (const id of await d.run(() =>
          [...document.querySelectorAll('#side [data-fig]')].map(e => e.dataset.fig),
        )) {
          const [x, y] = await d.run(id => {
            const e = document.querySelector(`#side [data-fig="${id}"]`);
            e.scrollIntoView({ block: 'center' });
            const b = e.getBoundingClientRect();
            return [b.x + 40, b.y + b.height / 2];
          }, id);
          await d.move(x, y);
          await nap(120);
          const r = await d.run(
            (id, place) => {
              const e = document.querySelector(`#side [data-fig="${id}"]`),
                L = game.layers,
                I = L.now?.items || [],
                row = e.matches('.hands'),
                says = row
                  ? +(e.querySelector('span').textContent.match(/^\d+/)?.[0] || 1)
                  : +e.querySelector('b').textContent.replace(/,/g, '');
              return {
                lit: !!L.lit,
                says,
                n: row && L.now?.q.id !== 'trade' ? I.filter(a => a.n > 0).length : I.reduce((s, a) => s + a.n, 0),
                here: I.every(a => a.place === place || a.ends?.includes(place)),
              };
            },
            id,
            place,
          );
          ok(`${name}: ${id} lights ${r.says}`, r.lit && r.n === r.says && r.here, JSON.stringify(r));
        }
        await d.move(500, 300);
        await nap(150);
        ok(`${name}: and goes out again`, await d.run(() => !game.layers.lit));
      }
    }
  if (!mode) {
    await open('marrable', 'homes');
    await d.run(() => document.querySelector('#side [data-fig=plots]').click());
    ok(
      'pressed, it stays lit',
      await d.run(
        () =>
          !!game.layers.lit && document.querySelector('#side [data-fig=plots]').getAttribute('aria-pressed') === 'true',
      ),
    );
    await d.run(async () => {
      (await import('../sim/index.mjs')).month(game.world);
      game.desk.changed();
    });
    await nap(300);
    ok(
      'and through the turn of the month, with the new number',
      await d.run(
        () =>
          !!game.layers.lit &&
          game.layers.now.items.reduce((s, a) => s + a.n, 0) ===
            +document.querySelector('#side [data-fig=plots] b').textContent,
      ),
    );
    // Nothing is paid, and nothing begun, by a first press
    for (const [tab, does] of [
      ['work', 'relief'],
      ['work', 'works'],
      ['homes', 'homes'],
      ['trade', 'offer'],
      ['trade', 'dues'],
      ['services', 'roads'],
    ]) {
      await open('marrable', tab);
      const r = await d.run(async does => {
        const w = game.world,
          was = JSON.stringify([
            w.parties.administration.cash,
            w.econ.relief,
            w.econ.sites.length,
            w.econ.budget,
            w.econ.market.due,
            w.next,
          ]);
        const b = document.querySelector(`#side [data-does=${does}]`);
        if (!b) return { missing: does };
        b.click();
        await new Promise(r => setTimeout(r, 500));
        const asks =
            !!document.querySelector('#side [data-ask] [data-press=yes]') ||
            game.desk.what === 'build' ||
            !document.querySelector('#offers').hidden,
          same =
            was ===
            JSON.stringify([
              w.parties.administration.cash,
              w.econ.relief,
              w.econ.sites.length,
              w.econ.budget,
              w.econ.market.due,
              w.next,
            ]);
        game.desk.close();
        return { asks, same };
      }, does);
      ok(`${does}: asks first, and pays nothing`, r.asks && r.same, JSON.stringify(r));
    }
    await open('marrable', 'homes');
    await d.key('Escape');
    await nap(200);
    if (await d.run(() => !document.querySelector('#side').hidden)) await d.key('Escape');
    await nap(200);
    ok(
      'put away, its layer goes with it',
      await d.run(() => document.querySelector('#side').hidden && !game.layers.on && !game.layers.lit),
    );
    const P = await d.run(() => game.problems);
    ok('no problems on the page', !P.length, JSON.stringify(P).slice(0, 600));
    console.log(bad ? `${bad} BAD` : 'all well');
  }
} catch (e) {
  bad++;
  console.error(e.message);
  console.log(d.log.slice(-6).join('\n').slice(0, 2000));
  await d.shot('figures-error').catch(() => {});
}
await d.close();
srv.kill();
process.exit(bad ? 1 : 0);
