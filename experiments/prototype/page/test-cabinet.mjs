// The departments on the page: the drawer and the Directive, each folder, a personnel file, who could be had for a
// chair, a proposal signed, changed and refused, a project with an objection, its place on the map beside it, the bars,
// the line on every sheet of who looks after it, the record, and the plans on the map. By mouse and by keyboard. What
// the departments propose here is made up (cabinet/test-trial.mjs). The ground itself needs the graphics card:
// page/test-ground.mjs.
//   node tools/test.mjs cabinet
//   PICTURES=1 node page/test-cabinet.mjs [w h dpr] [look] [real] [plain] [more=3] [names]      look: pictures of every
//   sheet,
//   or
//   of those named, and nothing else. real: what the departments did by themselves. plain: without the desk. more: so
//   many besides the four
import { alone } from '../tools/test/kit.mjs';
const mine = process.argv[1] === import.meta.filename ? process.argv.slice(2) : [],
  [w = 1280, h = 720, dpr = 1] = mine.filter(a => /^\d/.test(a)).map(Number),
  ground = mine.includes('ground'), // the plans over the town itself: this one needs the graphics card
  real = mine.includes('real'), // what the departments do by themselves in three years, and nothing made up
  more = +(mine.find(a => /^more=/.test(a)) ?? 'more=0').slice(5), // so many departments besides the four
  look = mine.includes('look') || ground;

export const test = {
  page: (ground ? 'go=holm' : 'at=holm') + (mine.includes('plain') ? '&paper=0' : ''),
  flat: !ground,
  w,
  h,
  dpr,
  async run(t) {
    const { d, ok, calm } = t,
      shot = n => d.shot(`cabinet-${n}-${w}`),
      mid = q =>
        d.run(q => {
          const e = [...document.querySelectorAll(q)].find(e => e.getClientRects().length);
          if (!e) return null;
          const b = e.getBoundingClientRect();
          return [b.x + b.width / 2, b.y + b.height / 2];
        }, q),
      press = async q => {
        const p = await mid(q);
        if (!p) throw Error('nothing to press: ' + q);
        await d.click(...p);
        await calm();
      },
      open = async at => {
        await d.run(at => {
          if (game.desk.what === 'cabinet') game.desk.close();
          game.desk.open('cabinet', at);
        }, at);
        await calm();
      },
      D = f => d.run(`(${f})(game.world.departments)`),
      text = q => d.run(q => document.querySelector(q)?.textContent.replace(/\s+/g, ' ').trim() ?? '', q),
      // Where the camera stands, and whether all that the open paper is about lies where no paper covers it
      spot = () => d.run(() => (({ x, y, ppm }) => [x, y, ppm])(game.cam.spot())),
      free = () =>
        d.run(async () => {
          const { points } = await import('./cabinet/plans.mjs'),
            box = q => document.querySelector(q)?.getBoundingClientRect(),
            top = document.querySelector('#stage').getBoundingClientRect().top,
            left = box('#side .minute').right,
            L = [...document.querySelectorAll('#side .beside > *')].map(e => e.getBoundingClientRect()),
            P = game.desk.cabinet.beside.placed.flatMap(r => r.marks.flatMap(m => points(game.world, m)));
          return (
            P.length > 0 &&
            P.every(p => {
              const [x, y] = game.cam.toScreen(...p);
              return (
                x > left &&
                x < innerWidth &&
                y > 0 &&
                y + top < box('#rail').top + 40 &&
                !L.some(b => x > b.left && x < b.right && y + top > b.top && y + top < b.bottom)
              );
            })
          );
        }),
      near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < (i < 2 ? 3 : 0.003));
    // A year and a half in which each of them does something by itself, and then four papers at once
    await d.run(
      async (real, more) => {
        const T = await import('./cabinet/test-trial.mjs'),
          sim = await import('../sim/index.mjs'),
          { act } = await import('../core/door.mjs'),
          w = game.world;
        performance.setResourceTimingBufferSize(5000); // it is full by now, and what is fetched from here on counts
        if (more) await T.others(w, more);
        if (real) {
          for (const dept of ['staff', 'finance', 'works', 'planning']) act(w, 'leaveTo', { dept, set: 'run' });
          for (let i = 0; i < 30; i++) sim.month(w, { due: game.due });
          for (const dept of ['staff', 'finance', 'works', 'planning']) act(w, 'leaveTo', { dept, set: 'ask' });
          for (let i = 0; i < 6; i++) sim.month(w, { due: game.due });
          return void game.desk.changed(true);
        }
        T.trial(w);
        for (const dept of ['staff', 'finance', 'works', 'planning']) act(w, 'leaveTo', { dept, set: 'run' });
        for (let i = 0; i < 19; i++) sim.month(w, { due: game.due });
        for (const dept of ['staff', 'finance', 'works', 'planning']) act(w, 'leaveTo', { dept, set: 'ask' });
        w.departments.of.finance.staff = 9;
        window.laid = T.lay(w);
        T.intend(w);
        const l = w.trade.letters.find(l => l.to === 'pallister');
        Object.assign(l, { state: 'open', t: w.t - 1, until: w.t + 3, desk: undefined });
        game.part = 0.4;
        game.desk.changed(true);
      },
      real,
      more,
    );
    await calm();
    const P = await D(D => D.proposals.map(p => [p.id, p.act])),
      id = act => P.find(p => p[1] === act)?.[0];
    if (!real) ok('four proposals wait', P.length === 4, JSON.stringify(await d.run(() => window.laid)));
    if (look) {
      const all = {
        map: () => d.run(() => game.desk.close()),
        all: () => open(''),
        ground: async () => {
          await d.run(() => game.desk.close());
          const p = await d.run(async () => {
            const i = (await import('./cabinet/plans.mjs'))
              .intends(game.world)
              .find(i => i.place === 'holm' && i.marks[0].poly);
            const q = i.marks[0].poly;
            return [q.reduce((s, a) => s + a[0], 0) / q.length, q.reduce((s, a) => s + a[1], 0) / q.length];
          });
          await t.look({ x: p[0], y: p[1], ppm: 3.4 });
        },
        group: async () => {
          await open('planning');
          await press('.dec [data-group="Firms here"]');
          await press('.dec.one .set[data-acts=lend][data-set=run]');
          await press('.dec.one .upto[data-act=lend]');
        },
        one: () => open('finance'),
        plan: () => open('planning'),
        works: () => open('works'),
        given: async () => {
          await open('');
          await press('.directive [data-aim=keep]');
          await press('.directive [data-place=gant]');
        },
        aim: async () => {
          await open('works');
          await press('.set5 [data-cab=aiming]');
        },
        size: async () => {
          await open('finance');
          await press('.people [data-cab=size]');
        },
        staff: () => open('staff'),
        person: () => open('person:finance'),
        chair: async () => {
          await d.run(
            async () => void (await import('../core/door.mjs')).act(game.world, 'dismiss', { dept: 'works' }),
          );
          await open('chair:works');
        },
        road: () => open(id('road')),
        loan: () => open(id('borrow')),
        project: () => open(id('project')),
        done: () => open('done'),
        sheet: () => d.run(() => (game.desk.open('money'), game.desk.borrow('outside'))),
        build: () => d.run(() => (game.desk.close(), game.desk.open('build'))),
        letter: () => d.run(() => (game.desk.close(), game.desk.open('offers', game.letters(game.world)[0]?.id))),
        terms: async () => {
          await d.run(() => (game.desk.close(), game.desk.open('offers', game.letters(game.world)[0].id)));
          await calm();
          await press('.draftpad');
        },
        post: () => d.run(() => (game.desk.close(), game.desk.open('offers'))),
      };
      for (const [n, f] of Object.entries(all)) {
        if (mine.some(a => a in all) && !mine.includes(n)) continue;
        await f();
        await calm();
        console.log(await t.photo(`cabinet-${n}-${w}`));
      }
      console.log(JSON.stringify(await t.problems()), d.log.slice(-6).join('\n'));
      return;
    }

    // ---- Beside the newspaper, and the clock
    const beside = async () => {
      await d.run(() => game.news.open());
      await calm();
    };
    await d.run(() => document.querySelector('#clock [data-speed="1"]').click());
    await beside();
    ok(
      'all four lie beside the paper, the soonest to lapse first',
      (await d.run(() => document.querySelectorAll('#press .ask.paper').length)) === 4,
      await text('#press .answers'),
    );
    await press('#press .ask.paper button');
    ok(
      'opened from there, time stands still',
      await d.run(() => !!document.querySelector('#side .minute') && game.speed === 0),
    );
    await shot('proposal');
    await d.key('Escape');
    await d.until(() => game.news.state === 'open', 5000);
    await d.key('Escape');
    await calm();
    ok('all put away, it goes on', await d.run(() => document.querySelector('#side').hidden && game.speed === 1));
    await d.run(() => document.querySelector('#clock [data-speed="0"]').click());

    await d.key('p');
    await calm();
    ok('P brings the next to sign', await d.run(() => game.desk.cabinet.proposal?.act === 'road'));
    await d.key('Escape');
    await calm();

    // ---- The cabinet, and a department
    await d.key('c');
    await calm();
    ok(
      'C opens the drawer, a folder for each, and the Directive beside it',
      (await d.run(() => document.querySelectorAll('.chest .folder').length)) === 4 &&
        /Directive\s*To all departments/.test(await text('.chest .directive')),
      await text('.chest .directive'),
    );
    // Nothing outside the window, and nothing that is to be read stands behind the next folder or its tab
    const clear = () =>
      d.run(() => {
        const foot = document.querySelector('#rail').getBoundingClientRect().top + 40,
          box = e => e.getBoundingClientRect(),
          out = [...document.querySelectorAll('#side [data-paper]')].filter(e => {
            const b = box(e);
            return b.left < 0 || b.right > innerWidth || (b.bottom > foot && !e.closest('.folder'));
          }),
          F = [...document.querySelectorAll('.folder')],
          behind = F.flatMap((e, i) => {
            const before = F[i + 1]
              ? [...F[i + 1].querySelectorAll('.tab, .pull, .upright')]
              : [document.querySelector('.front')];
            return [...e.querySelectorAll('.name, .news, .more, .crew small, .choose')].filter(q =>
              before.some(t => {
                const [a, b] = [box(q), box(t)];
                return a.bottom > b.top + 1 && a.right > b.left && a.left < b.right;
              }),
            );
          });
        return [...out, ...behind].map(e => `${e.className} ${e.textContent.slice(0, 30)}`);
      });
    ok('nothing stands outside the window or behind another folder', !(await clear()).length, (await clear()).join());
    ok(
      'each says who heads it, who works there, and what waits',
      await d.run(() =>
        [...document.querySelectorAll('.folder')].every(
          e =>
            e.querySelector('.name').textContent.length > 4 &&
            /\d/.test(e.querySelector('.crew small').textContent) &&
            /Decisions/.test(e.querySelector('.how').textContent) &&
            e.querySelector('.portrait'),
        ),
      ),
    );
    // Photographs: one for each, only of those who are shown, and the stand-in where there is none
    const faces = () =>
        d.run(() => {
          const seen = [...document.querySelectorAll('#side .portrait')].filter(e => e.getClientRects().length);
          return {
            shown: seen.map(e => e.querySelector('img')?.src),
            come: seen.every(e => e.classList.contains('there') && e.querySelector('img').naturalWidth === 480),
            asked: performance
              .getEntriesByType('resource')
              .flatMap(q => (/portraits\/.*webp/.test(q.name) ? [q.name] : [])),
          };
        }),
      F = await d
        .until(() => [...document.querySelectorAll('.folder .portrait')].every(e => e.matches('.there')))
        .then(faces);
    ok('each has a photograph of their own', F.come && new Set(F.shown).size === 4, JSON.stringify(F.shown));
    ok('and no other was fetched', F.asked.every(q => F.shown.includes(q)) && F.asked.length >= 4, F.asked.join(' '));
    const empty = await d.run(async () => {
      const { portrait, halftone } = await import('./portraits/index.mjs'),
        h = game.world.departments.of.finance.head;
      return [portrait(null), portrait(h), halftone(h), portrait(h)];
    });
    ok(
      'nobody is a stand-in, and the newspaper has the same face in dots',
      !/<img/.test(empty[0]) &&
        empty[1].match(/src="([^"]+)\.webp/)[1] + '-dots' === empty[2].match(/src="([^"]+)\.webp/)[1] &&
        empty[1] === empty[3],
      empty[2].match(/<img[^>]*>/)?.[0],
    );
    ok('two wait in one of them', /^2 to sign/.test(await text('.folder[data-dept=planning] .upright')));
    ok('nobody at Works is called a clerk', !/clerk/i.test(await text('.folder[data-dept=works]')));
    await shot('all');
    await press('.folder[data-dept=works] .set[data-set=run]');
    ok('Run it leaves Works to itself', (await D(D => D.of.works.set)) === 'run');
    await press('.folder[data-dept=works] .set[data-set=ask]');
    await press('.directive [data-aim=debt]');
    ok(
      'a directive is given, signed and dated',
      (await D(D => D.brief?.aim)) === 'debt' &&
        /In force since October 1905/.test(await text('.directive .given')) &&
        (await d.run(() => !!document.querySelector('.directive .given svg'))),
      await text('.directive .given'),
    );
    await press('.directive [data-aim=keep]');
    await press('.directive [data-place=gant]');
    ok(
      'or which town is saved',
      (await D(D => D.brief?.place)) === 'gant' && /Save Gant/.test(await text('.directive')),
    );
    await press('.directive [data-aim=""]');
    ok('or none', (await D(D => D.brief)) == null);
    await press('.folder[data-dept=planning] .tab');
    ok('a folder opens', /Economic Planning/.test(await text('.account h2')));
    ok(
      'with its plans, and what each waits for',
      /brickworks/.test(await text('.account .across')) && /Waits for money/.test(await text('.account .across')),
    );
    await shot('planning');
    for (const [dept, top] of [
      ['finance', /Each month.*Loans.*Lenders Outside/],
      ['works', /Roads.*Marrable to.*Streets/],
      ['staff', /Posts.*Heads/],
    ]) {
      await press(`.tabs5 [data-dept=${dept}]`);
      const all = await text('.account');
      ok(`${dept} has its own matters first`, top.test(all) && /Decisions.*All decisions.*Directive/.test(all), all);
      ok(
        'and all of it fits',
        await d.run(() => {
          const foot = document.querySelector('.board5').getBoundingClientRect().bottom;
          return [...document.querySelectorAll('.openfile :is(.dossier, .record, .account)')].every(
            e => e.getBoundingClientRect().bottom <= foot + 2,
          );
        }),
      );
      await shot(dept);
    }
    await open('works');
    ok('and no clerks at Works', !/clerk/i.test(await text('.openfile .account')));
    // ---- A gang sent somewhere by hand, and left to the head of Works again
    await press('.gangs5 [data-cab=sending]');
    ok(
      'where a gang could go, and what it would mean',
      /Send .*gang.*Wherever .* wants them.*Road, .*Streets of /.test(await text('.openfile .set5')) &&
        !/undefined|NaN/.test(await text('.openfile .set5')),
      await text('.openfile .set5'),
    );
    await shot('send');
    await press('.opts.send [data-to*=place]');
    const sent = await d.run(() => game.world.econ.gangs.filter(g => g.sent != null).map(g => g.at));
    ok('sent to the streets of a town', sent.length === 1 && /streets|relief/.test(sent[0].kind), JSON.stringify(sent));
    ok('and the page says until when', /Until /.test(await text('.gangs5')), await text('.gangs5'));
    await press('.opts.send .opt');
    ok('or left to the head again', await d.run(() => game.world.econ.gangs.every(g => g.sent == null)));
    await press('.opts.send ~ .links [data-cab=decisions]');
    ok(
      'its record: what, when and why',
      /May 1904.*Hard stone.*The carts from Lowmere/.test(await text('.record')),
      await text('.record'),
    );

    // ---- Who heads it
    await press('.dossier [data-cab=person]');
    ok(
      'a personnel file: abilities, traits, and apart from them the history',
      /Abilities.*Works.*(Bad|Poor|Fair|Good|Excellent).*Traits.*History/.test(await text('.personal .dossier')) &&
        (await d.run(() => document.querySelectorAll('.personal .abilities .steps5').length)) === 4 &&
        !/0\.\d|NaN|undefined/.test(await text('.personal .dossier')),
      await text('.personal .dossier'),
    );
    await shot('person');
    await open('planning');

    // ---- Decisions: a group, an act by itself, a limit
    await press('.dec [data-group="Firms here"]');
    await press('.dec.one .set[data-acts=lend][data-set=run]');
    ok(
      'one act by itself',
      (await D(D => D.of.planning.sets.lend)) === 'run' && (await D(D => D.of.planning.sets.give)) == null,
    );
    await press('.dec.one .upto[data-act=lend]');
    await d.run(() => {
      const r = document.querySelector('[data-limit=lend]');
      r.value = 800;
      for (const k of ['input', 'change']) r.dispatchEvent(new Event(k, { bubbles: true }));
    });
    await calm();
    ok(
      'with a limit',
      (await D(D => D.of.planning.sets.lend))?.upTo === 800,
      JSON.stringify(await D(D => D.of.planning.sets)),
    );
    await press('.dec.one .undo[data-acts=lend]');
    ok('reset, it goes by its department again', (await D(D => D.of.planning.sets.lend)) == null);
    await press('.people [data-cab=size]');
    ok(
      'how many clerks can be fixed',
      (await D(D => D.of.planning.fixed === true)) &&
        (await d.run(() => !!document.querySelector('[data-size=planning]'))),
    );
    await press('.set5 [data-cab=size][data-want=""]');
    ok('and left to the Chief of Staff', !(await D(D => D.of.planning.fixed)));
    // By keyboard: into the bar, along it, and press
    await d.run(() => document.querySelector('.dec.all .set[aria-checked=true]').focus());
    await d.key('ArrowRight');
    await d.key('Enter');
    await calm();
    ok('by the arrows and Enter as well', (await D(D => D.of.planning.set)) === 'run');
    ok('and the keyboard stays where it was', (await d.run(() => document.activeElement?.dataset.set)) === 'run');
    await d.run(async () => {
      const { act } = await import('../core/door.mjs');
      act(game.world, 'leaveTo', { dept: 'planning', set: 'ask' });
    });

    // ---- A proposal
    await open(id('project'));
    ok(
      'a project has its steps, its loan first, and the objection',
      (await d.run(() => document.querySelectorAll('.steps li').length)) === 3 &&
        /Borrow £6,000/.test(await text('.steps li')) &&
        /Finance/.test(await text('.objection')),
    );
    ok(
      'who proposes it stands at its head, with a picture, and who is against it likewise',
      (await text('.band .unit')) === 'Economic Planning' &&
        /Herbert Hebblewhite/.test(await text('.band .lead')) &&
        (await text('.objection .stand')) === 'Against' &&
        (await d.run(() => document.querySelectorAll('.band .portrait, .objection .portrait').length)) === 2,
    );
    await shot('project');

    // ---- Changed before it is signed
    const Q = f => d.run(`(${f})(game.desk.cabinet)`),
      change = () => Q(c => c.alter),
      names = () => d.run(() => [...document.querySelectorAll('.steps li.out')].map(e => e.dataset.n).join()),
      move = async v => {
        await d.run(v => {
          const r = document.querySelector('.steps input[data-vary]');
          r.value = v;
          for (const k of ['input', 'change']) r.dispatchEvent(new Event(k, { bubbles: true }));
        }, v);
        await calm();
      };
    ok(
      'what is left each month stands there: now, until it brings something in, and from then on',
      /^Left over each month Now £\d+ in, £\d+ out £\d+ (left|short) Until \w+ 190\d The loan costs £\d+ £\d+ short From \w+ 190\d It then brings in £\d+ £\d+ (left|short) £\d+ a month (more|less) than now\. Estimate by H\. Hebblewhite\.$/.test(
        await text('.monthly'),
      ),
      await text('.monthly'),
    );
    await press('.steps li:nth-child(1) [data-cab=vary]');
    await move(5500);
    ok(
      'another sum for the loan: sheet and bars follow',
      /Borrow £5,500/.test(await text('.steps li')) &&
        /Loan £5,500/.test(await text('.purse .parts')) &&
        (await change()).set[0].amount === 5500,
    );
    ok(
      'and the sheet with its scale stands above the desk',
      await d.run(
        () =>
          document.querySelector('#side .minute').getBoundingClientRect().bottom <=
          document.querySelector('#rail').getBoundingClientRect().top + 40,
      ),
    );
    ok('so much is still too much for Finance', /Finance/.test(await text('.objection')));
    await move(3500);
    ok('with a smaller loan the objection falls away', !(await text('.objection')));
    await shot('falls');
    await press('.steps li:nth-child(3) [data-cab=leave]');
    ok(
      'a step left out is struck through, on the map as well, and the whole has another name',
      (await names()) === '2' &&
        (await Q(c => c.beside.placed.find(r => r.out)?.n)) === 2 &&
        !/streets/.test(await text('.minute h2')),
      await text('.minute h2'),
    );
    await shot('changed');
    await press('.steps li:nth-child(1) [data-cab=leave]');
    ok(
      'it can be done without the loan',
      !/Loan £/.test(await text('.purse .parts')) && (await names()) === ',2' && (await change()).out.join() === '0,2',
    );
    // By keyboard: the tick keeps the keyboard, and Enter puts the step back
    await d.run(() => document.querySelector('.steps li:nth-child(3) [data-cab=leave]').focus());
    await d.key('Enter');
    await calm();
    ok(
      'by keyboard as well, and it stays there',
      (await names()) === '' && (await d.run(() => document.activeElement?.dataset.cab)) === 'leave',
    );
    for (const n of [2, 3]) await press(`.steps li:nth-child(${n}) [data-cab=leave]`);
    ok(
      'with nothing left it says why it cannot be signed',
      /Nothing is left/.test(await text('.minute .bad')) &&
        (await d.run(() => document.querySelector('.minute [data-cab=sign]').disabled)),
      await text('.minute .bad'),
    );
    await press('[data-cab=asbefore]');
    ok('and it can be had as it was proposed', (await change()) === null && /£6,000/.test(await text('.steps li')));

    // ---- Its place beside it
    await d.run(() => game.desk.close());
    await d.run(() => game.cam.toMap(6000, 4200, 0.2));
    await calm();
    const was = await spot();
    await open(id('project'));
    ok('the map goes to where it is, clear of every paper', (await free()) && !near(was, await spot()), await spot());
    const nth = n => `.steps [data-cab=place][data-n="${n}"]`;
    await d.move(...(await mid(nth(2))));
    await calm();
    ok('pointed at in the list, it lights up on the map', (await d.run(() => game.desk.cabinet.beside.lit)) === 2);
    const label = await d.run(async () => {
      const { colours } = await import('./cabinet/plans.mjs'),
        b = colours().boxes.findLast(b => b[0] === 'n1'),
        top = document.querySelector('#stage').getBoundingClientRect().top;
      return [(b[1] + b[3]) / 2, (b[2] + b[4]) / 2 + top];
    });
    await d.move(...label);
    await d.until(() => !!document.querySelector('.steps li.lit'), 8000);
    ok('and on the map, in the list', (await d.run(() => document.querySelector('.steps li.lit').dataset.n)) === '1');
    await d.run(n => document.querySelector(n).focus(), nth(2));
    await d.run(() => game.desk.stir());
    await calm();
    ok(
      'by keyboard as well, though the hand still rests on the map',
      (await d.run(() => new Promise(r => requestAnimationFrame(() => r(game.desk.cabinet.beside.lit))))) === 2,
    );
    await d.key('Enter');
    await calm();
    const closer = await spot();
    await d.key('Enter');
    await calm();
    ok(
      'pressed, it is looked at more closely, and then all of it again',
      closer[2] > (await spot())[2] && (await free()),
    );
    const there = await spot();
    await d.drag(w * 0.8, 120, w * 0.7, 200);
    await calm();
    ok(
      'the map can be moved while it lies open',
      !near(there, await spot()) && (await d.run(() => !!document.querySelector('#side .minute'))),
    );
    await d.key('Escape');
    await calm();
    ok('put away, the map is as it was', near(was, await spot()), [was, await spot()]);
    await open(id('road'));
    ok('a road is seen whole', await free());
    await d.key('Escape');
    await calm();
    await open(id('borrow'));
    await calm();
    ok('a loan leaves the map alone', near(was, await spot()) && !(await d.run(() => stage.matches('.plans'))));

    // ---- What it takes
    const sums = await d.run(async () => {
      const { reckon, abreast } = await import('./cabinet/purse.mjs'),
        { months } = await import('./cabinet/month.mjs'),
        B = { cash: 11782, left: 196, income: 540, outgo: 310, service: 157 },
        one = (take, b = {}) => reckon({ ...B, ...b }, take)[0],
        hope = v => ({ v, who: 'H. Hebblewhite', when: 'May 1907' }),
        each = (take, b = {}) => months({ ...B, ...b }, take),
        fits = (X, L) => X.every((x, i) => x >= -0.5 && x + L[i].w <= 530 && (!i || x >= X[i - 1] + L[i - 1].w));
      const names = [
        { w: 105, from: 0, to: 4 },
        { w: 125, from: 4, to: 8 },
        { w: 95, from: 8, to: 530 },
      ];
      return {
        loan: one({ cost: 8040, lent: 6000 }),
        none: one({ cost: 8040 }),
        large: one({ cost: 2000, lent: 6000 }),
        alone: one({ lent: 2000 }),
        short: one({ cost: 15000 }),
        held: one({ cost: 11700 }),
        unsure: one({ cost: 8000, more: 0.05 }),
        costs: each({ month: 46 }),
        hope: each({ month: 100, hope: hope(161), loan: true }),
        little: each({ month: 46, hope: hope(30) }, { outgo: 442 }),
        only: each({ hope: hope(6) }),
        pence: each({ month: 99.6, hope: hope(160.6) }, { income: 540.4, outgo: 309.7 }),
        same: each({}),
        unknown: each({ month: 46 }, { income: 0 }),
        both: reckon(B, { cost: 8040, lent: 6000, month: 36, hope: hope(161) }).map(b => b.kind ?? b.name),
        fits: fits(abreast(names, 530, 13), names),
      };
    });
    const says = Object.fromEntries(Object.entries(sums).map(([k, b]) => [k, b?.say])),
      nets = k => sums[k].rows.map(r => r.net).join();
    ok('the whole line is what there is, and the loan', sums.loan.whole === 17782 && sums.loan.parts.length === 3);
    ok('what it takes comes out of its end', sums.loan.take.join() === '9742,17782');
    ok(
      'a loan that costs each month before it earns: three lines, each with what is left',
      nets('hope') === '73,-27,134' &&
        sums.hope.more === 61 &&
        sums.hope.rows.map(r => `${r.when}: ${r.why}`).join('; ') ===
          'Now: £540 in, £467 out; Until May 1907: The loan costs £100; From May 1907: It then brings in £161',
      JSON.stringify(sums.hope),
    );
    ok('what only costs has two', nets('costs') === '73,27' && sums.costs.rows[1].when === 'With this');
    ok('a hope may be too little', nets('little') === '-59,-105,-75' && sums.little.more === -16, nets('little'));
    ok('what costs nothing each month has the hope alone', nets('only') === '73,79' && sums.only.more === 6);
    ok(
      'the figures add up as they stand there, to the pound',
      sums.pence.rows[2].net - sums.pence.rows[0].net === sums.pence.more &&
        sums.pence.rows[0].net === 540 - 467 &&
        sums.pence.rows[1].net === 73 - 100,
      nets('pence'),
    );
    ok('where no month changes, or none is known yet, there is no line', !sums.same && !sums.unknown);
    ok('and it stands under our money', sums.both.join() === 'Our money,months', sums.both.join());
    for (const [k, s] of Object.entries({
      loan: 'This takes £8,040, and leaves £9,546',
      none: 'This takes £8,040, and leaves £3,546',
      large: 'This takes £2,000, and leaves £15,586',
      alone: 'This brings £2,000',
      short: 'This takes £15,000. We are £3,414 short',
      held: 'This takes £11,700. With what is promised we are £114 short',
      unsure: 'This takes £8,000, perhaps £400 more, and leaves £3,186 to £3,586',
    }))
      ok(`one line says it: ${k}`, says[k] === s, says[k]);
    ok('names that would run into each other are pushed apart', sums.fits);
    await press('[data-cab=never]');
    ok(
      'not to be asked again, with a limit',
      (await d.run(() => !!document.querySelector('.never input[data-upto]'))) === true,
    );
    await shot('never');
    const loans = () => d.run(() => game.world.econ.loans.filter(l => l.to === 'administration').length),
      had = await loans();
    await press('.minute .signline');
    await d.until(() => document.querySelector('#side').hidden, 8000);
    await calm();
    ok('signed, it is done', (await loans()) === had + 1 && (await D(D => D.done.at(-1).signed)) === true);
    ok(
      'and left to Finance from now on, up to a sum',
      (await D(D => D.of.finance.sets.borrow))?.upTo >= 2000,
      JSON.stringify(await D(D => D.of.finance.sets.borrow)),
    );
    await open(id('build'));
    await press('[data-cab=change]');
    ok(
      'changed: the ordinary sheet, filled in, and time still stands',
      await d.run(
        () =>
          game.desk.what === 'build' &&
          game.desk.q?.act === 'build' &&
          game.desk.q.args.kit === 'cottage' &&
          game.desk.reading,
      ),
    );
    await d.run(() => game.desk.close());
    await open(id('road'));
    await press('[data-cab=refuse]');
    await d.until(() => document.querySelector('#side').hidden, 8000);
    ok(
      'refused, it is gone',
      !(await D(D => D.proposals.some(p => p.act === 'road'))) && (await D(D => 'road:marrable-gant' in D.ours)),
    );

    await open(id('project'));
    await press('.steps li:nth-child(1) [data-cab=leave]');
    await press('.steps li:nth-child(3) [data-cab=leave]');
    const owed = await loans();
    await press('.minute .signline');
    await d.until(() => document.querySelector('#side').hidden, 8000);
    await calm();
    ok(
      'a changed project is signed as it is now, and the record says so',
      (await loans()) === owed &&
        (await D(D => D.done.at(-1).changed === true && D.done.at(-1).args.steps.length === 1)) &&
        (await open('done:planning'), /Changed by us, and signed/.test(await text('.daybook'))),
    );
    await d.run(() => {
      game.desk.close();
      game.desk.notice(''); // what it comes to lies over the next sheet for some seconds
    });

    // ---- Small matters of one department, in one clip
    await d.run(async () => {
      const T = await import('./cabinet/test-trial.mjs');
      game.world.departments.proposals = [];
      window.laid = T.small(game.world);
      game.desk.changed(true);
    });
    await beside();
    ok(
      'three small matters are one paper beside it',
      /Three small matters/.test(await text('#press .ask.paper')),
      (await text('#press .answers')) + JSON.stringify(await d.run(() => window.laid)),
    );
    await press('#press .ask.paper button');
    ok(
      'what has lapsed before says so',
      (await d.run(() => document.querySelectorAll('.matters .again').length)) === 1,
    );
    ok(
      'all their places are on the map at once, with the same numbers',
      (await free()) &&
        (await d.run(() => [...document.querySelectorAll('.matters .no')].map(e => e.textContent).join())) === '1,2,3',
    );
    await press('.matters li:nth-child(3) .tickline');
    await shot('clip');
    const sites = () => d.run(() => game.world.econ.sites.filter(s => s.payer === 'administration').length),
      begun = await sites();
    await press('.minute .signline');
    await d.until(() => document.querySelector('#side').hidden, 8000);
    await calm();
    ok(
      'one signature for two of them, and the third waits',
      (await sites()) === begun + 2 && (await D(D => D.proposals.map(p => p.act).join())) === 'buyLand',
      `${begun}, ${await sites()}, ${await D(D => D.proposals.map(p => p.act).join())}`,
    );
    await d.run(() => {
      game.world.departments.proposals[0].again = game.world.t - 2;
      game.desk.changed(true);
    });
    await beside();
    ok(
      'brought again, it is not new',
      /Again/.test(await text('#press .ask.paper')) && !/New/.test(await text('#press .ask.paper')),
    );
    await d.run(() => game.news.away());

    // ---- A directive for one department
    await open('works');
    await press('.set5 [data-cab=aiming]');
    await press('.set5 .opts [data-aim=steady]');
    await press('.set5 [data-cab=decisions]');
    ok(
      'one department can have a directive of its own',
      (await D(D => D.of.works.brief?.aim)) === 'steady' &&
        (await D(D => D.brief)) == null &&
        /Hold steady, for Works alone/.test(await text('.aim5')),
      await text('.aim5'),
    );
    await press('.set5 [data-cab=aiming]');
    await press('.set5 .opts [data-aim=""]');
    ok('or go by the one for all', (await D(D => D.of.works.brief)) == null);

    // ---- An empty chair. Only where there is a Chief of Staff who knows how one is filled
    if (await d.run(async () => (await import('../core/door.mjs')).can().some(a => a.name === 'appoint'))) {
      const head = () => D(D => D.of.works.head?.id ?? null),
        had = await head();
      await open('works');
      await press('.openfile [data-cab=dismiss]');
      ok('dismissing asks first', (await head()) === had && /Dismiss for £/.test(await text('.parting')));
      await press('.parting .signline');
      await d.until(() => !!document.querySelector('.files5'), 8000);
      await calm();
      const who = await d.run(() =>
        [...document.querySelectorAll('.files5 [data-cab=appoint]')].map(b => b.dataset.who),
      );
      ok(
        'the chair is empty, and two to four could have it',
        (await head()) === null && who.length > 1 && who.length < 5,
        who.join(),
      );
      ok(
        'their files say that what they can do is an estimate, and whose',
        /estimates by the Chief of Staff, a fair judge/.test(await text('.sill .guess')) &&
          (await d.run(() =>
            [...document.querySelectorAll('.files5 .dossier')].every(
              e =>
                /Abilities, estimated.*Traits/.test(e.textContent.replace(/\s+/g, ' ')) &&
                e.querySelector('.steps5.rough'),
            ),
          )),
        await text('.sill'),
      );
      ok(
        'and can be signed above the desk',
        await d.run(() => {
          // The dials stand up over the desk's edge, 117 px from the foot of the smallest window
          return [...document.querySelectorAll('.files5 .signline span')].every(
            e => e.getBoundingClientRect().bottom < innerHeight - 117,
          );
        }),
      );
      await shot('chair');
      await press(`.files5 [data-cab=person][data-who="${who[1]}"]`);
      ok(
        'the whole file of one of them, with their history',
        /Post.*if appointed.*estimates.*History/.test(await text('.personal .dossier')),
        await text('.personal .dossier'),
      );
      await press('.personal [data-cab=chair]');
      await open('works');
      await shot('empty');
      await open('');
      await shot('none');
      await press('.folder[data-dept=works] .empty');
      ok('the drawer leads there as well', await d.run(() => !!document.querySelector('.files5')));
      await press(`.files5 [data-cab=appoint][data-who="${who[1]}"]`);
      await d.until(() => !!document.querySelector('.chest'), 8000);
      await calm();
      ok('signed, they sit there', (await head()) === who[1], await head());
    }

    // ---- More departments than four, as mods may bring them
    await d.run(async () => {
      await (await import('./cabinet/test-trial.mjs')).others(game.world, 3);
      game.desk.changed(true);
    });
    await open('');
    ok(
      'seven folders have room, a line on each',
      (await d.run(() => document.querySelectorAll('.folder.tight').length)) === 7 && !(await clear()).length,
      (await clear()).join(),
    );
    await shot('seven');
    await open('harbour');
    ok('and one that nobody knows has its page', /Harbour Board.*Decisions/.test(await text('.account')));
    await d.run(() => game.desk.close());

    // ---- Who looks after this, on the sheets there are
    await d.run(() => {
      game.desk.open('money');
      game.desk.press({ dataset: { press: 'rates' } });
    });
    await calm();
    ok('the rates say whose they are', /Finance/.test(await text('#side .who')));
    await shot('sheet');
    await d.run(async () => {
      const { act } = await import('../core/door.mjs');
      act(game.world, 'rates', { rate: (game.world.econ.rates || 0) + 0.02 });
      game.desk.paperwork(true);
    });
    await calm();
    ok(
      'what we have set ourselves is ours for a year',
      /Ours until October 1906/.test(await text('#side .who')),
      await text('#side .who'),
    );
    await press('#side .who [data-cab=handback]');
    ok('unless it is handed back', !(await D(D => 'rates' in D.ours)));
    await press('#side .who [data-set=hand]');
    ok(
      'and it is changed there',
      (await D(D => D.of.finance.sets.rates)) === 'hand' && (await d.run(() => game.desk.q?.act)) === 'rates',
    );
    for (const [tab, act] of [
      ['homes', 'build'],
      ['streets', 'layOut'],
      ['roads', 'road'],
    ]) {
      await d.run(tab => {
        if (game.desk.what !== 'build') game.desk.open('build');
        game.desk.press({ dataset: { tab } });
      }, tab);
      ok(
        `building has the line, ${tab}`,
        (await d.run(() => document.querySelector('#side .who')?.dataset.who)) === act,
      );
    }
    await d.run(() => (game.desk.close(), game.desk.open('offers', game.letters(game.world)[0].id)));
    await calm();
    ok('and a letter', (await d.run(() => !!document.querySelector('#offers .whoslip .who'))) === true);
    await press('#offers .whoslip [data-set=run]');
    ok('where it can be changed too', (await D(D => D.of.planning.sets.send)) === 'run');
    await d.run(async () => {
      const { act } = await import('../core/door.mjs');
      for (const a of ['send', 'decline', 'leave']) act(game.world, 'leaveTo', { dept: 'planning', act: a, set: null });
      game.desk.close();
    });

    // ---- The record, of one and of all
    await open('planning');
    await press('.record [data-cab=earlier]');
    ok('everything earlier is behind one press', /Record: Economic Planning/.test(await text('.daybook h2')));
    await open('done');
    const E = [],
      earlier = () =>
        d.run(() => [...document.querySelectorAll('.turns .do')].find(b => b.textContent === 'Earlier')?.dataset.leaf);
    await shot('done');
    // Leaf after leaf, until the one with a road on it has been pressed
    for (;;) {
      const L = await d.run(() =>
        [...document.querySelectorAll('.entry')].map(e => [
          e.querySelector('time').textContent,
          e.dataset.go,
          e.textContent,
        ]),
      );
      E.push(...L);
      const leaf = await earlier();
      if (!leaf) break;
      await press(`.turns [data-leaf="${leaf}"]`);
    }
    ok(
      'the newest stands first, each with its reason, on as many leaves as it takes',
      E.length === (await D(D => D.done.length)) && E.every(e => e[2].length > 40),
      `${E.length}, ${JSON.stringify(E[0])}`,
    );
    const go = E.findLast(e => /^road:/.test(e[1]))?.[1];
    await press(`.entry[data-go="${go}"]`);
    ok('a line leads to its place', (await d.run(() => game.sel?.road)) === go?.slice(5), go);
    await d.run(() => game.desk.select(null));

    // ---- The plans on the map
    await d.run(async () => {
      const T = await import('./cabinet/test-trial.mjs');
      game.world.departments.ours = {};
      T.lay(game.world);
      T.small(game.world);
      game.desk.changed(true);
      game.cam.toMap(5500, 4100, game.cam.fit());
    });
    await d.move(640, 20);
    await calm();
    const I = await d.run(async () => (await import('./cabinet/plans.mjs')).intends(game.world).map(i => i.label));
    ok('what is planned is on the map', I.length >= 5, I.join(', '));
    ok('the key says what the colours mean', /Waits for you.*Intended/.test(await text('#plankey')));
    const hidden = () =>
      d.run(async () => {
        const { colours } = await import('./cabinet/plans.mjs'),
          L = colours().labels,
          meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3],
          names = game.map.boxes.map(([, x, y, w, h]) => [x + 10, y + 4, x + w - 10, y + h - 4]);
        return [L.length, L.flatMap((a, i) => [...names, ...L.slice(0, i)].filter(b => meet(a, b))).length];
      });
    for (const [n, x, y, ppm] of [
      ['from far off', 5500, 4100, 0],
      ['over a town', 1900, 6700, 0.6],
      ['and between', 5500, 4100, 0.16],
    ]) {
      await d.run((x, y, ppm) => game.cam.toMap(x, y, ppm || game.cam.fit()), x, y, ppm);
      await calm();
      const [many, hit] = await hidden();
      ok(`no label covers a town's name or another label, ${n}`, many > 0 && !hit, `${many} labels, ${hit} hidden`);
      if (!ppm) await shot('map');
    }
    // Put off and on again, in the corner and under the layers
    const plans = () =>
        d.run(async () => ({
          on: [...document.querySelectorAll('#plankey, #layers [role=switch]')].map(e => e.ariaChecked).join(),
          drawn: (await import('./cabinet/plans.mjs')).colours().boxes.length,
          kept: localStorage.getItem('anothersim.plans'),
          says: game.desk.jobTip({ road: 'marrable-gant' }),
        })),
      shown = await plans();
    await press('#plankey');
    const off = await plans();
    ok(
      'pressed, the key takes the plans off the map, and every word of them',
      shown.on === 'true,true' && shown.drawn > 0 && off.on === 'false,false' && !off.drawn && !/Waits/.test(off.says),
      JSON.stringify([shown, off]),
    );
    ok('the browser keeps it, and the key stays where it is', off.kept === 'no' && !!(await mid('#plankey')));
    await open(await D(D => D.proposals.find(p => p.act === 'road').id));
    ok(
      'an open paper still shows its own place',
      (await free()) && (await d.run(async () => (await import('./cabinet/plans.mjs')).colours().red)),
    );
    await d.run(() => game.desk.close());
    await calm();
    await d.run(() => document.querySelector('#layers [role=switch]').focus());
    await d.key('Enter');
    await calm();
    const again = await plans();
    ok(
      'by keyboard, under the layers, they come back',
      again.on === 'true,true' && again.drawn > 0 && again.kept === 'yes' && !!again.says,
      JSON.stringify(again),
    );
    await d.run(() => document.activeElement?.blur());
    const red = await d.run(async () => {
      const { colours } = await import('./cabinet/plans.mjs'),
        { boxes } = colours(),
        id = game.world.departments.proposals.find(p => p.act === 'road').id,
        b = boxes.findLast(b => b[0] === id);
      return [(b[1] + b[3]) / 2, (b[2] + b[4]) / 2 + document.querySelector('#stage').getBoundingClientRect().top];
    });
    await d.click(...red);
    await calm();
    ok('a red label leads to its paper', await d.run(() => game.desk.cabinet.proposal?.act === 'road'));
    await d.run(() => game.desk.close());
    await calm();
    await t.noProblems();
  },
};
await alone(import.meta, test);
