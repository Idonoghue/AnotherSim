// What a test's page is given before anything of the game runs in it: an ear for what is still going on, so that a
// test can wait for a thing and not for a time. Players never meet it. It changes nothing: the page's own setTimeout
// and
// fetch do what they did, and are only counted.
//   T.calm(ms)      until the sheets lie, nothing glides, no short timer runs and nothing is being fetched
//   T.still(ms)     the same, and the 3D picture shows what the record says: nothing queued, no ground being painted
//   T.rest(ms)      the same, and nothing at all is to come: the next light, the country round about
//   T.ticks(ms, n)  what the page does every ms, n times over, now
//   T.on(ms)        the page's watch put on by so much
//   T.months(n)     the page's own months, one a frame, and not a sleep through them
// Each says in its error what didn't come.
export const INSIDE = () => {
  const later = window.setTimeout.bind(window),
    drop = window.clearTimeout.bind(window),
    get = window.fetch.bind(window),
    due = new Map(), // the page's timers of up to 1.3 s: what is about to happen
    asked = new Set();
  window.setTimeout = (f, ms = 0, ...a) => {
    if (typeof f !== 'function' || ms > 1300) return later(f, ms, ...a);
    const by = Error().stack.split('\n')[2] || '';
    // Sheets nobody has asked for yet, and the look every so often whether the server is back
    if (/\bahead\b|start\/link\.mjs/.test(by)) return later(f, ms, ...a);
    const id = later(() => {
      due.delete(id);
      f(...a);
    }, ms);
    due.set(id, { ms, at: by.trim().split('/').at(-1) });
    return id;
  };
  window.clearTimeout = id => {
    due.delete(id);
    drop(id);
  };
  // What the page does every so often, such as counting how long a notice has been looked at: T.ticks(400, 24) does it
  // 24 times now
  const every = window.setInterval.bind(window),
    often = new Map();
  window.setInterval = (f, ms, ...a) => {
    often.set(ms, [...(often.get(ms) || []), () => f(...a)]);
    return every(f, ms, ...a);
  };
  // The page's watch, which T.on(ms) can put on: for what happens only after so many seconds
  const watch = performance.now.bind(performance);
  let ahead = 0;
  performance.now = () => watch() + ahead;
  window.fetch = async (u, o) => {
    const name = String(u.url || u);
    if (name !== '/state') asked.add(name); // that one is asked every five seconds for ever
    try {
      return await get(u, o);
    } finally {
      asked.delete(name);
    }
  };
  const frame = () => new Promise(requestAnimationFrame),
    seen = e => e.offsetWidth > 0 && !e.closest('.ahead, [hidden]');
  // What is still going on with the sheets and the camera, in words, or ''
  const sheets = () => {
    for (const { ms, at } of due.values()) return `a timer of ${ms} ms (${at})`;
    for (const u of asked) return `an answer to ${u}`;
    for (const a of document.getAnimations())
      if (a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)) {
        const e = a.effect.target;
        return `the movement of ${e?.id || e?.className || e?.tagName} (${a.transitionProperty || a.animationName})`;
      }
    for (const e of document.querySelectorAll('[data-paper]'))
      if ((e.dataset.want || '') !== (e.dataset.laid || e.dataset.want || '') || (e.dataset.want && !e.dataset.laid)) {
        if (seen(e)) return `the paper of ${e.dataset.paper}`;
      } else if (e.dataset.wantInk && e.dataset.wantInk !== e.dataset.written && seen(e))
        return `the words of ${e.dataset.paper}`;
    const c = window.game?.cam;
    if (!c) return '';
    const now = c.mode === '3d' ? c.view?.cam.ppm : c.ppm;
    if (c.glide || c.push.some(v => v) || Math.abs(Math.log(c.want.ppm / now)) > 0.002) return 'the camera';
    if (c.mode === '3d' && Math.abs(c.want.turn - c.view.cam.turn) > 0.001) return 'the camera, still turning';
    if (c.mode === 'map' && game.map?.lacks && !game.map.failed) return 'the map';
    return '';
  };
  const picture = () => {
    const v = window.game?.view;
    if (!v || game.cam.mode !== '3d') return '';
    const s = v.sites.get(v.here);
    if (v.busy) return `the picture's queue (${s?.queue.size} buildings, ${v.stats.did || 'light'})`;
    if (v.stage.painting) return 'the painting of the ground';
    return '';
  };
  const coming = () => {
    const v = window.game?.view;
    if (!v || game.cam.mode !== '3d') return '';
    const s = v.sites.get(v.here),
      c = v.gpu.country;
    if (s?.next) return 'the next light';
    if (c?.coming || c?.jobs.length || c?.stale) return 'the country round about';
    return '';
  };
  const wait = async (what, most, calm) => {
    const from = performance.now();
    for (let n = 0, why, at = from; n < calm;) {
      await frame();
      why = what();
      const now = performance.now(),
        key = why.replace(/[\d.]+/g, '#') || 'nothing any more';
      T.why[key] = (T.why[key] || 0) + now - at;
      at = now;
      n = why ? 0 : n + 1;
      if (why && performance.now() - from > most)
        throw Error(`after ${Math.round(most / 1000)} s the page was still waiting for ${why}`);
    }
    return Math.round(performance.now() - from);
  };
  window.T = {
    sheets,
    picture,
    why: {}, // milliseconds spent waiting, by what for
    on: ms => {
      ahead += ms;
    },
    ticks: (ms, n) => {
      for (let i = 0; i < n; i++) for (const f of often.get(ms) || []) f();
    },
    calm: (most = 20000) => wait(sheets, most, 2),
    still: (most = 60000) => wait(() => sheets() || picture(), most, 6),
    rest: (most = 60000) => wait(() => sheets() || picture() || coming(), most, 20),
    drawn: (most = 9000) => wait(picture, most, 6),
    // The page's clock put on to the end of its month. The month itself is the page's own. In 3D the picture gets up to
    // a
    // quarter of a second to take each one in: a fifth of what it has when months fly
    async months(n) {
      const w = game.world,
        to = w.t + n,
        was = game.speed,
        from = performance.now();
      game.speed ||= 3;
      while (w.t < to) {
        // A telegram has stopped the clock: it is read, and time goes on
        if (!game.speed) {
          game.news?.paced(3);
          game.speed = was || 3;
        }
        game.part = 1;
        await frame();
        if (game.cam.mode === '3d')
          for (const t = performance.now(); picture() && performance.now() - t < 250;) await frame();
        if (performance.now() - from > 20000 + n * 2000) throw Error(`the month did not turn: still ${w.t}, not ${to}`);
      }
      game.speed = was;
      game.part = 0;
      return w.t;
    },
  };
};
