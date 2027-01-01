// The departments on the page: the drawer and the Directive, each folder, a personnel file, who could be had for a
// chair, a proposal signed, changed and refused, a project with an objection, the line on every sheet of who looks
// after
// it, the record, and the pencil on the map. By mouse and by keyboard. What the departments propose here is made up
// (cabinet/test-trial.mjs).
//   node tools/test.mjs cabinet
//   PICTURES=1 node page/test-cabinet.mjs [w h dpr] [look] [real] [plain] [more=3] [names]      look: pictures of every
//   sheet,
//   or
//   of those named, and nothing else. real: what the departments did by themselves. plain: without the desk. more: so
//   many besides the four
import { alone } from '../tools/test/kit.mjs';
const mine = process.argv[1] === import.meta.filename ? process.argv.slice(2) : [],
  [w = 1280, h = 720, dpr = 1] = mine.filter(a => /^\d/.test(a)).map(Number),
  ground = mine.includes('ground'), // the pencil over the town itself: this one needs the graphics card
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
      text = q => d.run(q => document.querySelector(q)?.textContent.replace(/\s+/g, ' ').trim() ?? '', q);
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
        w.departments.of.works.staff = 7;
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

    // ---- The pile, and the clock
    ok(
      'one asks for attention, and the rest lie under it',
      /3 more/.test(await text('#news .minuted')),
      await text('#news .minuted'),
    );
    await d.run(() => document.querySelector('#clock [data-speed="1"]').click());
    await press('#news .minuted button');
    ok(
      'opened from the pile, time stands still',
      await d.run(() => !!document.querySelector('#side .minute') && game.speed === 0),
    );
    await shot('proposal');
    await d.key('Escape');
    await calm();
    ok('put away, it goes on', await d.run(() => document.querySelector('#side').hidden && game.speed === 1));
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
    await shot('project');
    await open(id('borrow'));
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

    // ---- Small matters of one department, in one clip
    await d.run(async () => {
      const T = await import('./cabinet/test-trial.mjs');
      game.world.departments.proposals = [];
      window.laid = T.small(game.world);
      game.desk.changed(true);
    });
    await calm();
    ok(
      'three small matters are one paper in the pile',
      /Three small matters/.test(await text('#news .minuted')) && !/more/.test(await text('#news .minuted')),
      (await text('#news .minuted')) + JSON.stringify(await d.run(() => window.laid)),
    );
    await press('#news .minuted button');
    ok(
      'what has lapsed before says so',
      (await d.run(() => document.querySelectorAll('.matters .again').length)) === 1,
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
    await calm();
    ok(
      'brought again, it is not new',
      /Again/.test(await text('#news .minuted')) && !/New/.test(await text('#news .minuted')),
    );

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

    // ---- In pencil
    await d.run(() => game.cam.toMap(5500, 4100, game.cam.fit()));
    await calm();
    const I = await d.run(async () => (await import('./cabinet/plans.mjs')).intends(game.world).map(i => i.name));
    ok('what is intended is on the map', I.length >= 3, I.join(', '));
    await shot('map');
    await t.noProblems();
  },
};
await alone(import.meta, test);
