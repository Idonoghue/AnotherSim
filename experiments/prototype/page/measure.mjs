// Measures the live view, always the same way, so that two days or two machines can be compared.   node ../gpu.mjs node
// page/measure.mjs <what> [options]
//   card                 what the browser draws with, and what it can do
//   frames               milliseconds a frame: every place, zoom, month and size, still and moving
//   passes               where a frame's time goes on the graphics card, pass by pass
//   months               gaps between frames while months fly past
//   start                first start and the walk between places
//   pan                  a frame of a steady pan of 2000 pixels at 1920 x 1080, drawn whole (`whole`) and with the
//   picture kept (`kept`): the card's own time, and the whole frame until the card has finished. Needs no --sizes: the
//   last one counts
//                        A second table says what the kinds of kept frames cost, to find out what makes the slow ones.
//                        --views marrable:12,marrable:5,...  --ways whole,kept,band=9/areas=3  (numbers of
//                        view/keep.mjs, joined by /)  --day 1 (the sun goes round, from the time --hour; 0, as here if
//                        nothing is said, holds it)  --step 8,5 (pixels a frame)  --frames 250  --dpr 1.5
//   same                 how far the last frame of a pan is from the same view drawn whole and settled, block by block
//   of 16 x 16, both ways. --shots writes the worst block enlarged into out/same-<name>/, --full the whole pictures
//   too. --each 2 (directions a view)  --hours 12,sunset  --step .4,.2  --scale .6 (the size the picture is drawn at)
//   Each step of a view has --most 120 seconds. If it takes longer, the run says where it stood, prints what it has and
//   ends, or it would keep the graphics card from everybody else.
//   shots                pictures of fixed views, for comparing before and after (into out/<name>/)
// Options: --places marrable,holm,stennet (farm: the biggest one in the open country)  --ppm 12,5,1.4  --months
// 5.5,11.5  --sizes 1280x720,1920x1080  --rounds 3  --hour 11.5  --name before  --query keep=0 (added to the page's
// address)  --profile 1904-large (begins in that region: packs/base-1904/scenarios.mjs)  --headed  --flags "--a --b"
// How: `still` is a frame that waits for the card to finish, at full render scale. `moving` is the same with the camera
// sliding, so that new ground and light are included.
// With --rounds 3 everything is measured three times, each round in another order, and the median is given with the
// lowest and highest. One round of one place takes about a minute.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { drive, nap, OUT } from './drive.mjs';
const [what = 'frames', ...rest] = process.argv.slice(2),
  opt = (k, or) => {
    const i = rest.indexOf('--' + k);
    return i < 0 ? or : rest[i + 1];
  },
  list = (k, or) => String(opt(k, or)).split(',');
const PORT = +opt('port', 1988),
  PLACES = list('places', 'marrable,holm,stennet'),
  PPM = list('ppm', '12,5,1.4').map(Number),
  MONTHS = list('months', '5.5,11.5').map(Number),
  SIZES = list('sizes', '1280x720,1920x1080').map(s => s.split('x').map(Number)),
  ROUNDS = +opt('rounds', 1),
  NAME = opt('name', 'now'),
  HOUR = +opt('hour', 11.5),
  PROFILE = opt('profile', '');
// --of: another prototype folder, to compare with
const OF = path.resolve(opt('of', path.join(import.meta.dirname, '..')));
const srv = spawn(
  process.execPath,
  [
    path.join(OF, 'page', 'serve.mjs'),
    '--trial',
    '--port',
    String(PORT),
    ...(rest.includes('--fresh') ? [] : ['--keep']),
  ],
  { stdio: ['ignore', 'pipe', 'inherit'] },
);
const GOT = await new Promise((yes, no) => {
  let t = '';
  srv.stdout.on('data', d => {
    t += d;
    const m = t.match(/127\.0\.0\.1:(\d+)/);
    if (m) yes(+m[1]);
  });
  srv.on('exit', () => no(Error('the server stopped: ' + t)));
}); // the port it really has: if somebody is on ours it takes the next, and we would measure their code
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1],
  f1 = v => (v === undefined || Number.isNaN(v) ? '-' : v.toFixed(1)),
  zoom = p => (p >= 9 ? 'near' : p >= 3 ? 'middle' : 'far'),
  month = m =>
    [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ][Math.floor(m)];
const url = `http://127.0.0.1:${GOT}/experiments/prototype/page/index.html?go=marrable&paper=0${PROFILE && '&profile=' + PROFILE}${opt('query', '') && '&' + opt('query', '')}`,
  flags = String(opt('flags', '')).split(' ').filter(Boolean);
let VIEW = 'starting',
  stuck = null;
const MOST = +opt('most', 120);
const go = async (q = '', o = {}) => {
  const d = await open(q, o),
    run = d.run,
    soon = (p, ms) => Promise.race([p, nap(ms).then(() => null)]);
  d.run = async (f, ...a) => {
    let t;
    const over = new Promise((_, no) => {
      t = setTimeout(async () => {
        const w = await soon(
          run(() =>
            [
              window.M?.now,
              game.view?.stats.did,
              game.view?.stats.light,
              game.view?.busy ? 'busy' : 'at rest',
              game.view?.gpu.gl.isContextLost() ? 'the graphics card was lost' : '',
              document.visibilityState,
              JSON.stringify(game.problems).slice(0, 300),
            ]
              .filter(Boolean)
              .join(', '),
          ).catch(e => e.message),
          4000,
        );
        stuck = `STUCK for ${MOST} s at ${VIEW}: ${w ?? 'the page itself does not answer'}${d.log.length ? '\n' + d.log.slice(-3).join('\n') : ''}`;
        no(Error(stuck));
      }, MOST * 1000);
    });
    try {
      return await Promise.race([run(f, ...a), over]);
    } finally {
      clearTimeout(t);
    }
  };
  return d;
};
const open = (q, o) =>
  drive(url + q.replace('?', '&'), {
    limit: +opt('limit', 3000),
    quiet: true,
    w: SIZES[0][0],
    h: SIZES[0][1],
    flags,
    headed: rest.includes('--headed'),
    plain: rest.includes('--plain'),
    ...o,
  });

// ---- In the page ----
const TOOLS = () => {
  const V = () => game.view,
    frame = () => new Promise(requestAnimationFrame);
  window.M = {
    // Take the picture away from the page's own loop, or both would draw.
    hold() {
      const v = V();
      if (!v.real) {
        v.real = v.frame;
        v.frame = () => false;
        v.clock = v.run;
        v.run = () => {};
        /* the page sets it to its own speed in every frame */ game.cam.update = () => {};
        game.cam.dirty = false;
      }
      v.scale = 1;
    },
    let() {
      const v = V();
      if (v.real) {
        v.frame = v.real;
        delete v.real;
        v.run = v.clock;
        delete v.clock;
        delete game.cam.update;
      }
      v.scale = 0;
    },
    async at(place, ppm, season, hour = 11.5) {
      const v = V(),
        w = game.world;
      let farm = null;
      if (place === 'farm') {
        const size = P =>
            Math.abs(P.reduce((a, q, i) => a + q[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * q[1], 0)),
          f = Object.values(w.buildings)
            .filter(b => b.kit === 'farmyard' && b.gone == null && w.plots[b.plot].far)
            .sort((a, b) => size(w.plots[b.plot].poly) - size(w.plots[a.plot].poly))[0],
          P = w.plots[f.plot].poly;
        place = f.place;
        farm = [0, 1].map(k => P.reduce((a, q) => a + q[k], 0) / P.length);
      }
      if (v.here !== place) {
        M.let();
        await v.show(place);
        game.place = place;
      }
      M.hold();
      const p = game.world.places[place],
        c = farm || p.centre || [p.at[0] + p.W / 2, p.at[1] + p.D / 2];
      v.sky({ hour, season });
      v.clock(false);
      v.look({ x: c[0], y: c[1], ppm, turn: 0, tilt: 0 });
      v.look({ x: c[0], y: c[1] });
      v.scale = 0.42;
      await M.settle();
      v.scale = 1;
      /* light is made while the picture is small, which is quicker; the ground once more at full size */
      await M.settle();
      if (farm) {
        await new Promise(r => setTimeout(r, 700));
        await M.settle();
      }
      /* its full model is asked for only when the eye has come near */ return v.look();
    },
    async settle(most = 25000) {
      const v = V(),
        t0 = performance.now();
      let calm = 0;
      while (performance.now() - t0 < most && calm < 12) {
        M.now = `settling, ${Math.round(performance.now() - t0)} ms, ${calm} calm frames`;
        await frame();
        v.real(performance.now());
        v.gpu.sync();
        /* or the ground ahead is left unpainted while the card is behind, and painted during the measuring */ const s =
            v.sites.get(v.here),
          far = s?.town?.country && v.cam.ppm < 1.7;
        calm =
          (far && (!s.wide || s.near)) ||
          v.busy ||
          v.stage.painting ||
          v.sites.get(v.here)?.next ||
          v.gpu.country?.coming ||
          v.gpu.country?.jobs.length ||
          v.gpu.country?.stale
            ? 0
            : calm + 1;
      }
      if (calm < 12) console.warn('not settled');
      return Math.round(performance.now() - t0);
    },
    // n frames that each wait for the card. calls: this thread alone.
    run(n, step) {
      const v = V(),
        all = [],
        calls = [];
      for (let i = 0; i < n + 4; i++) {
        v.wake();
        if (step) step(i);
        const t = performance.now();
        v.real(t);
        const u = performance.now();
        v.gpu.sync();
        if (i > 3) {
          all.push(performance.now() - t);
          calls.push(u - t);
        }
      }
      all.sort((a, b) => a - b);
      calls.sort((a, b) => a - b);
      return { ms: all[n >> 1], p95: all[Math.floor(n * 0.95)], worst: all[n - 1], calls: calls[n >> 1] };
    },
    still(n = 16) {
      const r = M.run(n),
        s = V().stats;
      return { ...r, tris: s.tris, buildings: s.buildings, MB: Math.round(s.bytes / 1e6), size: s.size.join('x') };
    },
    // Eight pixels a frame, there and back, as a hand drags.
    moving(n = 30) {
      return M.run(n, i => V().slide(i < n / 2 ? 8 : -8, i < n / 2 ? 5 : -5));
    },
    // Pictures kept or not, whatever the page was opened with. T: null, or numbers for view/keep.mjs.
    keep(T) {
      V().stage.keeping?.(T);
    },
    // A steady pan, always the same way across the middle of the view. card: the card's own timer round the whole
    // frame.
    async pan(T, { step: [dx, dy], n, day }) {
      const v = V(),
        g = v.gpu,
        gl = g.gl,
        ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'),
        CALLS = ['drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced'],
        one = () => {
          draws = 0;
          v.wake(1, true);
          const q = ext && gl.createQuery();
          if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
          const t = performance.now();
          v.real(t);
          const u = performance.now();
          if (q) gl.endQuery(ext.TIME_ELAPSED_EXT);
          g.sync();
          return {
            q,
            draws,
            calls: u - t,
            ms: performance.now() - t,
            share: v.stage.drawn?.share ?? 1,
            areas: v.stage.drawn?.areas ?? 1,
            moved: v.stage.drawn?.moved,
            what: v.stage.drawn?.what || 'whole',
            did: v.stats.did,
          };
        };
      let draws = 0;
      for (const k of CALLS)
        gl[k] = function (...a) {
          draws++;
          return Object.getPrototypeOf(gl)[k].apply(gl, a);
        };
      const from = v.look();
      v.clock(0);
      M.keep(T);
      v.slide((-dx * n) / 2, (-dy * n) / 2);
      await M.settle();
      for (let i = 0; i < 12; i++) one();
      if (day) {
        v.clock(1);
        for (let i = 0; i < 30; i++) one();
      }
      const L = [];
      for (let i = 0; i < n; i++) {
        M.now = `panning, frame ${i} of ${n}`;
        v.slide(dx, dy);
        const o = one();
        o.after = i % 12 < 2;
        L.push(o);
        if (i % 12 === 11) await frame();
      }
      // And back again at the browser's own pace, nobody waiting for the card: what a player sees. late: frames that
      // came a whole beat of the screen too late.
      M.now = 'panning in play';
      const G = [];
      let last = 0;
      for (let i = 0; i < 180; i++) {
        const t = await frame();
        if (last && i > 10) G.push(t - last);
        last = t;
        v.slide(-dx, -dy);
        v.wake(1, true);
        v.real(t);
      }
      G.sort((a, b) => a - b);
      const gap = G[G.length >> 1];
      v.clock(0);
      for (const k of CALLS) delete gl[k];
      M.now = 'waiting for the timers';
      for (let i = 0; i < 300 && ext && L.some(o => !gl.getQueryParameter(o.q, gl.QUERY_RESULT_AVAILABLE)); i++)
        await frame();
      for (const o of L) {
        o.card = o.q ? gl.getQueryParameter(o.q, gl.QUERY_RESULT) / 1e6 : NaN;
        delete o.q;
      }
      v.look({ x: from.x, y: from.y });
      const S = L.slice(4).filter(
          o => !o.after,
        ) /* right after the page has had its turn the browser puts its own frame together on the same card, and ours takes up to twice as long, whole or kept */,
        num = k => S.map(o => o[k]).sort((a, b) => a - b),
        at = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))],
        W = num('ms'),
        C = num('card'),
        m = at(W, 0.5);
      const kinds = {};
      for (const o of S) {
        const k = o.what + (o.moved ? ', moved on' : '') + (/ [1-9]\d*$/.test(o.did) ? ', making light' : '');
        (kinds[k] ||= []).push([o.ms, o.card, o.calls]);
      }
      return {
        kinds,
        gap,
        late: G.filter(g => g > gap * 1.5).length,
        card: at(C, 0.5),
        card95: at(C, 0.95),
        ms: m,
        ms95: at(W, 0.95),
        worst: at(W, 1),
        calls: at(num('calls'), 0.5),
        draws: at(num('draws'), 0.5),
        draws95: at(num('draws'), 0.95),
        over: S.filter(o => o.ms > 1.5 * m).length,
        share: S.reduce((a, o) => a + o.share, 0) / S.length,
        areas: S.reduce((a, o) => a + o.areas, 0) / S.length,
        moved: S.filter(o => o.moved).length,
        MB: Math.round(g.bytes / 1e6),
        slowest: S.map((o, i) => [
          i,
          +o.ms.toFixed(1),
          +o.card.toFixed(1),
          +o.share.toFixed(2),
          o.areas,
          o.moved ? 'moved on' : '',
          o.what,
          o.did,
        ])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6),
        error: gl.getError(),
        hour: v.sky().hour,
      };
    },
    // The last picture of a pan against the same view, in the same light, drawn whole and settled. What moves by itself
    // is left out.
    async same(T, { step: [dx, dy], n, day, scale }, shots) {
      const v = V(),
        s = v.stage,
        g = v.gpu,
        gl = g.gl,
        town = v.sites.get(v.here).town,
        movers = s.movers,
        chimneys = town.chimneys,
        W = gl.canvas.width,
        H = gl.canvas.height,
        grab = () => {
          const a = new Uint8Array(W * H * 4);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a);
          return a;
        };
      s.movers = null;
      town.chimneys = () => [];
      let args;
      const draw = s.draw;
      s.draw = function (...a) {
        args = a;
        return draw.apply(this, a);
      };
      try {
        const from = v.look();
        v.clock(0);
        M.keep(T);
        v.scale = scale;
        s.now = 100;
        v.slide((-dx * n) / 2, (-dy * n) / 2);
        await M.settle();
        for (let i = 0; i < 12; i++) {
          v.wake(1, true);
          v.real(performance.now());
          g.sync();
        }
        if (day) v.clock(1);
        for (let i = 0; i < n; i++) {
          M.now = `panning to compare, frame ${i} of ${n}`;
          v.slide(dx, dy);
          v.wake(1, true);
          v.real(performance.now());
          s.now = 100;
          g.sync();
          if (i % 16 === 15) await frame();
        }
        const a = grab(),
          was = [v.stats.light, v.stats.swaps, s.keep?.urgent, v.stats.near, v.stats.did].join(' '),
          kept = s.drawn && !s.drawn.whole;
        v.clock(0);
        const old = s.land.ring?.old.size;
        let tiles = 0;
        const tile = s.land.tile;
        s.land.tile = function (...q) {
          tiles++;
          return tile.apply(this, q);
        };
        s.reset();
        s.easing = 0;
        for (let i = 0; i < 48; i++) {
          s.draw(...args);
          g.sync();
        }
        delete s.land.tile;
        s.present(W, H);
        const b = grab();
        if (shots) {
          const full = async d => {
            const c = new OffscreenCanvas(W, H),
              im = new ImageData(W, H);
            for (let j = 0; j < H; j++) im.data.set(d.subarray((H - 1 - j) * W * 4, (H - j) * W * 4), j * W * 4);
            for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
            c.getContext('2d').putImageData(im, 0, 0);
            const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
            let t = '';
            for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
            return btoa(t);
          };
          var both = [await full(a), await full(b)];
        }
        v.look({ x: from.x, y: from.y });
        const bw = W >> 4,
          bh = H >> 4,
          D = [];
        let sum = 0;
        for (let y = 0; y < bh; y++)
          for (let x = 0; x < bw; x++) {
            const m = [0, 0, 0];
            let abs = 0;
            for (let j = 0; j < 16; j++)
              for (let i = 0; i < 16; i++) {
                const k = ((y * 16 + j) * W + x * 16 + i) * 4;
                for (let c = 0; c < 3; c++) {
                  const q = a[k + c] - b[k + c];
                  m[c] += q;
                  abs += Math.abs(q);
                }
              }
            D.push([Math.max(...m.map(Math.abs)) / 256, x * 16, y * 16, abs / 768]);
            sum += abs / 768;
          }
        const all = D.map(d => d[0]).sort((p, q) => q - p);
        D.sort((p, q) => q[0] - p[0]);
        let pic = null;
        if (shots) {
          const S = 96,
            K = 5,
            [, x, y] = D[0],
            x0 = Math.max(0, Math.min(W - S, x + 8 - S / 2)),
            y0 = Math.max(0, Math.min(H - S, y + 8 - S / 2)),
            c = new OffscreenCanvas(2 * S * K + 10, S * K),
            z = c.getContext('2d');
          z.imageSmoothingEnabled = false;
          for (const [i, d] of [b, a].entries()) {
            const o = new OffscreenCanvas(S, S),
              im = new ImageData(S, S);
            for (let j = 0; j < S; j++)
              im.data.set(d.subarray(((y0 + S - 1 - j) * W + x0) * 4, ((y0 + S - 1 - j) * W + x0 + S) * 4), j * S * 4);
            o.getContext('2d').putImageData(im, 0, 0);
            z.drawImage(o, i * (S * K + 10), 0, S * K, S * K);
          }
          const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
          let t = '';
          for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
          pic = btoa(t);
        }
        return {
          worst: all[0],
          was: was + ` old ${old} painted ${tiles}`,
          at: [D[0][1], H - D[0][2] - 16],
          next: all.slice(1, 6),
          p999: all[Math.floor(all.length / 1000)],
          over4: all.filter(q => q > 4).length,
          mean: sum / all.length,
          kept,
          pic,
          both,
          error: gl.getError(),
        };
      } finally {
        delete s.draw;
        s.movers = movers;
        town.chimneys = chimneys;
      }
    },
    // Frames as the browser gives them, unforced: what a player sees.
    async pace(ms, step) {
      const G = [],
        v = V();
      let last = 0,
        i = 0;
      const t0 = performance.now();
      while (performance.now() - t0 < ms) {
        const t = await frame();
        if (last) G.push(t - last);
        last = t;
        if (step) step(i++);
        v.wake();
        v.real(t);
      }
      G.sort((a, b) => a - b);
      return {
        frames: G.length,
        median: G[G.length >> 1],
        p95: G[Math.floor(G.length * 0.95)],
        worst: G.at(-1),
        over34: G.filter(g => g > 34).length,
        over50: G.filter(g => g > 50).length,
      };
    },
  };
  // Time on the card for each pass, by timer queries round every quad and every drawing of the place.
  M.passes = async (n = 12) => {
    const v = V(),
      g = v.gpu,
      gl = g.gl,
      ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return null;
    const p = v.stage.p,
      names = new Map(
        Object.entries(p)
          .filter(([, q]) => q instanceof WebGLProgram)
          .map(([k, q]) => [q, k]),
      );
    for (const k of ['wavesP', 'plumeP', 'overP', 'show', 'againP']) names.set(v.stage[k], k);
    names.set(g.gradeP, 'grade');
    names.set(g.sharpP, 'sharp');
    const T = v.sites.get(v.here).town,
      out = {},
      quad = g.quad,
      draw = T.draw,
      open = [];
    let on = false;
    const around = (k, f) => {
      if (on || !M.count) return f();
      on = true;
      const q = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      const r = f();
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      on = false;
      open.push([k, q, M.count]);
      return r;
    };
    g.quad = function (P, U) {
      return around(names.get(P) || 'other', () => quad.call(g, P, U));
    };
    T.draw = function (...a) {
      return around(a[3]?.p ? 'geometry' : 'shadow maps', () => draw.apply(T, a));
    };
    try {
      for (let i = 0; i < n + 2; i++) {
        M.count = i > 1 ? i - 1 : 0;
        v.wake();
        v.real(performance.now());
        g.sync();
        await frame();
      }
      M.count = 0;
      for (let i = 0; i < 200 && open.some(([, q]) => !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)); i++)
        await frame();
      for (const [k, q, i] of open) {
        (out[k] ||= Array(n).fill(0))[i - 1] += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(q);
      }
      for (const k in out)
        out[k] = out[k].sort((a, b) => a - b)[
          n >> 1
        ]; /* the median: this card's timer sometimes answers with nonsense */
    } finally {
      delete g.quad;
      delete T.draw;
    }
    return { ...out, disjoint: gl.getParameter(ext.GPU_DISJOINT_EXT) };
  };
};
const ready = async d => {
  await d.until(() => window.game?.ready && game.cam.mode === '3d' && !!game.view, 300000);
  await d.run(TOOLS);
};
const table = (head, rows) => {
  const w = head.map((h, i) => Math.max(h.length, ...rows.map(r => String(r[i]).length)));
  const line = r => '| ' + r.map((c, i) => String(c).padEnd(w[i])).join(' | ') + ' |';
  console.log([line(head), '|' + w.map(n => '-'.repeat(n + 2)).join('|') + '|', ...rows.map(line)].join('\n'));
};
const keep = (name, data) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `measure-${name}.json`), JSON.stringify(data, null, 1));
};
const power = async () => {
  if (process.platform !== 'win32') return '';
  const p = spawn(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      '$b=Get-CimInstance Win32_Battery; "$($b.BatteryStatus) $($b.EstimatedChargeRemaining)"',
    ],
    { stdio: ['ignore', 'pipe', 'ignore'] },
  );
  let t = '';
  p.stdout.on('data', d => (t += d));
  await new Promise(r => p.on('exit', r));
  const [s, c] = t.trim().split(' ');
  return `${s === '1' ? 'on battery' : 'on mains'}, ${c}% charged`;
};

// Graphics memory of the browser as Windows counts it, in MB: with the driver's own share and the canvas.
const used = async pid => {
  if (process.platform !== 'win32') return null;
  const p = spawn(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `$k=@(${pid}); $all=Get-CimInstance Win32_Process -Filter "Name='chrome.exe'"; $k+=@($all | ? { $_.ParentProcessId -eq ${pid} } | % ProcessId); $s=(Get-Counter '\\GPU Process Memory(*)\\Total Committed').CounterSamples; $t=0; foreach ($c in $s) { if ($c.InstanceName -match 'pid_(\\d+)_' -and $k -contains [int]$Matches[1]) { $t+=$c.CookedValue } }; [math]::Round($t/1e6)`,
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  );
  let t = '';
  p.stdout.on('data', d => (t += d));
  await new Promise(r => p.on('exit', r));
  return +t.trim();
};

const WORK = {
  async card() {
    const d = await go();
    try {
      await ready(d);
      const r = await d.run(() => {
        const gl = game.view.gpu.gl;
        return {
          card: game.view.gpu.name,
          version: gl.getParameter(gl.VERSION),
          agent: navigator.userAgent,
          threads: navigator.hardwareConcurrency,
          screen: `${screen.width}x${screen.height} at ${devicePixelRatio}`,
          texture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
          timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
          sideways: !!gl.getExtension('KHR_parallel_shader_compile'),
          corner: !!gl.getExtension('WEBGL_provoking_vertex'),
          problems: game.problems,
        };
      });
      console.log(await power());
      console.log(JSON.stringify(r, null, 1));
      keep('card', r);
    } finally {
      await d.close();
    }
  },
  async frames() {
    const d = await go(),
      got = new Map();
    try {
      await ready(d);
      console.log(await power(), '|', await d.run(() => game.view.gpu.name));
      for (let round = 0; round < ROUNDS; round++)
        for (const place of round % 2 ? [...PLACES].reverse() : PLACES)
          for (const m of round % 2 ? [...MONTHS].reverse() : MONTHS)
            for (const ppm of round % 2 ? [...PPM].reverse() : PPM)
              for (const [w, h] of round % 2 ? [...SIZES].reverse() : SIZES) {
                await d.ask('Emulation.setDeviceMetricsOverride', {
                  width: w,
                  height: h,
                  deviceScaleFactor: 1,
                  mobile: false,
                });
                await nap(120);
                await d.run((...a) => M.at(...a), place, ppm, m, HOUR);
                const s = await d.run(() => M.still()),
                  v = await d.run(() => M.moving());
                const k = [place, zoom(ppm), month(m), `${w}x${h}`].join('|');
                (got.get(k) || got.set(k, []).get(k)).push({ s, v });
                if (rest.includes('--loud')) console.log(k, f1(s.ms), f1(v.ms));
              }
      const spread = a => `${f1(med(a))} (${f1(Math.min(...a))} to ${f1(Math.max(...a))})`;
      table(
        [
          'place',
          'zoom',
          'month',
          'size',
          'still, ms',
          'of it calls',
          'moving, ms',
          'moving, slowest 1 in 20',
          'M triangles',
          'MB',
        ],
        [...got].map(([k, L]) => [
          ...k.split('|'),
          spread(L.map(q => q.s.ms)),
          f1(med(L.map(q => q.s.calls))),
          spread(L.map(q => q.v.ms)),
          f1(med(L.map(q => q.v.p95))),
          (L[0].s.tris / 1e6).toFixed(1),
          L[0].s.MB,
        ]),
      );
      keep('frames-' + NAME, { at: new Date().toISOString(), power: await power(), rows: Object.fromEntries(got) });
      console.log(await power(), '| problems', JSON.stringify(await d.run(() => game.problems)));
    } finally {
      await d.close();
    }
  },
  async passes() {
    const d = await go(),
      got = {};
    try {
      await ready(d);
      for (let round = 0; round < ROUNDS; round++)
        for (const place of PLACES)
          for (const m of MONTHS)
            for (const ppm of PPM)
              for (const [w, h] of SIZES) {
                await d.ask('Emulation.setDeviceMetricsOverride', {
                  width: w,
                  height: h,
                  deviceScaleFactor: 1,
                  mobile: false,
                });
                await nap(120);
                await d.run((...a) => M.at(...a), place, ppm, m, HOUR);
                const r = await d.run(() => M.passes()),
                  k = [place, zoom(ppm), month(m), `${w}x${h}`].join(' ');
                if (!r) {
                  console.log('no timer on this card');
                  return;
                }
                if (r.disjoint) console.log('disturbed', k);
                delete r.disjoint;
                (got[k] ||= []).push(r);
              }
      const all = [
          ...new Set(
            Object.values(got)
              .flat()
              .flatMap(r => Object.keys(r)),
          ),
        ],
        val = (L, k) => med(L.map(r => r[k] || 0));
      all.sort(
        (a, b) =>
          Math.max(...Object.values(got).map(L => val(L, b))) - Math.max(...Object.values(got).map(L => val(L, a))),
      );
      table(
        ['view', 'sum', ...all],
        Object.entries(got).map(([k, L]) => [
          k,
          f1(med(L.map(r => Object.values(r).reduce((a, b) => a + b, 0)))),
          ...all.map(q => f1(val(L, q))),
        ]),
      );
      keep('passes-' + NAME, got);
    } finally {
      await d.close();
    }
  },
  // The page runs by itself, as it does for a player; the time between frames is counted while months fly past.
  async months() {
    for (let round = 0; round < ROUNDS; round++)
      for (const place of PLACES) {
        const d = await go('?at=' + place);
        try {
          await ready(d);
          await nap(5000);
          const r = await d.run(
            async ms => {
              document.querySelector('[data-speed="3"]')?.click();
              if (!game.speed) dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit3', key: '3' }));
              game.long.length = 0;
              const G = [],
                t0 = performance.now(),
                from = game.world.t,
                months = [];
              let last = 0,
                was = game.world.t;
              while (performance.now() - t0 < ms) {
                const t = await new Promise(requestAnimationFrame);
                if (last) G.push(t - last);
                last = t;
                if (game.world.t !== was) {
                  was = game.world.t;
                  months.push(game.monthMs);
                }
              }
              G.sort((a, b) => a - b);
              months.sort((a, b) => a - b);
              return {
                months: game.world.t - from,
                monthMs: months[months.length >> 1],
                monthWorst: months.at(-1),
                frames: G.length,
                median: G[G.length >> 1],
                p95: G[Math.floor(G.length * 0.95)],
                worst: G.at(-1),
                over34: G.filter(g => g > 34).length,
                over50: G.filter(g => g > 50).length,
                scale: game.view.scale,
                long: game.long.slice(-14).map(l => JSON.stringify(l)),
                slow: game.view.stats.slow,
                problems: game.problems,
              };
            },
            +opt('seconds', 30) * 1000,
          );
          const { long, slow, problems, ...o } = r;
          console.log(
            place,
            JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)),
          );
          if (rest.includes('--loud')) console.log(long.join('\n'), '\n', slow.join('\n'));
          if (problems.length) console.log('problems', JSON.stringify(problems).slice(0, 600));
        } finally {
          await d.close();
        }
      }
  },
  async start() {
    const profile = rest.includes('--warm') ? path.join(OUT, 'profile') : null;
    if (profile) {
      const d = await go('', { profile });
      try {
        await ready(d);
        await nap(4000);
      } finally {
        await d.close();
      }
    } // --warm: once before, with the same browser folder, so its stored shaders are there
    for (let round = 0; round < ROUNDS; round++) {
      const t0 = Date.now(),
        d = await go('', { profile });
      try {
        await d.until(() => window.game?.ready, 60000);
        const book = Date.now() - t0;
        await d.until(() => game.cam.mode === '3d' && !!game.view, 300000);
        const shown = Date.now() - t0;
        await d.run(TOOLS);
        const land = await d.run(async () => {
            const t = performance.now();
            while (
              game.view.gpu.country?.jobs.length ||
              game.view.gpu.country?.coming ||
              !game.view.gpu.country?.data
            ) {
              if (performance.now() - t > 60000) break;
              await new Promise(r => setTimeout(r, 50));
            }
            return performance.now() - t;
          }),
          long = await d.run(() => game.long.map(l => JSON.stringify(l))),
          hop = {};
        for (const id of ['holm', 'stennet', 'marrable'])
          hop[id] = Math.round(
            await d.run(async id => {
              const t = performance.now();
              await game.view.show(id);
              game.place = id;
              return performance.now() - t;
            }, id),
          );
        console.log(
          JSON.stringify({
            'books open': book,
            'Marrable shown': shown,
            'country after': Math.round(land),
            hop,
            MB: await d.run(() => [game.view.gpu.bytes, game.view.gpu.peakBytes].map(b => Math.round(b / 1e6))),
            windows: await used(d.pid),
          }),
        );
        if (rest.includes('--loud')) console.log(long.join('\n'));
      } finally {
        await d.close();
      }
    }
  },
  async pan() {
    const day = +opt('day', 0),
      d = await go(`?day=${day}`),
      got = new Map(),
      WAYS = list('ways', 'whole,kept'),
      VIEWS = list('views', 'marrable:12,marrable:5,marrable:1.4,stennet:5,stennet:1.4').map(v => v.split(':')),
      o = { step: list('step', '8,5').map(Number), n: +opt('frames', 250), day },
      dpr = +opt('dpr', 1),
      [w, h] = SIZES.at(-1),
      T = q =>
        q === 'whole'
          ? null
          : q === 'kept'
            ? {}
            : Object.fromEntries(
                q
                  .split('/')
                  .map(k => k.split('='))
                  .map(([k, v]) => [k, +v]),
              );
    try {
      await ready(d);
      console.log(await power(), '|', await d.run(() => game.view.gpu.name));
      await d.ask('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false });
      await nap(200);
      for (let round = 0; round < ROUNDS; round++)
        for (const m of round % 2 ? [...MONTHS].reverse() : MONTHS)
          for (const [place, ppm] of VIEWS) {
            if (stuck) break;
            try {
              VIEW = `${place} ${ppm} px, ${month(m)}, round ${round + 1}`;
              await d.run((...a) => M.at(...a), place, +ppm, m, HOUR);
              for (let i = 0; i < WAYS.length; i++) {
                const q = WAYS[(i + round) % WAYS.length];
                VIEW = VIEW.replace(/(, way .*)?$/, ', way ' + q);
                const r = await d.run((T, o) => M.pan(T, o), T(q), o),
                  k = [place, zoom(+ppm), month(m), q].join('|');
                (got.get(k) || got.set(k, []).get(k)).push(r);
                if (rest.includes('--loud')) console.log(k, JSON.stringify(r.slowest));
              }
            } catch (e) {
              if (!stuck) throw e;
            }
          }
      const base = k => got.get([...k.split('|').slice(0, 3), WAYS[0]].join('|')),
        of = (L, q) => med(L.map(r => r[q] ?? NaN));
      table(
        [
          'place',
          'zoom',
          'month',
          'way',
          'card, ms',
          'whole frame, ms',
          'less',
          '1 in 20',
          'worst',
          'worst : usual',
          'over 1.5',
          'calls, ms',
          'draws',
          'draws, 1 in 20',
          'drawn',
          'areas',
          'moved on',
          'MB',
          'hour',
          'in play, ms',
          'late of 169',
        ],
        [...got].map(([k, L]) => [
          ...k.split('|'),
          f1(of(L, 'card')),
          f1(of(L, 'ms')),
          Math.round(100 * (1 - of(L, 'ms') / of(base(k) || L, 'ms'))) + ' %',
          f1(of(L, 'ms95')),
          f1(of(L, 'worst')),
          (of(L, 'worst') / of(L, 'ms')).toFixed(2),
          of(L, 'over'),
          f1(of(L, 'calls')),
          of(L, 'draws'),
          of(L, 'draws95'),
          Math.round(of(L, 'share') * 100) + ' %',
          f1(of(L, 'areas')),
          of(L, 'moved'),
          L[0].MB,
          f1(L[0].hour),
          f1(of(L, 'gap')),
          of(L, 'late'),
        ]),
      );
      {
        const K = new Map();
        for (const [k, L] of got)
          if (!k.endsWith('|whole'))
            for (const r of L)
              for (const [w, a] of Object.entries(r.kinds)) {
                const q = k.split('|').slice(0, 2).join(' ') + '|' + k.split('|')[3] + '|' + w;
                K.set(q, (K.get(q) || []).concat(a));
              }
        const p = (a, i, f) => a.map(q => q[i]).sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))];
        console.log('');
        table(
          ['view', 'way', 'kind of frame', 'how many', 'whole frame, ms', '1 in 20', 'worst', 'card, ms', 'calls, ms'],
          [...K]
            .sort((a, b) => a[0].split('|')[0].localeCompare(b[0].split('|')[0]) || b[1].length - a[1].length)
            .map(([k, a]) => [
              ...k.split('|'),
              a.length,
              f1(p(a, 0, 0.5)),
              f1(p(a, 0, 0.95)),
              f1(p(a, 0, 1)),
              f1(p(a, 1, 0.5)),
              f1(p(a, 2, 0.5)),
            ]),
        );
      }
      keep('pan-' + NAME, Object.fromEntries(got));
      if (stuck) throw Error(stuck);
      console.log(
        await power(),
        '| problems',
        JSON.stringify(await d.run(() => game.problems)).slice(0, 600),
        d.log
          .filter(l => /error|warn|uncaught/i.test(l))
          .slice(0, 6)
          .join('\n'),
      );
    } finally {
      await d.close();
    }
  },
  async same() {
    const day = +opt('day', 0),
      dir = path.join(OUT, 'same-' + NAME),
      SHOTS = rest.includes('--shots');
    if (SHOTS) fs.mkdirSync(dir, { recursive: true });
    const d = await go(`?day=${day}`),
      VIEWS = list(
        'views',
        'marrable:12,marrable:5,marrable:1.4,stennet:9,stennet:5,stennet:1.4,holm:5,holm:1.4,farm:5,farm:1.4',
      ).map(v => v.split(':')),
      HOURS = list('hours', '12,sunset'),
      DIRS = [
        [8, 5],
        [-8, 5],
        [8, -5],
        [-8, -5],
        [9.3, 0],
        [-9.3, 0],
        [0, 9.3],
        [0, -9.3],
      ],
      each = +opt('each', 2),
      n = +opt('frames', 215),
      [w, h] = SIZES.at(-1),
      rows = [];
    let turn = +opt('from', 0);
    const { dayLong } = await import('../view/sky.mjs');
    try {
      await ready(d);
      await d.ask('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await nap(200);
      for (const [place, ppm] of VIEWS)
        for (const m of MONTHS)
          for (const hr of HOURS) {
            if (stuck) break;
            const hour = hr === 'sunset' ? 12.1 + dayLong(m) - 0.5 : +hr;
            VIEW = `${place} ${ppm} px, ${month(m)}, hour ${hr}`;
            try {
              await d.run((...a) => M.at(...a), place, +ppm, m, hour);
              for (let i = 0; i < each; i++) {
                const step = opt('step') ? list('step').map(Number) : DIRS[turn++ % 8],
                  R = {};
                for (const [k, T] of [
                  ['whole', null],
                  ['kept', {}],
                ]) {
                  if (day)
                    await d.run(
                      (h, m) => {
                        game.view.sky({ hour: h, season: m });
                      },
                      hour,
                      m,
                    );
                  R[k] = await d.run((T, o, s) => M.same(T, o, s), T, { step, n, day, scale: +opt('scale', 1) }, SHOTS);
                }
                const f = `${place}-${ppm}-${month(m)}-${hr}-${step.join('_')}${day ? '-day' : ''}`;
                if (SHOTS)
                  for (const k in R) {
                    fs.writeFileSync(path.join(dir, `${f}-${k}.png`), Buffer.from(R[k].pic, 'base64'));
                    if (rest.includes('--full'))
                      R[k].both.forEach((b, i) =>
                        fs.writeFileSync(
                          path.join(dir, `${f}-${k}-${['pan', 'settled'][i]}.png`),
                          Buffer.from(b, 'base64'),
                        ),
                      );
                  }
                const q = R.whole,
                  z = R.kept;
                rows.push([
                  place,
                  ppm,
                  month(m),
                  hr,
                  step.join(' '),
                  f1(q.worst),
                  f1(z.worst),
                  f1(q.p999),
                  f1(z.p999),
                  q.over4,
                  z.over4,
                  q.mean.toFixed(2),
                  z.mean.toFixed(2),
                  z.at.join(','),
                  z.worst > q.worst ? 'FURTHER' : '',
                  z.kept ? '' : 'NOT KEPT',
                  z.was,
                ]);
                if (rest.includes('--loud')) console.log(rows.at(-1).join(' | '));
              }
            } catch (e) {
              if (!stuck) throw e;
            }
          }
      table(
        [
          'place',
          'px a m',
          'month',
          'hour',
          'step',
          'worst block, whole',
          'kept',
          '1 in 1000, whole',
          'kept',
          'over 4, whole',
          'kept',
          'mean, whole',
          'kept',
          'where',
          '',
          ' ',
          'light',
        ],
        rows,
      );
      keep('same-' + NAME, rows);
      if (stuck) throw Error(stuck);
      console.log(
        'problems',
        JSON.stringify(await d.run(() => game.problems)).slice(0, 600),
        d.log
          .filter(l => /error|warn|uncaught/i.test(l))
          .slice(0, 6)
          .join('\n'),
      );
    } finally {
      await d.close();
    }
  },
  async shots() {
    const dir = path.join(OUT, NAME);
    fs.mkdirSync(dir, { recursive: true });
    const d = await go();
    try {
      await ready(d);
      await d.run(() => {
        document.body.classList.add('bare');
        const s = document.createElement('style');
        s.textContent = 'body > *:not(#stage), #stage > *:not(#three) { visibility: hidden !important; }';
        document.head.append(s);
      });
      for (const place of PLACES)
        for (const m of MONTHS)
          for (const ppm of PPM)
            for (const [w, h] of SIZES) {
              await d.ask('Emulation.setDeviceMetricsOverride', {
                width: w,
                height: h,
                deviceScaleFactor: 1,
                mobile: false,
              });
              await nap(150);
              await d.run((...a) => M.at(...a), place, ppm, m, HOUR);
              // the same jitter and the same number of frames in every run, or the averaged picture differs by itself
              const f = `${place}-${zoom(ppm)}-${month(m)}-${HOUR}h-${w}`;
              const b = await d.run(() => {
                const v = game.view,
                  s = v.stage;
                game.life && (s.movers = null);
                v.sites.get(v.here).town.chimneys = () => [];
                /* which works smoke depends on when their month was worked out */ s.now = 100;
                s.reset();
                s.frames = 0;
                for (let i = 0; i < 64; i++) {
                  v.wake();
                  v.real(performance.now());
                  v.gpu.sync();
                }
                return document.querySelector('#three canvas').toDataURL('image/png').slice(22);
              });
              fs.writeFileSync(path.join(dir, f + '.png'), Buffer.from(b, 'base64'));
            }
      console.log(path.relative(process.cwd(), dir));
    } finally {
      await d.close();
    }
  },
};
try {
  await WORK[what]();
} catch (e) {
  console.error(e.stack);
  process.exitCode = 1;
} finally {
  srv.kill();
}
process.exit();
