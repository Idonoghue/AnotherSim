// What a browser test is written with. A test is a file that exports
//   test = { page: 'go=marrable', flat: true, w, h, dpr, run: async t => { ... } }
// page: where it begins. flat: it needs no 3D picture, so Chrome is started without one, the page says "Map only" as it
// does for a player whose browser has none, and nothing of it touches the graphics card.
// t: { d (page/drive.mjs), ok, open, calm, still, rest, look, months, judge, problems, server, flat }
// One Chrome and one server serve many tests. Each begins in a page and a storage of its own and with an empty shelf of
// saved games: as clean as a browser nobody has used.
// OF=<another prototype folder> plays that one's game. WHY=1 says at the end what was waited for.
//   node page/test-letters.mjs     runs one by itself, without the lock of the card: tools/test.mjs is the usual way
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { drive, nap, spent, OUT } from '../../page/drive.mjs';
import { INSIDE } from './inside.mjs';
import { others, TOO_BUSY } from './load.mjs';
// OF: another copy of experiments/prototype whose game is played, with the tests of this one
const PROTO = path.resolve(process.env.OF || path.join(import.meta.dirname, '..', '..'));
const FLAT = ['--disable-gpu', '--disable-3d-apis'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// In the page: until no new picture has been drawn for `calm` milliseconds, nor anything come from the country, and
// nothing is waiting. For a pause, in which nothing moves by itself
export const REST = async (calm, most) => {
  const from = performance.now(),
    at = () => game.view.stats.frame + ':' + (game.view.sites.get(game.view.here)?.town?.distant?.length ?? 0);
  for (let last = '', since = from; performance.now() - from < most; await new Promise(r => setTimeout(r, 50))) {
    const now = at();
    if (now !== last || game.view.busy) {
      last = now;
      since = performance.now();
    }
    if (performance.now() - since > calm) return ((performance.now() - from) / 1000).toFixed(1) + ' s';
  }
  return '';
};

// ---- The server, on a port nobody else has
class Server {
  constructor(shelf) {
    this.shelf = shelf;
    this.saves = path.join(OUT, 'saves-trial-' + shelf);
    this.port = 2200 + Math.floor(Math.random() * 6000);
  }
  // more: what else to tell it, as ['--mods', folder]
  async start(more = []) {
    const p = (this.p = spawn(
      process.execPath,
      [path.join(PROTO, 'page', 'serve.mjs'), '--trial=' + this.shelf, '--keep', '--port', String(this.port), ...more],
      { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true },
    ));
    this.port = await new Promise((yes, no) => {
      let t = '';
      p.stdout.on('data', d => {
        t += d;
        const m = t.match(/127\.0\.0\.1:(\d+)/);
        if (m) yes(+m[1]);
      });
      p.on('exit', () => no(Error('the server stopped: ' + t)));
    });
  }
  // As if somebody had pulled the plug
  async kill() {
    if (!this.p || this.p.exitCode != null || this.p.signalCode) return;
    const gone = new Promise(r => this.p.once('exit', r));
    this.p.kill('SIGKILL');
    await gone;
  }
  empty() {
    fs.rmSync(this.saves, { recursive: true, force: true });
  }
}

// WHY=1: how long each kind of call took
const CALLS = {};
const timed = d =>
  Object.fromEntries(
    Object.entries(d).map(([k, f]) => [
      k,
      typeof f !== 'function'
        ? f
        : async (...a) => {
            const t = performance.now();
            try {
              return await f(...a);
            } finally {
              const key = k === 'run' ? 'run ' + String(a[0]).replace(/\s+/g, ' ').slice(0, 70) : k;
              CALLS[key] = (CALLS[key] || 0) + performance.now() - t;
            }
          },
    ]),
  );

export class Stage {
  constructor({ flat, shelf }) {
    this.flat = !!flat;
    this.server = new Server(shelf);
  }
  async begin() {
    for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1)); // and so through here:
    process.on('exit', () => {
      this.server.p?.kill('SIGKILL');
      this.server.empty();
    });
    this.server.empty();
    [this.d] = await Promise.all([
      drive('about:blank', { quiet: true, limit: 1e6, flags: this.flat ? FLAT : [] }),
      this.server.start(),
    ]);
  }
  async end() {
    await this.d.close();
    await this.server.kill();
    this.server.empty();
  }
  // Plays one test and says what came of it: { faults: [...], unjudged: [...], ms: { load, nap, work } }
  async play(name, test) {
    const { server, flat } = this,
      d = process.env.WHY ? timed(this.d) : this.d,
      { w = 1280, h = 720, dpr = 1 } = test,
      faults = [],
      unjudged = [],
      from = Date.now(),
      napped = spent.nap;
    let load = 0,
      since = from;
    // A limit is for what never comes. While others keep the machine busy it is four times as long
    const patient = async (ms, f) => {
      const busy = others();
      for (let i = 1; ; i++)
        try {
          return await f(ms);
        } catch (e) {
          const n = busy();
          if (!/wait/.test(e.message) || n <= TOO_BUSY || i > 3)
            throw Error(e.message + (n > TOO_BUSY ? `, while others had ${n} % of the machine` : ''));
        }
    };
    // While a page is being left there is nobody to ask
    const until = (f, ms, ...a) =>
      d.until(f, ms, ...a).catch(e => {
        if (!/context|navigat|Inspected target/i.test(e.message)) throw e;
        return sleep(100).then(() => until(f, ms, ...a));
      });
    const t = {
      flat,
      server,
      nap,
      photo: d.shot, // for a test that compares two
      d: {
        ...d,
        // Pictures for somebody to look at, which no test compares: only when asked for, with PICTURES=1
        shot: async n => (process.env.PICTURES ? d.shot(n) : null),
        until: (f, ms = 60000, ...a) => patient(ms, ms => until(f, ms, ...a)),
      },
      get url() {
        return `http://127.0.0.1:${server.port}/`;
      },
      ok(what, yes, more = '') {
        more = typeof more === 'string' ? more : JSON.stringify(more);
        if (!yes) faults.push(`${what}${more ? ': ' + more : ''}`);
        const s = (Date.now() - since) / 1000;
        since = Date.now();
        console.log(yes ? 'ok   ' : 'WRONG', what, more, s > 1 ? `[${s.toFixed(1)} s]` : ''); // since the one before
        return !!yes;
      },
      calm: ms => patient(ms || 20000, ms => d.run(ms => T.calm(ms), ms)),
      rest: ms => patient(ms || 60000, ms => d.run(ms => T.rest(ms), ms)),
      still: ms => patient(ms || 60000, ms => d.run(ms => T.still(ms), ms)),
      // Looks at a spot in 3D and waits for the picture, though not for ever: while time runs it is never quite done
      look: (o, most = 9000) =>
        d.run(
          async (o, most) => {
            const v = game.view;
            if (o.place && o.place !== v.here) {
              await v.show(o.place);
              game.place = o.place;
            }
            v.look(o);
            game.cam.toPlace?.(v, v.look());
            v.wake();
            await new Promise(r => setTimeout(r, 300));
            await T.drawn(most).catch(() => {});
          },
          o,
          most,
        ),
      months: n => d.run(n => T.months(n), n),
      // Goes to a page and waits until the game stands there: in 3D, or over the map if there is none
      async open(q = test.page, { there = true } = {}) {
        const at = Date.now();
        await d.ask('Page.navigate', { url: t.url + (q ? '?' + q : '') });
        if (there) {
          await t.d.until(
            flat => window.game?.ready && (flat ? !!game.noView : game.cam.mode === '3d') && !!game.offers,
            120000,
            flat,
          );
          if (flat) {
            await d.run(() => {
              game.problems.length = 0; // that there is no 3D is why we are here
              document.querySelector('#notice').hidden = true;
            });
            d.log.length = 0;
          }
        }
        load += Date.now() - at;
      },
      problems: () => d.run(() => game.problems),
      async noProblems(but = /^$/) {
        const P = (await t.problems()).filter(p => !but.test(p));
        t.ok('no problems on the page', !P.length, JSON.stringify(P).slice(0, 600));
      },
      // The game as it was played on this page is saved and played again in Node, from its seed and the list of what
      // was done: it has to be the same world, or the page has changed something without going through the door.
      // A test that has put something into the world itself can't ask this
      async replays() {
        const text = await d.run(async () => (await import('/experiments/prototype/core/save.mjs')).write(game.world)),
          file = path.join(OUT, `replay-${process.pid}.json`);
        fs.writeFileSync(file, text);
        const r = spawnSync(process.execPath, [path.join(PROTO, 'tools', 'replay.mjs'), file], { encoding: 'utf8' });
        if (!r.status) fs.rmSync(file);
        t.ok(
          'played again in Node it is the same game',
          !r.status,
          r.status ? (r.stdout + r.stderr).slice(0, 1500) : r.stdout.split('\n')[0],
        );
      },
      others,
      // For something long that can't be tried again: n is what others() said of the time it took
      ifQuiet(what, yes, more, n) {
        if (yes || n <= TOO_BUSY) return t.ok(what, yes, more);
        unjudged.push(`${what}: not judged, load ${n} %`);
        console.log('-----', what, `not judged, load ${n} %;`, more);
      },
      // A time, or how smoothly something goes. f measures and gives { yes, more }. Three tries, for a machine has
      // hiccups and a slow game is slow every time; and none that counts while others keep the machine busy
      async judge(what, f) {
        let r,
          n = 0,
          bad = 0;
        for (let i = 0; i < 6 && bad < 3; i++) {
          if (i) await sleep(n > TOO_BUSY ? 2500 : 300);
          const busy = others();
          r = await f();
          n = busy();
          if (r.yes) return t.ok(what, true, r.more);
          if (n <= TOO_BUSY) bad++;
          console.log(`      ${what}: ${r.more}, with ${n} % of the machine taken by others`);
        }
        if (bad >= 3) return t.ok(what, false, r.more);
        unjudged.push(`${what}: not judged, load ${n} %`);
        console.log('-----', what, `not judged, load ${n} %;`, r.more);
      },
    };
    try {
      await d.fresh({ w, h, dpr, first: `(${INSIDE})()` });
      // The page before saved its game as it was left. That has to be over, and gone
      do server.empty();
      while ((await (await fetch(`http://127.0.0.1:${server.port}/saves`)).json()).length);
      if (flat) {
        // Not in 3D, where the picture reckons with the same watch how much work a frame has room for.
        // The page's frames say that ten times as much time has gone by: sheets glide in, the camera flies and the
        // days pass as they do for a player, only sooner. No test without 3D judges how fast any of it goes, nor does
        // one that calls itself brisk
        await d.ask('Animation.enable');
        await d.ask('Animation.setPlaybackRate', { playbackRate: 10 });
      }
      if (test.page) await t.open();
      await test.run(t);
      if (process.env.WHY)
        console.log(
          await d.run(() =>
            Object.entries(T.why)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 12)
              .map(([k, v]) => Math.round(v) + ' ms ' + k)
              .join('\n'),
          ),
        );
    } catch (e) {
      faults.push(e.message.split('\n').slice(0, 2).join(' '));
      console.log('WRONG stopped:', e.stack);
      await d.shot(name + '-error').catch(() => {});
      console.log(String(await d.run(() => JSON.stringify(window.game?.problems)).catch(() => '')).slice(0, 2500));
      console.log(d.log.slice(-8).join('\n').slice(0, 2500));
    }
    await d.ask('Page.navigate', { url: 'about:blank' }).catch(() => {}); // nothing goes on being drawn
    const ms = Date.now() - from;
    return { faults, unjudged, ms: { load, nap: spent.nap - napped, work: ms - load - (spent.nap - napped), all: ms } };
  }
}

// A test's file run by itself
export async function alone(meta, test) {
  if (path.resolve(process.argv[1] || '') !== meta.filename) return;
  const s = new Stage({ flat: test.flat, shelf: 'alone-' + process.pid });
  await s.begin();
  const { faults, unjudged, ms } = await s.play(path.basename(meta.filename, '.mjs'), test);
  await s.end();
  for (const u of unjudged) console.log(u);
  if (process.env.WHY)
    for (const [k, v] of Object.entries(CALLS)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12))
      console.log(Math.round(v) + ' ms in ' + k);
  console.log(faults.length ? `${faults.length} wrong` : 'all good', JSON.stringify(ms));
  process.exit(faults.length ? 1 : 0);
}
