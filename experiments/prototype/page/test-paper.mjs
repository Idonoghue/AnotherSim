// The desk's papers in the running game: letters and our answers to them, contracts, the goods, the map, the notices,
// the
// cards and the cash book.
//   node tools/test.mjs paper          all parts, side by side
//   PICTURES=1 node page/test-paper.mjs [w h dpr] [only=letter,farm,money,check ...] [crop]     by hand
import fs from 'node:fs';
import path from 'node:path';
import { alone } from '../tools/test/kit.mjs';
import { OUT } from './drive.mjs';
const mine = process.argv[1] === import.meta.filename ? process.argv.slice(2) : [],
  [w = 1280, h = 720, dpr = 1] = mine.filter(a => /^\d/.test(a)).map(Number),
  crop = mine.includes('crop'),
  tag = `${w}${dpr > 1 ? '@' + dpr : ''}`;

// only: the parts to play. at: the month to play them in, for the old single run came to each after years of play
const part = (only, { at = 6, busy = false, ...rest } = {}) => ({
  page: 'at=holm' + (mine.includes('page') ? '&paper=page' : ''),
  flat: true,
  w,
  h,
  dpr,
  ...rest,
  run: t => play(t, only, at, busy),
});
export const tests = {
  'paper-letters': part('letter,farm,check,all,cup,rates,long'),
  'paper-terms': part('others,earlier', { at: 34 }),
  'paper-contract': part('contract', { at: 60 }), // a month in which Pallister can be agreed with
  'paper-sweep': part('sweep'),
  'paper-goods': part('goods,map,games,news', { at: 60 }),
  'paper-cards': part('desk,cards,look,money,book', { at: 24 }),
  // What needs the town behind it
  'paper-town': part('ahead,outline,pace,leaf,glide', { flat: false, timed: true }),
};
async function play(t, only, at, busy) {
  const { d, ok, calm, nap } = t,
    want = k => only.split(',').includes(k);
  const cut = async (name, sel, zoom = 2) => {
    if (!process.env.PICTURES) return; // nobody compares them
    const b = await d.run(s => {
        const b = document.querySelector(s).getBoundingClientRect();
        return {
          x: Math.max(0, b.x - 20),
          y: Math.max(0, b.y - 20),
          width: b.width + 40,
          height: Math.min(innerHeight - Math.max(0, b.y - 20), b.height + 40),
        };
      }, sel),
      { data } = await d.ask('Page.captureScreenshot', { format: 'png', clip: { ...b, scale: zoom / dpr } });
    fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(data, 'base64'));
  };
  // Months go by as they do in the game, with an Administration that does things
  const months = (n, busy) =>
    d.run(
      async (n, busy) => {
        const sim = await import('../sim/index.mjs'),
          A = await import('../sim/acts.mjs'),
          g = window.game,
          w = g.world;
        for (let i = 0; i < n; i++) {
          if (busy) {
            const t = w.t;
            if (t === 8) A.borrow(w, { amount: 6000, from: 'outside', months: 240 });
            if (t === 9) A.spend(w, { roads: 210 });
            if (t === 13) A.borrow(w, { amount: 4000, from: 'pool', months: 180 });
            if (t === 14) A.relief(w, { place: 'holm', hands: 14, months: 9 });
            if (t === 19) A.rates(w, { rate: 0.5 });
            if (t === 24) A.spend(w, { roads: 120 });
            if (t === 27) A.rates(w, { rate: 0.56 });
            if (t === 12 || t === 20 || t === 23) {
              const p = Object.values(w.plots).find(
                p =>
                  p.owner === 'administration' &&
                  !p.building &&
                  !p.rough &&
                  !p.held &&
                  p.gone == null &&
                  A.quote(w, 'build', { plot: p.id, kit: 'cottage' }).ok,
              );
              if (p) A.build(w, { plot: p.id, kit: 'cottage' });
            }
          }
          sim.month(w, {
            due: w => {
              const L = g.due?.(w) || [];
              for (const e of L)
                w.econ.news.push({
                  t: e.t,
                  text: e.text,
                  ...(e.letter ? { letter: e.letter } : {}),
                  ...(e.bargain ? { bargain: e.bargain } : {}),
                });
              return L;
            },
          });
        }
        g.part = 0.4;
        g.desk.changed(true);
        return [w.t, w.econ.history.map(h => h.got + '/' + h.gave).join(' ')];
      },
      n,
      busy,
    );
  console.log('once at the start, ms:', await d.run(async () => (await import('./paper/index.mjs')).stats.tiles));
  let again = false;
  const open = async (what, f, ...a) => {
    const t = await d.run(
      async (src, a) => {
        const s = performance.now();
        eval('(' + src + ')')(...a);
        const sync = performance.now() - s,
          all = () =>
            [...document.querySelectorAll('.lying:not(.ahead):not([hidden]) [data-paper]')].every(e => e.dataset.laid);
        let first = 0;
        for (;;) {
          await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
          first ||= performance.now() - s;
          if (all() || performance.now() - s > 3000) break;
        }
        return [Math.round(sync), Math.round(first), Math.round(performance.now() - s)];
      },
      String(f),
      a,
    );
    console.log(what, 'opened in', t[0], 'ms, words on the screen after', t[1], 'and every sheet after', t[2]);
    if (again) return;
    await calm();
  };
  const fresh = to =>
    d.run(to => {
      const T = game.world.trade,
        l = structuredClone(T.letters.find(l => l.to === to));
      l.id = 'x' + T.next++;
      l.offer.from = l.id;
      l.state = 'open';
      l.until = game.world.t + 3;
      delete l.desk;
      delete l.bargain;
      T.letters.push(l);
      delete T.talks[Object.keys(T.talks)[0]];
      for (const b of T.bargains)
        if (b.to === to && b.state === 'running') {
          b.state = 'kept';
          b.ended = game.world.t;
        }
      return l.id;
    }, to);
  const by = async to => (await open1(to)) ?? (await fresh(to)),
    open1 = to => d.run(to => game.world.trade.letters.filter(l => l.to === to && l.state === 'open').at(-1)?.id, to);
  await open('nothing, to compare,', () => 0);
  await months(6);
  if (at > 6) await months(at - 6, busy);
  await calm();
  if (want('letter') || want('farm') || want('check')) {
    if (want('letter') || want('check')) {
      await open('letter', id => game.desk.open('offers', id), await by('pallister'));
      await d.shot('paper-letter-' + tag);
      await d.run(() => game.desk.close());
      await calm();
      again = true;
      await open('the same letter again', id => game.desk.open('offers', id), await by('pallister'));
      again = false;
      await calm();
      if (crop) {
        await cut('paper-letter-crop', '.epistle');
        await cut('paper-stamps-crop', '#rail');
        await cut('paper-slip-crop', '.working');
      }
    }
    if (want('check')) {
      await d.run(() => game.desk.close());
      await calm();
      await d.run(() => game.desk.open('offers'));
      await calm();
      await d.shot('desk-post-' + tag);
      {
        const b = await d.run(() => {
          const b = [...document.querySelectorAll('#offers .envelope')]
            .find(e => /Pallister/.test(e.innerText))
            .getBoundingClientRect();
          return [b.x + b.width * 0.8, b.y + 60];
        });
        await d.click(...b);
      }
      await calm();
      ok(
        'pressing an envelope opens its letter',
        await d.run(
          () =>
            !document.querySelector('#offers').hidden &&
            document.querySelector('#offers .epistle')?.getAttribute('aria-label') === 'Letter from Pallister',
        ),
      );
      await d.key('Escape');
      await calm();
      const desk = () =>
          d.run(() => {
            const l = game.world.trade.letters.find(l => l.to === 'pallister');
            return {
              state: l.state,
              marks: (l.desk?.marks || []).map(m => m.word).join(),
              garside: !!l.desk?.garside,
              open: !document.querySelector('#offers').hidden,
              held: !!document.querySelector('.held'),
            };
          }),
        mid = q =>
          d.run(q => {
            const b = (document.querySelector('#offers ' + q) || document.querySelector(q)).getBoundingClientRect();
            return [b.x + b.width / 2, b.y + b.height / 2];
          }, q),
        can = () =>
          d.run(() =>
            [...document.querySelectorAll('#rack .block')]
              .map(b => b.dataset.act + ':' + (b.getAttribute('aria-disabled') !== 'true'))
              .join(' '),
          );
      await open('letter', id => game.desk.open('offers', id), await by('pallister'));
      ok(
        'says who it is from',
        (await d.run(() => document.querySelector('.epistle').getAttribute('aria-label'))) === 'Letter from Pallister',
      );
      ok('untouched, we can agree or decline', (await can()) === 'agree:true terms:false decline:true', await can());
      await d.click(...(await mid('#garside')));
      await calm();
      await d.shot('desk-garside-' + tag);
      ok(
        'Garside answers on the letter',
        (await desk()).garside && (await d.run(() => !!document.querySelector('.minute .his'))),
      );
      const wide = await d.run(() =>
        [
          ...document.querySelectorAll(
            '.lying:not(.ahead) :is(p:not(.sign), h2, h3, table, td, th, select, label, .row)',
          ),
        ]
          .filter(e => {
            const p = e.closest('[data-paper]')?.getBoundingClientRect(),
              b = e.getBoundingClientRect();
            return (
              p &&
              b.width &&
              (b.right > p.right - 6 ||
                b.left < p.left + 6 ||
                (e.scrollWidth > e.clientWidth + 3 && getComputedStyle(e).display !== 'inline'))
            );
          })
          .map(e => e.className + ' ' + e.innerText.slice(0, 40)),
      );
      ok('sheets hold their words', !wide.length, wide.join(' | '));
      const L = await mid('.epistle');
      await d.click(...(await mid('#rack [data-act=agree]')));
      await calm();
      await d.move(L[0], L[1] - 60);
      await calm();
      await d.shot('desk-over-' + tag);
      ok('a stamp is lifted over the letter', (await desk()).held);
      await d.key('Escape');
      await calm();
      const x = await desk();
      ok('Escape puts it back and nothing has happened', !x.held && !x.marks && x.open, JSON.stringify(x));
      await d.click(...(await mid('#rack [data-act=decline]')));
      await calm();
      await d.move(...L);
      await calm();
      await d.move(L[0] + 420, L[1]);
      await calm();
      ok('moving off the letter puts it back', !(await desk()).held && !(await desk()).marks);
      await d.click(...(await mid('.draftpad')));
      await calm();
      ok(
        'the draft comes out beside the letter',
        await d.run(
          () =>
            document.querySelector('#offers .contract').getBoundingClientRect().right < innerWidth &&
            getComputedStyle(document.querySelector('#offers .right')).visibility === 'visible',
        ),
      );
      await d.run(() => {
        const g = document.querySelector('#offers .figure.open');
        g.dispatchEvent(
          new CustomEvent('altered', { bubbles: true, detail: { id: g.dataset.fig, v: +g.dataset.lo, done: true } }),
        );
      });
      await calm();
      ok('altered, only our terms or a refusal', (await can()) === 'agree:false terms:true decline:true', await can());
      await d.shot('desk-terms-' + tag);
      L.splice(0, 2, ...(await mid('.contract')));
      await d.click(...(await mid('#rack [data-act=terms]')));
      await calm();
      await d.move(L[0] - 20, L[1] - 40);
      await calm();
      await d.click(L[0] - 20, L[1] - 40);
      await calm();
      await d.shot('desk-refused-' + tag);
      ok(
        'our terms are stamped, and answered',
        (await desk()).marks === 'OUR TERMS' &&
          (await d.run(() => document.querySelectorAll('#offers .epistle').length)) === 2,
        JSON.stringify(await desk()),
      );
      ok(
        'his own figure stands on the sheet',
        (await d.run(() => document.querySelectorAll('#offers .contract [data-strike=them]').length)) > 0,
      );
      await d.run(() => document.querySelector('#rack [data-act=agree]').focus());
      await d.key('Enter');
      await calm();
      ok('the keyboard lifts a stamp', (await desk()).held);
      await d.key('Enter');
      await calm();
      await d.shot('desk-stamped-' + tag);
      await calm();
      const y = await desk();
      ok(
        'agreed on their terms, and put away',
        y.state === 'taken' &&
          /AGREED/.test(y.marks) &&
          !y.open &&
          (await d.run(() => game.world.trade.bargains.length)) === 1,
        JSON.stringify(y),
      );
      await d.run(() => game.desk.open('offers', game.world.trade.letters.find(l => l.to === 'pallister').id));
      await calm();
      await d.shot('desk-again-' + tag);
      ok(
        'found again, it is signed and stamped',
        await d.run(
          () =>
            document.querySelectorAll('#offers .contract .imprint').length === 2 &&
            !!document.querySelector('#offers .contract .admin'),
        ),
      );
      await d.key('Escape');
      await calm();
      {
        let id;
        const other = () =>
          d.run(() => game.world.trade.letters.findLast(l => l.state === 'open' && l.to !== 'pallister')?.id);
        for (let i = 0; i < 12 && !(id = await other()); i++) await months(1);
        await calm();
        await d.run(id => game.desk.open('offers', id), id);
        await calm();
        const q = await mid('.epistle');
        await d.click(...(await mid('#garside')));
        await calm();
        await d.click(...(await mid('#rack [data-act=agree]')));
        await calm();
        await d.move(q[0] + 40, q[1] + 70);
        await calm();
        await d.click(q[0] + 40, q[1] + 70);
        await calm();
        await d.shot('desk-agreed-' + tag);
        await calm();
        await d.shot('desk-told-' + tag);
      }
      ok('Escape puts it away', await d.run(() => document.querySelector('#offers').hidden));
    }
    if (want('farm')) {
      await open('farm letter', id => game.desk.open('offers', id), await by('lowmere-farms'));
      await d.shot('paper-farm-' + tag);
      if (crop) await cut('paper-farm-crop', '.epistle');
    }
    if (want('all')) await months(24);
    if (want('all'))
      for (const to of [
        'averill',
        'landlords',
        'broome',
        'ockenden',
        'tolley',
        'lorrimer',
        'cray-farms',
        'holm-farms',
        'marrable-farms',
        'lowmere-farms',
        'gant-farms',
        'stennet-farms',
      ]) {
        await d.run(to => {
          const l = game.world.trade.letters.filter(l => l.to === to).at(-1);
          if (l) game.desk.open('offers', l.id);
          else game.desk.close();
        }, to);
        await calm();
        if (await d.run(() => !!document.querySelector('.epistle'))) await cut('paper-from-' + to, '.epistle', 1);
      }
    await d.key('Escape');
  }
  if (want('ahead')) {
    const quiet = what =>
      d
        .run(async () => {
          const g = [];
          let l = performance.now(),
            end = l + 2500;
          while (l < end) {
            const t = await new Promise(requestAnimationFrame);
            g.push(t - l);
            l = t;
          }
          g.shift();
          g.sort((a, b) => a - b);
          return JSON.stringify({ frames: g.length, late: g.filter(x => x > 20).length, worst: +g.at(-1).toFixed(1) });
        })
        .then(r => console.log('frames in 2.5 s,', what, r));
    await quiet('nothing going on');
    for (const [k, m] of [
      ['a month without letters', 0],
      ['a month with new letters', 1],
    ]) {
      let had = !m;
      for (let i = 0; i < 12 && had !== !!m; i++) {
        const a = await d.run(() => game.world.trade.letters.length);
        await months(1);
        had = await d.run(a => game.world.trade.letters.length > a, a);
        if (had !== !!m) await calm();
      }
      await quiet('just after ' + k);
    }
  }
  if (want('late')) {
    // what the page does in the 2.5 s after a month, against the same time with nothing going on
    await d.ask('Profiler.enable');
    await d.ask('Profiler.setSamplingInterval', { interval: 500 });
    const look = async (what, f) => {
      await d.ask('Profiler.start');
      const g = await d.run(
        async f => {
          const g = [];
          let l = performance.now(),
            t0 = l;
          if (f) {
            await eval('(' + f + ')')();
          }
          l = performance.now();
          const first = l - t0,
            end = l + 2500,
            late = [];
          while (l < end) {
            const t = await new Promise(requestAnimationFrame);
            if (t - l > 20) late.push([Math.round(l - t0), Math.round(t - l)]);
            g.push(t - l);
            l = t;
          }
          return { first: Math.round(first), frames: g.length, late };
        },
        f && String(f),
      );
      const { profile: P } = await d.ask('Profiler.stop'),
        by = new Map(P.nodes.map(n => [n.id, n])),
        self = new Map(),
        par = new Map();
      for (const n of P.nodes) for (const c of n.children || []) par.set(c, n.id);
      P.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + P.timeDeltas[i] / 1000));
      const tot = new Map();
      for (const [id, ms] of self) {
        const seen = new Set();
        for (let q = id; q; q = par.get(q)) {
          const c = by.get(q).callFrame,
            k = c.functionName + ' ' + c.url.split('/').pop() + ':' + c.lineNumber;
          if (!seen.has(k)) {
            seen.add(k);
            tot.set(k, (tot.get(k) || 0) + ms);
          }
        }
      }
      console.log('LATE', what, JSON.stringify(g));
      return tot;
    };
    await nap(1500);
    const calm = await look('nothing', null);
    for (let i = 0; i < 3; i++) {
      await nap(1200);
      await d.run(async () => {
        (await import('./paper/index.mjs')).stats.scouts = [];
      });
      const m = await look('a month', async () => {
        const sim = await import('../sim/index.mjs'),
          t = performance.now();
        sim.month(game.world, { due: game.due });
        const a = performance.now();
        game.desk.changed();
        console.log('month', Math.round(a - t), 'changed', Math.round(performance.now() - a));
      });
      console.log(
        [...m]
          .map(([k, v]) => [k, Math.round(v - (calm.get(k) || 0))])
          .filter(x => x[1] > 6)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 34)
          .slice(0, 12)
          .map(x => x.join(' '))
          .join('\n'),
      );
      console.log(
        'laying out ahead, ms each',
        JSON.stringify(await d.run(async () => (await import('./paper/index.mjs')).stats.scouts)),
      );
    }
  }
  if (want('cup')) {
    await d.run(() => {
      window.shutBy = [];
      for (const [k, o] of [
        ['desk', game.desk],
        ['offers', game.offers],
      ])
        for (const f of ['open', 'close']) {
          const was = o[f].bind(o);
          o[f] = (...a) => {
            shutBy.push([`${k}.${f}`, a[0], Math.round(performance.now()), Error().stack.split('\n').slice(2, 6)]);
            return was(...a);
          };
        }
    });
    await d.run(() => document.querySelector('.lying .shut')?.click());
    for (const [m, id] of [
      [13, 'l11'],
      [20, 'l17'],
    ]) {
      const t = await d.run(() => game.world.t);
      if (m > t) await months(m - t);
      await calm();
      await open('letter with a cup mark ' + id, id => game.desk.open('offers', id), id);
      await d.shot('paper-cup-' + id + '-' + tag);
      // On 31 December 2026 it was gone again once in about fifty times, and nobody knows why: so it says who closed it
      ok(
        `the letter ${id} lies there`,
        await d.run(() => !document.querySelector('#offers').hidden && !!document.querySelector('#offers .epistle')),
        await d.run(() => (document.querySelector('#offers .epistle') ? '' : JSON.stringify(window.shutBy))),
      );
      await cut('paper-cup-' + id + '-crop', '.epistle');
      await d.key('Escape');
      await calm();
    }
  }
  if (want('outline')) {
    const dashes = () =>
      d.run(async () => {
        game.desk.close();
        game.desk.stir();
        await new Promise(r => setTimeout(r, 400));
        const c = document.querySelector('#over'),
          p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < p.length; i += 4)
          if (
            p[i + 3] > 200 &&
            Math.abs(p[i] - 243) < 12 &&
            Math.abs(p[i + 1] - 217) < 12 &&
            Math.abs(p[i + 2] - 160) < 14
          )
            n++;
        return n;
      });
    await d.run(async () => {
      const A = await import('../sim/acts.mjs'),
        w = game.world,
        p = Object.values(w.plots).find(
          p =>
            p.place === 'holm' &&
            p.owner === 'administration' &&
            !p.building &&
            !p.rough &&
            !p.held &&
            p.gone == null &&
            A.quote(w, 'build', { plot: p.id, kit: 'cottage' }).ok,
        );
      A.build(w, { plot: p.id, kit: 'cottage' });
      game.desk.changed(true);
      const m = p.poly.reduce((a, q) => [a[0] + q[0] / p.poly.length, a[1] + q[1] / p.poly.length], [0, 0]);
      game.cam.fly({ x: m[0], y: m[1], ppm: 5 });
    });
    await calm();
    const life = await d.run(() => !!game.life),
      a = await dashes();
    await d.shot('paper-outline-life');
    const b = await d
      .run(() => {
        window.kept = game.life;
        game.life = null;
      })
      .then(dashes);
    await d.run(() => {
      game.life = kept;
      document.querySelector('#tomap').click();
    });
    await calm();
    await d.run(() => {
      const s = game.world.econ.sites.find(s => s.kind === 'building' && s.place === 'holm'),
        p = game.world.plots[s.plot].poly[0];
      game.cam.toMap(p[0], p[1], 0.9);
    });
    await calm();
    const c = await dashes();
    ok('Life is running', life);
    ok('no outline round a building Life draws', a === 0, a);
    ok('an outline when Life is not there', b > 30, b);
    ok('and on the flat map', c > 10, c);
    await d.run(() => game.desk.close());
  }
  if (want('rates')) {
    await d.run(() => game.desk.open('money'));
    await d.run(() => document.querySelector('[data-press=rates]').click());
    await calm();
    const say = () => d.run(() => document.querySelector('.order').innerText.replace(/\s+/g, ' '));
    console.log(await say());
    await d.run(() => {
      const r = document.querySelector('.order input');
      r.value = 0.5625;
      r.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const t = await say();
    console.log(t);
    ok('rates are in shillings and pence', /11s 3d/.test(t) && !/\d+p\b/.test(t));
    await d.shot('paper-rates-' + tag);
    await d.run(() => document.querySelector('[data-press=yes]').click());
    await calm();
    ok('and so is the book', await d.run(() => /11s 3d/.test(document.querySelector('.book').innerText)));
    console.log(await d.run(() => document.querySelector('#notice').textContent));
    await d.key('Escape');
  }
  if (want('long')) {
    // the longest letters Words has, whole above the desk
    const T = [
      'You refused me in April 1906 and nothing has been done since. After paying £2 16s 5d in rates I cleared £3 last month, which is no return on a foundry. I do not see why I should be expected to keep 36 hands entirely at my own expense when castings are £22 Outside, and unless something is done about 28 of them will go. I will keep them all for two years if the Administration bears half of the loss in a bad month, and it can have a quarter of the profit in a good one.',
      "I was sorry you could not keep to our last bargain, and I hope we shall do better with this one. I have been meaning to write to you about the marsh road from Marrable to Gant's End, which has been a trouble for years. If you will have it made up properly within a year I will pay £320 towards it on the day we sign, as it will save me about £18 a month in carting, and I dare say others will benefit by it as well.",
    ];
    for (const [i, to] of ['pallister', 'holm-farms', 'cray-farms', 'marrable-farms'].entries()) {
      const id = await d.run(
        (to, text) => {
          const L = game.world.trade.letters,
            l = structuredClone(L.find(l => l.to === to) || L[0]);
          l.id = 'long-' + to;
          l.offer.from = l.id;
          delete l.offer.firm;
          if (to === 'pallister') l.offer.firm = Object.values(game.world.firms).find(f => f.owner === to)?.id;
          l.offer.to = l.to = to;
          delete l.open;
          delete l.close;
          l.state = 'open';
          l.text = text;
          l.until = game.world.t + 3;
          delete l.desk;
          l.docket =
            "Pallister. We bear half of any month's loss. 36 hands kept on. A quarter of any month's profit to us. For two years. Otherwise about 28 go. Answer by December.";
          L.push(l);
          return l.id;
        },
        to,
        T[i ? 1 : 0],
      );
      await d.run(id => game.desk.open('offers', id), id);
      await calm();
      await d.run(() => document.querySelector('#garside').click());
      await calm();
      await d.shot('long-' + to + '-' + tag);
      const q = await d.run(() => {
        const e = document.querySelector('#offers .epistle:not(.more)'),
          b = e.querySelector('.foot').getBoundingClientRect();
        return {
          words: e.querySelectorAll('.words')[0].textContent.split(/\s+/).length,
          his: !!e.querySelector('.his'),
          fit: e.dataset.fit,
          foot: Math.round(b.bottom),
          desk: Math.round(document.querySelector('#rail').getBoundingClientRect().top),
          size: getComputedStyle(e.querySelector('.words')).fontSize,
        };
      });
      ok(
        'a long letter from ' + to + ' lies whole above the desk',
        q.words > 75 && q.his && q.foot <= q.desk + 2,
        JSON.stringify(q),
      );
      await d.key('Escape');
      await calm();
      await d.run(id => {
        const L = game.world.trade.letters;
        L.splice(
          L.findIndex(l => l.id === id),
          1,
        );
      }, id);
    }
  }
  if (want('others')) {
    // the solicitor's, the farmers', the shops' and our own: opened, marked, sent, answered, agreed or declined
    const shot = n => d.shot('others-' + n + '-' + tag),
      away = () => d.move(w - 4, h * 0.5),
      stampIt = async act => {
        await d.run(act => document.querySelector('#rack [data-act=' + act + ']').focus(), act);
        await d.key('Enter');
        await calm();
        await d.key('Enter');
        await calm();
        await away();
        await calm();
      },
      can = act =>
        d.run(
          act => document.querySelector('#rack [data-act=' + act + ']').getAttribute('aria-disabled') === 'false',
          act,
        ),
      seen = () =>
        d.run(() => ({
          clauses: [...document.querySelectorAll('#offers .contract .clause')].map(e =>
            e.innerText.replace(/\s+/g, ' '),
          ),
          foot: document.querySelector('#offers .signing')?.innerText.replace(/\s+/g, ' '),
          kind: document.querySelector('#offers .contract')?.className,
          fit: document.querySelector('#offers .contract')?.dataset.fit,
          wide: (() => {
            const x = document.createElement('style');
            x.textContent = '#offers canvas{display:none!important}';
            document.head.append(x);
            const c = document.querySelector('#offers .contract'),
              S = c?.getBoundingClientRect(),
              L = c
                ? [...c.querySelectorAll('.w, .says, h2, .between, .signs, .ini')]
                    .filter(e => {
                      const b = e.getBoundingClientRect();
                      return b.width && (b.right > S.right - 8 || b.left < S.left + 8 || b.bottom > S.bottom - 4);
                    })
                    .map(e => e.className + ':' + e.innerText.slice(0, 24))
                : [];
            x.remove();
            return L;
          })(),
        }));
    const make = (to, give, ask, months) =>
      d.run(
        async (to, give, ask, months) => {
          const O = await import('../trade/offers.mjs'),
            T = await import('../trade/letters.mjs'),
            w = game.world,
            L = w.trade,
            firm = Object.values(w.firms).find(f => f.owner === to && f.open)?.id,
            pick = (side, ks) =>
              ks
                .map(k => O.options(w, to, side, firm).find(o => o.part.k === k))
                .filter(Boolean)
                .map(o => ({ ...o.part })),
            id = 'y' + L.next++,
            offer = { to, firm, give: pick('give', give), ask: pick('ask', ask), months, from: id },
            l = {
              id,
              to,
              t: w.t,
              until: w.t + 3,
              state: 'open',
              kind: 'fall',
              offer,
              text: 'The terms are enclosed.',
              by: T.person(w, to),
            };
          try {
            l.docket = T.minute(w, offer, l.by.split(', ')[0], {});
          } catch {}
          const c = T.manner(w, to);
          l.open = c.open;
          l.close = c.close;
          L.letters.push(l);
          return { id, parts: [...offer.give, ...offer.ask].map(p => p.k).join() };
        },
        to,
        give,
        ask,
        months,
      );
    const go = async (name, to, give, ask, months, decline) => {
      const m = await make(to, give, ask, months);
      await d.run(id => game.desk.open('offers', id), m.id);
      await calm();
      if (decline) {
        await shot(name + '-letter');
        await stampIt('decline');
        ok(
          name + ' declined',
          (await d.run(id => game.world.trade.letters.find(l => l.id === id).state, m.id)) === 'declined' &&
            (await d.run(() => document.querySelector('#offers').hidden)),
        );
        await d.run(id => game.desk.open('offers', id), m.id);
        await calm();
        await shot(name + '-declined');
        ok(
          name + ' found again, stamped declined',
          await d.run(() =>
            [...document.querySelectorAll('#offers .imprint')].some(e => /DECLINED/.test(e.dataset.paper)),
          ),
        );
        await d.run(() => game.desk.close());
        await calm();
        return;
      }
      await d.run(() => document.querySelector('.draftpad').click());
      await calm();
      await away();
      await shot(name + '-arrives');
      console.log(name, m.parts, JSON.stringify(await seen()));
      await d.run(() => {
        const g = document.querySelector('#offers .figure.open');
        g.dispatchEvent(
          new CustomEvent('altered', {
            bubbles: true,
            detail: {
              id: g.dataset.fig,
              v: (() => {
                const lo = +g.dataset.lo,
                  hi = +g.dataset.hi,
                  st = +g.dataset.step,
                  v = +g.dataset.v,
                  at = x => +(lo + Math.round((x - lo) / st) * st).toFixed(4),
                  a = at(lo + (v - lo) * 0.5);
                return a !== v ? a : at(v + (hi - v) * 0.3);
              })(),
              done: true,
            },
          }),
        );
      });
      await calm();
      await d.run(() => document.querySelector('#offers [data-more]').click());
      await calm();
      await d.run(() => document.querySelector('#offers .choices [data-tick]')?.click());
      await calm();
      await d.run(() =>
        [...document.querySelectorAll('#offers .contract .clause:not(.added) [data-strikeout]')].at(-1)?.click(),
      );
      await calm();
      await shot(name + '-ours');
      const a = await seen();
      console.log('  marked', JSON.stringify(a));
      ok(
        name + ': the estimates stay on their slip',
        await d.run(() => {
          const t = document.querySelector('#offers .estimates table');
          return !t || t.scrollWidth <= t.parentNode.clientWidth + 1;
        }),
      );
      ok(name + ' keeps its words on the sheet', !a.wide.length, a.wide.join(' | '));
      await d.run(() => document.querySelector('#offers [data-unstrike]')?.click());
      await calm();
      ok(
        name + ' put back with our figure in it',
        (await d.run(() => document.querySelectorAll('#offers .contract .w[data-strike=us]').length)) > 0,
      );
      if (await can('terms')) {
        await stampIt('terms');
        await shot(name + '-answered');
        const o = await d.run(id => {
          const l = game.world.trade.letters.find(l => l.id === id);
          return { state: l.state, says: l.desk?.reply?.says, terms: !!l.desk?.reply?.terms };
        }, m.id);
        console.log('  answered', JSON.stringify(o), JSON.stringify(await seen()));
        if (o.state === 'open') {
          if (await can('agree')) await stampIt('agree');
          else {
            await d.run(() => document.querySelector('#offers [data-rub]').click());
            await calm();
            if (await can('agree')) await stampIt('agree');
          }
        }
      }
      const st = await d.run(id => game.world.trade.letters.find(l => l.id === id).state, m.id);
      console.log('  in the end', st);
      if (st === 'taken') {
        await d.run(() => game.desk.close());
        await d.run(id => game.desk.open('offers', id), m.id);
        await calm();
        await shot(name + '-kept');
        const k = await seen();
        ok(
          name + ' kept, signed by both',
          (await d.run(() => !!document.querySelector('#offers .contract .admin'))) && !k.wide.length,
          k.wide.join(' | '),
        );
      }
      await d.run(() => game.desk.close());
      await calm();
    };
    await go('landlords', 'landlords', ['now'], ['plots'], 24);
    await go('averill', 'averill', [], ['lend'], 36);
    await go('holm', 'holm-farms', ['road'], ['now'], 18);
    await go('gant', 'gant-farms', ['bear'], ['keep', 'share'], 24);
    await go('broome', 'broome', ['plots'], ['now', 'keep'], 24, true);
    await d.run(() => game.desk.open('offers'));
    await calm();
    await d.run(() => {
      const s = document.querySelector('#offers [data-owner]');
      s.value = 'lorrimer';
      s.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await calm();
    await shot('own-new');
    console.log('own', JSON.stringify(await seen()));
    await d.run(() => {
      const g = document.querySelector('#offers .figure.open');
      g?.dispatchEvent(
        new CustomEvent('altered', { bubbles: true, detail: { id: g.dataset.fig, v: +g.dataset.lo, done: true } }),
      );
    });
    await calm();
    console.log(
      '  own',
      JSON.stringify(
        await d.run(() => ({
          hint: document.querySelector('#offers .hint')?.textContent,
          stand: document.querySelector('#offers .standing')?.innerText,
          why: [...document.querySelectorAll('#rack .block')]
            .map(b => b.dataset.act + ':' + b.getAttribute('aria-disabled') + ':' + b.title)
            .join(' '),
        })),
      ),
    );
    ok(
      'our own, while it is written, has nothing struck out',
      await d.run(() => !document.querySelector('#offers .contract [data-strike]')),
    );
    if (await can('terms')) {
      await stampIt('terms');
      await shot('own-answered');
      console.log('  answered', JSON.stringify(await seen()));
      if (await can('agree')) {
        await stampIt('agree');
        const b = await d.run(() => {
          const b = game.world.trade.bargains.at(-1);
          return { id: b.id, to: b.to, rounds: b.desk?.rounds?.length };
        });
        console.log('  bargain', JSON.stringify(b));
        await d.run(id => game.desk.open('offers', id), b.id);
        await calm();
        await shot('own-kept');
        ok(
          'ours kept, signed by both',
          await d.run(() => document.querySelectorAll('#offers .contract .signs').length === 2),
        );
      }
    }
    await d.key('Escape');
    await calm();
    await d.key('Escape');
    await calm();
  }
  if (want('earlier')) {
    const id = await fresh('pallister'),
      old = await fresh('pallister');
    await d.run(old => {
      const l = game.world.trade.letters.find(l => l.id === old);
      l.state = 'declined';
      l.t = 1;
    }, old);
    await d.run(id => {
      const l = game.world.trade.letters.find(l => l.id === id),
        o = structuredClone(l.offer);
      l.desk = {
        marks: [],
        rounds: [
          { ours: o, theirs: o, says: 'It leaves too much of the loss with me. I have altered it.', t: game.world.t },
          { ours: o, theirs: o, says: 'x', t: game.world.t },
        ],
        reply: { says: 'I have altered it again.', terms: o, n: 2, t: game.world.t },
      };
      game.desk.open('offers', id);
    }, id);
    await calm();
    await d.run(() => document.querySelector('#offers [data-before]').click());
    await calm();
    await d.shot('earlier-' + tag);
    const t = await d.run(() => document.querySelector('.before')?.innerText || '');
    ok(
      'the papers on the right still lie clear of the desk',
      await d.run(
        () =>
          document.querySelector('#offers .right').getBoundingClientRect().bottom <=
          document.querySelector('#rail').getBoundingClientRect().top + 6,
      ),
    );
    ok(
      'what they said before can be read on the card',
      /too much of the loss/.test(t) && /April 1904|declined/.test(t),
      t.replace(/\n/g, ' | '),
    );
    await d.run(old => document.querySelector('.before [data-open="' + old + '"]').click(), old);
    await calm();
    ok(
      'and an old letter opened from it',
      await d.run(() => /Declined/.test(document.querySelector('#offers .standing').innerText)),
    );
    await d.key('Escape');
    await calm();
    await d.key('Escape');
    await calm();
  }
  if (want('sweep')) {
    // every letter that comes in three years, opened as a draft: no errors, a figure for every term, and nothing wider
    // than its sheet
    await d.run(() => {
      window.oops = [];
      addEventListener('error', e =>
        oops.push(e.message + ' ' + (e.error?.stack || '').split('\n').slice(1, 3).join(' < ')),
      );
    });
    const seen = new Set();
    let count = 0;
    for (let m = 0; m < 36; m++) {
      await months(1);
      for (const id of await d.run(() => game.world.trade.letters.filter(l => l.state === 'open').map(l => l.id))) {
        if (seen.has(id)) continue;
        seen.add(id);
        count++;
        const q = await d.run(async id => {
          oops.length = 0;
          const nap = n => new Promise(r => setTimeout(r, n)),
            l = game.world.trade.letters.find(l => l.id === id);
          game.desk.open('offers', id);
          await T.calm();
          document.querySelector('#offers .draftpad')?.click();
          await T.calm();
          const hush = document.createElement('style');
          hush.textContent = '#offers canvas{display:none!important}';
          document.head.append(hush);
          const E = [...document.querySelectorAll('#offers .contract, #offers .contract *, #offers .right *')]
            .filter(
              e =>
                e.scrollWidth > e.clientWidth + 3 &&
                e.clientWidth &&
                getComputedStyle(e).display !== 'inline' &&
                !e.closest('.rule, svg'),
            )
            .map(e => e.className + ':' + (e.scrollWidth - e.clientWidth) + ':' + e.innerText.slice(0, 30));
          hush.remove();
          const parts = l.offer.give.concat(l.offer.ask).map(p => p.k),
            out = {
              to: l.to,
              parts,
              terms: document.querySelectorAll('#offers .contract .clause:not(.term, .next)').length,
              figures: document.querySelectorAll('#offers .figure.open').length,
              shrunk: document.querySelector('#offers .contract').dataset.fit,
              wide: E.slice(0, 4),
              oops: oops.slice(0, 2),
              fit: document.querySelector('#offers .epistle').dataset.fit,
              h: document.querySelector('#offers .epistle').offsetHeight,
              sheet: Math.round(document.querySelector('#offers .contract').getBoundingClientRect().bottom),
              right: Math.round(document.querySelector('#offers .right').getBoundingClientRect().bottom),
            };
          const dice = (
              n => () =>
                (n = (n * 16807) % 2147483647) / 2147483647
            )(77),
            pick = L => L[Math.floor(dice() * L.length)],
            did = [];
          for (let i = 0; i < 40 && !oops.length; i++) {
            const kind = pick([
                'slide',
                'slide',
                'type',
                'type',
                'strike',
                'back',
                'more',
                'tick',
                'tick',
                'kind',
                'rub',
                'key',
              ]),
              e = pick([
                ...document.querySelectorAll(
                  {
                    slide: '#offers .figure.open',
                    type: '#offers .figure.open',
                    key: '#offers .figure.open',
                    strike: '#offers [data-strikeout]',
                    back: '#offers [data-unstrike]',
                    tick: '#offers [data-tick]',
                    kind: '#offers [data-kind]',
                    more: '#offers [data-more]',
                    rub: '#offers [data-rub]',
                  }[kind],
                ),
              ]);
            if (!e) continue;
            did.push(kind);
            if (kind === 'slide' || kind === 'type') {
              const b = e.getBoundingClientRect(),
                x = b.x + b.width / 2,
                y = b.bottom - 6,
                P = (t, x) =>
                  (document.elementFromPoint(x, y) || e).dispatchEvent(
                    new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, buttons: 1 }),
                  );
              P('pointerdown', x);
              if (kind === 'slide') for (let j = 0; j < 3; j++) P('pointermove', x + (dice() - 0.5) * 200);
              P('pointerup', x);
              const t = document.querySelector('#offers .typed');
              if (t) {
                t.value = pick(['12', '£1 10s', '2 years', 'x', '', '8d']);
                t.dispatchEvent(new KeyboardEvent('keydown', { key: pick(['Enter', 'Escape']), bubbles: true }));
              }
            } else if (kind === 'key') {
              e.focus();
              e.dispatchEvent(
                new KeyboardEvent('keydown', {
                  key: pick(['ArrowRight', 'ArrowDown', 'PageUp']),
                  bubbles: true,
                  cancelable: true,
                }),
              );
            } else e.click();
            await nap(kind === 'tick' ? pick([4, 40]) : 12);
          }
          await T.calm();
          out.oops = oops.slice(0, 2);
          if (oops.length) out.did = did.slice(-4);
          game.desk.close();
          await T.calm();
          return out;
        }, id);
        if (q.oops.length || q.wide.length || q.terms !== q.parts.length) ok('letter ' + id, false, JSON.stringify(q));
        else console.log('fine', JSON.stringify(q));
      }
    }
    console.log(count, 'letters');
  }
  // Goods leafed through, and then a letter: how long until it lies there
  const leaf = () =>
    d.run(async () => {
      const t = performance.now(),
        id = game.world.trade.letters.filter(l => l.state === 'open').at(-1)?.id;
      game.desk.open('goods');
      for (const g of [
        'coal',
        'beer',
        'grain',
        'meat',
        'iron',
        'glass',
        'soap',
        'sugar',
        'boots',
        'cloth',
        'flax',
        'brick',
      ])
        game.goods.open(g);
      const t1 = performance.now();
      game.desk.open('offers', id);
      while (
        performance.now() - t1 < 4000 &&
        ![...document.querySelectorAll('#offers [data-paper]')].every(e => e.dataset.laid || !e.offsetWidth)
      )
        await new Promise(requestAnimationFrame);
      return Math.round(performance.now() - t1);
    });
  if (want('goods')) {
    await d.run(() => game.desk.open('goods'));
    await calm();
    await d.move(w - 4, h * 0.5);
    const names = [];
    for (const g of ['cloth', 'coal', 'flax', 'grain', 'beer', 'soap', 'leather']) {
      const ms = await d.run(async g => {
        const t = performance.now();
        game.goods.open(g);
        await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
        return Math.round(performance.now() - t);
      }, g);
      await calm();
      await d.shot('goods-' + g + '-' + tag);
      names.push(g + ' ' + ms);
    }
    console.log('goods, ms:', names.join(', '));
    const look = traded =>
      d.run(async traded => {
        const bad = [],
          desk = document.querySelector('#rail').getBoundingClientRect().top + 4,
          R = e => {
            const r = document.createRange();
            r.selectNodeContents(e);
            return [...r.getClientRects()].filter(b => b.width > 2);
          },
          hit = (a, b) =>
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4;
        const ids = [...new Set([...document.querySelectorAll('.current [data-good]')].map(b => b.dataset.good))];
        for (const p of ['', ...Object.keys(game.world.places)]) {
          document.querySelector('.current [data-place="' + p + '"]').click();
          for (const g of ids) {
            if (traded && !document.querySelector('.current td [data-good="' + g + '"]')) continue;
            game.goods.open(g);
            const S = document.querySelector('.tradechart').getBoundingClientRect(),
              C = document.querySelector('.current').getBoundingClientRect();
            if (S.bottom > desk || C.bottom > desk)
              bad.push(g + '/' + p + ' lies under the desk ' + Math.round(C.bottom));
            const E = [...document.querySelectorAll('.stream, .now, .prices .head, .chain, .total, .sticking')],
              B = E.map(e => (e.matches('.sticking') ? [e.getBoundingClientRect()] : R(e)));
            for (let i = 0; i < E.length; i++) {
              if (B[i].some(b => b.right > S.right - 14 || b.left < S.left + 14 || b.bottom > S.bottom - 12))
                bad.push(g + '/' + p + ' leaves the sheet: ' + E[i].innerText.slice(0, 30));
              for (let j = i + 1; j < E.length; j++)
                if (B[i].some(a => B[j].some(b => hit(a, b))))
                  bad.push(g + '/' + p + ': ' + E[i].innerText.slice(0, 24) + ' x ' + E[j].innerText.slice(0, 24));
            }
          }
        }
        return [ids.length, bad.length, bad.slice(0, 12)];
      }, traded);
    let over = await look();
    ok('no words lie over one another, for every good in every place', !over[1], JSON.stringify(over));
    {
      const L = [];
      for (let i = 0; i < 12; i++) {
        await d.run(() => game.desk.close());
        await months(1);
        await d.run(() => game.desk.open('goods'));
        await calm();
        const q = await look(true);
        if (q[1]) L.push([await d.run(() => game.world.t), ...q[2].slice(0, 3)]);
      }
      ok('nor in any month of a year', !L.length, JSON.stringify(L.slice(0, 5)));
    }
    if (await d.run(() => game.world.t < 90)) {
      await d.run(() => game.desk.close());
      await months(90 - (await d.run(() => game.world.t)), true);
      await d.run(() => game.desk.open('goods'));
      await calm();
      over = await look();
      ok('nor eight years on', !over[1], JSON.stringify(over));
      await d.run(() => game.goods.open('coal'));
      await calm();
      await d.shot('goods-late-' + tag);
      await d.run(() => document.querySelector('[data-others]').click());
      await calm();
      await d.shot('goods-others-' + tag);
      await d.run(() => document.querySelector('[data-others]').click());
    }
    await d.run(() => {
      document.querySelector('.current [data-place=""]').click();
      game.desk.open('offers');
    });
    await calm();
    const quick = await leaf();
    ok('leafing through goods holds no letter up', quick < 3900, quick + ' ms'); // that it comes. How soon: 'leaf'
    ok('a letter opened puts the chart away', await d.run(() => document.querySelector('#goods').hidden));
    await d.key('Escape');
    await calm();
  }
  if (want('map')) {
    await d.run(() => {
      game.desk.close();
      if (game.cam.mode === '3d') document.querySelector('#tomap').click();
    });
    await d.until(() => game.map.art?.under && !game.map.lacks, 30000);
    await d.run(() => {
      const s = [5500, 4100];
      game.cam.toMap(...s, 0.001);
    });
    await d.move(w - 6, 200);
    await calm();
    await d.shot('map-whole-' + tag);
    ok(
      'the table shows beside the sheet',
      await d.run(() => {
        const m = game.map.canvas,
          p = m.getContext('2d').getImageData(Math.round(m.width * 0.02), Math.round(m.height * 0.3), 1, 1).data;
        return p[0] < 130 && p[2] < 100;
      }),
    );
    for (const [n, x, y, k] of [
      ['near', 5600, 4000, 0.2],
      ['town', 1900, 6650, 0.5],
      ['close', 5600, 4000, 0.9],
    ]) {
      await d.run((x, y, k) => game.cam.toMap(x, y, k), x, y, k);
      await calm();
      await d.until(() => !game.map.lacks, 9000);
      await calm();
      await d.shot('map-' + n + '-' + tag);
    }
    await d.run(() => game.cam.toMap(5600, 4000, 0.5));
    console.log(
      'the map is whole again after, ms:',
      await d.run(async () => {
        const t = performance.now();
        let n = 0;
        do {
          await new Promise(requestAnimationFrame);
          n++;
        } while (game.map.lacks && n < 400);
        return Math.round(performance.now() - t);
      }),
    );
    console.log(
      'map, ms to draw',
      JSON.stringify(
        await d.run(() => {
          const o = [];
          for (const k of [0.001, 0.1, 0.2, 0.5, 0.9]) {
            game.cam.toMap(5600, 4000, k);
            const t = performance.now();
            for (let i = 0; i < 5; i++) game.map.draw(game.world);
            o.push([+game.cam.ppm.toFixed(3), Math.round((performance.now() - t) / 5)]);
          }
          return o;
        }),
      ),
    );
    await d.run(() => game.cam.toMap(5500, 4100, 0.001));
    await calm();
    const q = await d.run(() => {
      const b = game.map.boxes.find(b => b[0] === 'cray');
      return [b[1] + b[3] / 2, b[2] + b[4] / 2];
    });
    await d.move(...q);
    await calm();
    ok('a name on the map can be pressed', (await d.run(() => game.map.hot)) === 'cray');
  }
  if (want('glide')) {
    await d.run(() => {
      game.desk.close();
      if (game.cam.mode === '3d') document.querySelector('#tomap').click();
    });
    await d.until(() => game.map.art?.under && !game.map.lacks, 30000);
    await t.judge('no frame of the moving map takes 8 ms of ours', async () => {
      const glide = await d.run(async () => {
        const out = [];
        for (const [what, f] of [
          ['pan', i => [4200 + i * 14, 4300, 0.5]],
          ['zoom', i => [5600, 4200, 0.13 * 1.022 ** i]],
          ['pan close', i => [5000 + i * 7, 4100, 0.95]],
        ]) {
          const g = [];
          let l = await new Promise(requestAnimationFrame);
          for (let i = 0; i < 90; i++) {
            game.cam.toMap(...f(i));
            const t0 = performance.now();
            game.map.draw(game.world);
            const own = performance.now() - t0,
              t = await new Promise(requestAnimationFrame);
            g.push([t - l, own]);
            l = t;
          }
          const own = g.map(x => x[1]).sort((a, b) => a - b);
          out.push(
            what +
              ': own ms median ' +
              own[45].toFixed(1) +
              ', worst ' +
              own[89].toFixed(1) +
              '; frames over 20 ms ' +
              g.filter(x => x[0] > 20).length +
              ' of 90',
          );
        }
        return out;
      });
      return { yes: glide.every(g => +g.match(/worst ([\d.]+)/)[1] < 8), more: glide.join('; ') };
    });
  }
  if (want('leaf')) {
    if (!(await d.run(() => game.world.trade.letters.some(l => l.state === 'open')))) await fresh('pallister');
    await t.judge('leafing through goods holds no letter up, not for 0.7 s', async () => {
      const ms = await leaf();
      await d.key('Escape');
      await calm();
      return { yes: ms < 700, more: ms + ' ms' };
    });
  }
  if (want('games')) {
    for (const [i, n] of ['Marrable, a second bridge', 'After the bad winter', 'Before the election'].entries())
      await d.run(n => game.desk.save(n), n);
    await d.run(() => game.desk.open('games'));
    await calm();
    await d.shot('games-' + tag);
    await d.run(() => document.querySelector('[data-load]').click());
    await calm();
    await d.shot('games-sure-' + tag);
    ok(
      'a bundle asks once before it is opened',
      (await d.run(() => document.querySelectorAll('.bundle.sure').length)) === 1,
    );
    const g = await d.run(() => {
      const r = document.querySelector('#rail').getBoundingClientRect().top + 4;
      return [...document.querySelectorAll('.layby, .keys')].filter(e => e.getBoundingClientRect().bottom > r).length;
    });
    ok('nothing lies under the desk', !g);
    await d.key('Escape');
    await calm();
  }
  if (want('news')) {
    await d.run(() => {
      const g = game;
    });
    await months(20, true);
    await calm();
    await d.move(w * 0.6, h * 0.4);
    await calm();
    await d.shot('news-pile-' + tag);
    {
      for (
        let i = 0;
        i < 14 && !(await d.run(() => document.querySelector('#news li:last-child')?.dataset.paper.startsWith('memo')));
        i++
      ) {
        await months(1);
        await calm();
      }
      if (!(await d.run(() => document.querySelector('#news li:last-child')?.dataset.paper.startsWith('memo')))) {
        const id = await fresh('pallister');
        await d.run(id => {
          const w = game.world;
          w.econ.news.push({ t: w.t, text: 'Pallister asks for help with losses.', letter: id });
          game.desk.changed(true);
        }, id);
        await calm();
      }
      await d.move(w * 0.6, h * 0.4);
      await calm();
      await d.shot('news-slip-' + tag);
      ok(
        'a letter that waits comes on a slip',
        await d.run(() => !!document.querySelector('#news li[data-paper^=memo]')),
      );
    }
    await d.run(() => document.querySelector('#news .clip').click());
    await calm();
    await d.shot('news-spread-' + tag);
    console.log(
      'news',
      await d.run(() =>
        JSON.stringify([...document.querySelectorAll('#news li')].slice(0, 12).map(e => e.dataset.paper)),
      ),
    );
    await d.run(() => document.querySelector('#news .clip').click());
    await calm();
    ok(
      'the cuttings are gathered up again',
      (await d.run(() => document.querySelectorAll('#news .cuttings li').length)) <= 4,
    );
  }
  if (want('contract')) {
    const id = await fresh('pallister'),
      sheet = (n, m = 1) => d.shot('contract-' + n + '-' + tag),
      fig = i =>
        d.run(i => {
          const b = document.querySelectorAll('#offers .figure.open')[i].getBoundingClientRect();
          return [b.x + b.width / 2, b.y + b.height / 2];
        }, i),
      mouse = (type, x, y, b = 1) =>
        d.ask('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: b, clickCount: 1 }),
      clauses = () =>
        d.run(() =>
          [...document.querySelectorAll('#offers .contract .clause')].map(e => e.innerText.replace(/\s+/g, ' ')),
        );
    await d.run(id => game.desk.open('offers', id), id);
    await calm();
    await sheet('letter');
    await d.run(() => document.querySelector('.draftpad').click());
    await calm();
    await d.move(w - 4, h * 0.5);
    await sheet('arrives');
    console.log((await clauses()).join('\n'));
    const [x, y] = await fig(0);
    await d.move(x, y);
    await mouse('mousePressed', x, y);
    for (let i = 1; i <= 10; i++) {
      await mouse('mouseMoved', x - i * 4, y);
      await calm();
    }
    await calm();
    await sheet('drag');
    await mouse('mouseReleased', x - 40, y, 0);
    await calm();
    ok(
      'a figure drawn along is struck through and written above',
      await d.run(() => document.querySelectorAll('#offers .clause:first-child [data-strike=us]').length === 1),
      (await clauses())[0],
    );
    {
      const [x, y] = await fig(2);
      await d.click(x, y);
      await calm();
      ok('pressed, it can be typed', await d.run(() => document.activeElement.matches('.typed')));
      await sheet('type');
      await d.run(() => {
        document.activeElement.value = '15';
      });
      await d.key('Enter');
      await calm();
      ok('and is taken', /15 per cent/.test((await clauses())[2]), (await clauses())[2]);
    }
    const press = await d.run(() => {
      const c = document.querySelectorAll('#offers .contract .clause')[1],
        g = c.querySelector('.figure').getBoundingClientRect(),
        r = document.createRange();
      r.selectNodeContents(c.querySelector('.says'));
      const b = r.getClientRects()[0];
      return [b.x + 30, b.y + b.height / 2, g.x - 8, g.y + g.height / 2];
    });
    await d.move(press[2], press[3]);
    await calm();
    ok('close to a figure no line shows', !(await d.run(() => document.querySelector('.clause.would'))));
    await d.move(press[0], press[1]);
    await calm();
    ok('over the words it does', await d.run(() => !!document.querySelector('.clause.would')));
    await d.click(press[0], press[1]);
    await calm();
    ok(
      'pressed, the clause is struck out',
      (await d.run(() => document.querySelectorAll('#offers .clause.out').length)) === 1,
    );
    await d.run(() => document.querySelector('#offers [data-more]').click());
    await calm();
    await sheet('slip');
    await d.run(() => document.querySelector('#offers .choices [data-tick]').click());
    await calm();
    await d.move(w - 4, h * 0.5);
    await calm();
    await sheet('ours');
    console.log((await clauses()).join('\n'));
    await d.run(() => document.querySelector('#offers .clause.out .nth').click());
    await calm();
    ok('and put back', (await d.run(() => document.querySelectorAll('#offers .clause.out').length)) === 0);
    const stampIt = async act => {
      await d.run(act => document.querySelector('#rack [data-act=' + act + ']').focus(), act);
      await d.key('Enter');
      await calm();
      await d.key('Enter');
      await calm();
    };
    await d.run(() => document.querySelector('#offers [data-rub]').click());
    await calm();
    ok(
      'rubbed out, his own terms stand',
      (await d.run(() => document.querySelectorAll('#offers [data-strike]').length)) === 0,
    );
    const put = async (i, v) => {
      const [x, y] = await fig(i);
      await d.click(x, y);
      await calm();
      await d.run(v => {
        document.activeElement.value = v;
      }, v);
      await d.key('Enter');
      await calm();
    };
    await put(0, '5');
    await put(3, '3 years');
    await sheet('sent');
    await stampIt('terms');
    await d.move(w - 4, h * 0.5);
    await calm();
    await sheet('returned');
    console.log('first answer', (await clauses()).join(' / '));
    ok(
      'his answer stands on the sheet',
      (await d.run(
        () =>
          document.querySelectorAll(
            '#offers .contract [data-strike=them], #offers .contract .added.him, #offers .contract .ini',
          ).length,
      )) > 0,
    );
    if (await d.run(() => document.querySelectorAll('#offers .figure.open').length)) {
      await put(0, '20');
      await sheet('again');
      await stampIt('terms');
      await d.move(w - 4, h * 0.5);
      await calm();
      await sheet('twice');
    }
    console.log(
      'state',
      JSON.stringify(
        await d.run(id => {
          const l = game.world.trade.letters.find(l => l.id === id);
          return {
            state: l.state,
            rounds: l.desk?.rounds?.map(r => [
              r.ours.give
                .concat(r.ours.ask)
                .map(p => p.k + (p.share || p.hands || p.amount || ''))
                .join(),
              r.theirs &&
                r.theirs.give
                  .concat(r.theirs.ask)
                  .map(p => p.k + (p.share || p.hands || p.amount || ''))
                  .join(),
            ]),
          };
        }, id),
      ),
    );
    console.log((await clauses()).join('\n'));
    if (await d.run(() => document.querySelector('#rack [data-act=agree]').getAttribute('aria-disabled') === 'false')) {
      await stampIt('agree');
      await calm();
      await d.run(id => game.desk.open('offers', id), id);
      await calm();
      await sheet('kept');
      ok(
        'kept, it is signed by both',
        await d.run(
          () => !!document.querySelector('#offers .contract .admin') && !document.querySelector('#offers .figure.open'),
        ),
      );
    }
    await d.key('Escape');
    await calm();
  }
  if (want('desk')) {
    await calm();
    await d.shot('desk-rest-' + tag);
    await d.move(w / 2, h - 8);
    await calm();
    await d.shot('desk-near-' + tag);
    await d.move(w / 2, h / 3);
    await d.run(id => game.desk.open('offers', id), await by('pallister'));
    await calm();
    await d.shot('desk-letter-' + tag);
    await d.move(w / 2, h - 8);
    await calm();
    await d.shot('desk-drawer-' + tag);
    await d.move(w / 2, h / 3);
    await d.key('Escape');
    await calm();
  }
  if (want('cards')) {
    await d.key('Escape');
    if (await d.run(() => game.world.t < 30)) await months(30 - (await d.run(() => game.world.t)), true);
    await calm();
    await d.shot('card-news-' + tag);
    const show = async (name, sel) => {
      const t = await d.run(async sel => {
        const s = performance.now();
        game.desk.select(sel);
        const all = () =>
          [...document.querySelectorAll('#side [data-paper]')].every(
            e => e.dataset.laid || e.dataset.written || !e.offsetWidth,
          );
        for (;;) {
          await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
          if (all() || performance.now() - s > 3000) return Math.round(performance.now() - s);
        }
      }, sel);
      await calm();
      await d.shot('card-' + name + '-' + tag);
      console.log(name, 'on the screen after', t, 'ms');
    };
    const id = f => d.run(f);
    await show('house', {
      building: await id(
        () =>
          Object.values(game.world.buildings).find(
            b => b.place === 'holm' && b.homes > 0 && b.people && !b.firm && b.gone == null,
          ).id,
      ),
    });
    await show('works', { firm: 'pallister' });
    await show('market', {
      building: await id(() => Object.values(game.world.buildings).find(b => b.kit === 'market' && b.gone == null)?.id),
    });
    await show('plot', {
      plot: await id(
        () =>
          Object.values(game.world.plots).find(
            p => p.owner === 'administration' && !p.building && !p.rough && p.gone == null && p.place === 'holm',
          )?.id,
      ),
    });
    await show('place', { place: 'holm' });
    await d.run(() => {
      game.desk.select(null);
      game.desk.open('build');
      document.querySelector('#side [data-kit=cottage]')?.click();
    });
    await calm();
    await d.shot('card-build-' + tag);
    await d.run(() => {
      const p = game.desk.plots('holm')[0];
      if (p) game.desk.choose(p);
    });
    await calm();
    await d.shot('card-quote-' + tag);
    await d.run(() => game.desk.open('games'));
    await calm();
    await d.shot('card-games-' + tag);
    await d.key('Escape');
    ok(
      'the corner puts a card away',
      await d.run(async () => {
        game.desk.select({ place: 'holm' });
        await new Promise(r => setTimeout(r, 300));
        document.querySelector('#side .corner').click();
        return document.querySelector('#side').hidden;
      }),
    );
  }
  if (want('look')) {
    await months(28, true);
    await d.run(() => game.desk.open('money'));
    await calm();
    await d
      .run(() => {
        const p = document.querySelector('.plate').getBoundingClientRect();
        return [p.x, p.y];
      })
      .then(([x, y]) => d.move(x + 180, y + 200));
    await calm();
    await d.shot('paper-hover-' + tag);
    await d.move(640, 70);
    ok(
      'the chart is the first thing the keyboard reaches in the book',
      await d.run(() => {
        const f = [...document.querySelectorAll('.book [tabindex="0"], .book button, .book select, .book input')][0];
        f.focus();
        return f.matches('[data-chart]') && document.activeElement === f;
      }),
    );
    const reads = () =>
      d.run(() => {
        const m = document.querySelector('[data-read]').innerText.match(/([A-Z][a-z]+) (\d{4})/);
        return new Date(m[1] + ' 1, ' + m[2]).getMonth() + 12 * m[2];
      });
    await d.key('ArrowLeft');
    await calm();
    const m0 = await reads();
    await d.key('ArrowLeft');
    await calm();
    ok(
      'arrow keys read the chart, month by month',
      (await reads()) === m0 - 1,
      await d.run(() => document.querySelector('[data-read]').innerText.replace(/\s+/g, ' ')),
    );
    await d.key('Tab');
    await calm();
    await d.shot('paper-focus-' + tag);
    await d.key('Escape');
    await calm();
  }
  if (want('pace')) {
    const pace = async what => {
      const g = await d.run(async () => {
        const g = [];
        let l = performance.now();
        for (let i = 0; i < 180; i++) {
          const t = await new Promise(requestAnimationFrame);
          g.push(t - l);
          l = t;
        }
        g.splice(0, 5);
        g.sort((a, b) => a - b);
        return {
          median: +g[g.length >> 1].toFixed(1),
          p95: +g[Math.floor(g.length * 0.95)].toFixed(1),
          worst: +g.at(-1).toFixed(1),
        };
      });
      console.log('frames, ms,', what, JSON.stringify(g));
    };
    await d.run(() => game.desk.close());
    await calm();
    await d.key('1', { code: 'Digit1' });
    await calm();
    await pace('time running, nothing open');
    await d.run(id => game.desk.open('offers', id), await by('pallister'));
    await calm();
    await pace('time running, letter open');
    await d.run(() => game.desk.open('money'));
    await calm();
    await pace('time running, cash book open');
    await d.key('0', { code: 'Digit0' });
    await d.run(() => game.desk.close());
    await calm();
  }
  if (want('money') || want('book')) {
    await months(28, true);
    await calm();
    await open('cash book', () => game.desk.open('money'));
    await d.shot('paper-money-' + tag);
    if (crop) {
      await cut('paper-money-crop', '.book');
      await cut('paper-plate-crop', '.plate', 3);
    }
    if (want('book')) {
      await d.run(() => document.querySelector('[data-press=outside]').click());
      await calm();
      await d.shot('paper-borrow-' + tag);
      const was = await d.run(() => game.world.parties.administration.cash);
      await d.run(() => document.querySelector('[data-press=yes]').click());
      await calm();
      ok('borrowing from the book works', (await d.run(() => game.world.parties.administration.cash)) > was);
      await d.key('Escape');
      await calm();
      ok('Escape closes the book', await d.run(() => document.querySelector('#side').hidden));
    }
  }
  console.log(
    'drawn (kind, w, h, dpr, ms)',
    JSON.stringify(await d.run(async () => (await import('./paper/index.mjs')).stats.drawn)),
    await d.run(async () => (await import('./paper/index.mjs')).stats.mpx),
    'megapixels kept, longest piece of work in the page to draw ahead',
    await d.run(async () => (await import('./paper/index.mjs')).stats.scout),
    'ms',
  );
  await t.noProblems();
}
await alone(
  import.meta,
  tests[mine[0]] ||
    part(mine.find(a => a.startsWith('only='))?.slice(5) || 'letter,farm,check', {
      flat: !mine.includes('town'),
      at: +(mine.find(a => a.startsWith('at='))?.slice(3) || 6),
    }),
);
