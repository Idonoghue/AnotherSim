// Does the picture jump? The largest change of any 16 x 16 block from one frame to the next, in steps of brightness out
// of 255.
//   node tools/test.mjs jumps
//   node view/test-jumps.mjs [only=month,build,zoom,steps,quick,town,fly,day] [w=1280] [h=720] [name=jumps]
//   [most=9: fail above this] [scale=1: always drawn so large]     OF=<another prototype folder> plays that one's game
// What moves by itself (people, carts, smoke, water, the haze of lamps) is left out: this is about the land, what
// stands on it, and the light.
// While the camera zooms, each block is compared with the same spot of land in the frame before, with the tilt held, so
// that only what changes counts. `usual` is then the size of an ordinary frame.
import fs from 'node:fs';
import path from 'node:path';
import { OUT } from '../page/drive.mjs';
import { alone } from '../tools/test/kit.mjs';
const arg = (k, or) => {
    const a = process.argv.find(a => a.startsWith(k + '='));
    return a ? a.slice(k.length + 1) : or;
  },
  NAME = arg('name', 'jumps'),
  ONLY = arg('only', 'month,build,zoom,quick,steps').split(','),
  MOST = +arg('most', 9),
  QUERY = arg('query', '');

const meter = () => {
  const v = game.view,
    S = v.stage,
    g = v.gpu,
    gl = g.gl,
    J = (window.J = { on: false, rows: [], zoom: false });
  S.over = () => {};
  S.layers = () => {};
  let was = null,
    f = null,
    small = null,
    P = null,
    wasPpm = 0,
    key = '';
  const src = `#version 300 es
precision highp float; uniform sampler2D now, was; uniform vec2 size; uniform float k; out vec4 o;
void main() { vec2 at = floor(gl_FragCoord.xy) * 16.; vec3 a = vec3(0.), b = vec3(0.); float n = 0.;
  for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++) { vec2 p = at + vec2(x, y) + .5, q = (p - size * .5) * k + size * .5; if (any(lessThan(q, vec2(1.))) || any(greaterThan(q, size - 1.))) continue; a += texelFetch(now, ivec2(p), 0).rgb; b += k == 1. ? texelFetch(was, ivec2(p), 0).rgb : textureLod(was, q / size, 0.).rgb; n++; }
  o = n < 200. ? vec4(0.) : vec4(dot(a, vec3(.299, .587, .114)), dot(b, vec3(.299, .587, .114)), 0., n) / n * 255.; }`;
  const sh = (t, s) => {
      const q = gl.createShader(t);
      gl.shaderSource(q, s);
      gl.compileShader(q);
      if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q));
      return q;
    },
    prog = gl.createProgram();
  gl.attachShader(
    prog,
    sh(
      gl.VERTEX_SHADER,
      '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }',
    ),
  );
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, src));
  gl.linkProgram(prog);
  const U = k => gl.getUniformLocation(prog, k),
    empty = gl.createVertexArray();
  const tex = (w, h, fmt) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    },
    fbo = t => {
      const q = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, q);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return q;
    };
  const present = S.present;
  S.present = function (...a) {
    present.apply(this, a);
    if (!J.on) return;
    const w = this.w,
      h = this.h,
      bw = Math.floor(w / 16),
      bh = Math.floor(h / 16);
    if (key !== w + 'x' + h) {
      key = w + 'x' + h;
      was = tex(w, h, gl.RGBA8);
      f = fbo(was);
      small = { t: tex(bw, bh, gl.RGBA16F) };
      small.f = fbo(small.t);
      J.fresh = true;
      J.sizes = (J.sizes || 0) + 1;
    }
    const ppm = v.cam.ppm,
      now = this.out.t.tex;
    if (!J.fresh) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.f);
      gl.viewport(0, 0, bw, bh);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(prog);
      gl.bindVertexArray(empty);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, now);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, was);
      gl.uniform1i(U('now'), 0);
      gl.uniform1i(U('was'), 1);
      gl.uniform2f(U('size'), w, h);
      gl.uniform1f(U('k'), J.zoom ? wasPpm / ppm : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const A = new Float32Array(bw * bh * 4);
      gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.FLOAT, A);
      let m = 0,
        at = 0,
        sum = 0,
        all = 0,
        n = 0;
      for (let i = 0; i < bw * bh; i++) {
        if (!A[i * 4 + 3]) continue;
        const d = Math.abs(A[i * 4] - A[i * 4 + 1]);
        sum += d;
        all += A[i * 4] - A[i * 4 + 1];
        n++;
        if (d > m) {
          m = d;
          at = i;
        }
      }
      J.rows.push([
        Math.round(performance.now() - J.from),
        +ppm.toFixed(3),
        +m.toFixed(2),
        +(sum / n).toFixed(3),
        +(all / n).toFixed(3),
        (at % bw) * 16 + 8,
        h - (Math.floor(at / bw) * 16 + 8),
        v.stats.did || '',
        v.stats.light || '',
        (this.drawn?.what || 'whole') + ' ' + w,
      ]);
    }
    J.fresh = false;
    wasPpm = ppm;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.out.f);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, was);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
  };
  J.start = zoom => {
    J.rows = [];
    J.from = performance.now();
    J.fresh = true;
    J.zoom = !!zoom;
    J.on = true;
  };
  J.stop = () => {
    J.on = false;
    return J.rows;
  };
};
export const test = {
  page: 'go=marrable&paper=0' + QUERY,
  w: +arg('w', 1280),
  h: +arg('h', 720),
  async run(t) {
    const { d, ok, rest, nap } = t,
      all = {};
    let busy = t.others();
    const tell = (what, rows) => {
      all[what] = rows;
      if (!rows.length) return ok(what + ': something was drawn', false);
      const S = rows.map(r => r[2]).sort((a, b) => a - b),
        top = [...rows].sort((a, b) => b[2] - a[2]),
        whole = [...rows].sort((a, b) => Math.abs(b[4]) - Math.abs(a[4]))[0];
      if (MOST)
        t.ifQuiet(
          `${what}: no jump of more than ${MOST}`,
          top[0][2] <= MOST,
          `the worst is ${top[0][2].toFixed(1)}`,
          busy(),
        );
      busy = t.others();
      console.log(
        what.padEnd(34),
        `worst ${top[0][2].toFixed(1)}`.padEnd(13),
        `usual ${S[S.length >> 1].toFixed(1)}`.padEnd(12),
        `over 4: ${S.filter(v => v > 4).length}, over 8: ${S.filter(v => v > 8).length} of ${S.length}`.padEnd(34),
        `whole picture at most ${Math.abs(whole[4]).toFixed(2)}`,
        `| ${top
          .slice(0, 5)
          .map(
            r => `${r[2].toFixed(0)}@${r[0]}ms ${r[1]}px (${r[5]},${r[6]}) ${r[7]}${r[8] ? ', ' + r[8] : ''}, ${r[9]}`,
          )
          .join('; ')}`,
      );
      if (rows.pace) console.log('  while the camera moves'.padEnd(34), rows.pace);
    };
    const at = (x, y, ppm) =>
      d.run(
        async (x, y, ppm) => {
          const c = game.cam;
          c.glide = null;
          c.want.ppm = ppm;
          c.want.tilt = 0;
          c.push = [0, 0];
          game.view.look({ x, y, ppm, tilt: 0 });
          await T.rest();
        },
        x,
        y,
        ppm,
      );
    const speed = n => d.key(String(n), { code: 'Digit' + n }),
      record = async (ms, zoom) => {
        await d.run(z => J.start(z), zoom);
        await nap(ms);
        return d.run(() => J.stop());
      };
    // From 1 to 12 pixels a metre and back, a little more in every frame, the tilt held at 48 degrees
    // steps: as a hand turns a wheel, in bursts of .4 s with a rest of .9 s after each, in which new light is made
    const zoom = async (x, y, ms, steps) => {
      const { rows, gaps, drawn, sizes, rest } = await d.run(
        async (x, y, ms, steps) => {
          const { ZOOM_PITCH, ZOOM_PX } = await import('/experiments/buildings/camera.mjs'),
            D = Math.PI / 180,
            PPM = ZOOM_PX.map(v => v / (16 * (Math.cos(22.5 * D) + Math.sin(22.5 * D)))),
            pitch = p => {
              let k = 0;
              while (k < 4 && PPM[k + 1] < p) k++;
              const t = k > 3 ? 0 : Math.max(0, Math.min(1, Math.log(p / PPM[k]) / Math.log(PPM[k + 1] / PPM[k])));
              return ZOOM_PITCH[k] + ((ZOOM_PITCH[k + 1] ?? 45) - ZOOM_PITCH[k]) * t;
            };
          let had = 0;
          const set = p => {
            if (p === had) return;
            /* asking for the same again counts as a hand on the camera, and no light would be made */ had = p;
            const tilt = 48 - pitch(p),
              c = game.cam;
            c.want.ppm = p;
            c.want.tilt = tilt;
            game.view.look({ ppm: p, tilt });
          };
          game.view.look({ x, y });
          set(1);
          await T.rest();
          J.start(true);
          const gaps = [],
            sizes = {},
            V = game.view;
          let last = 0,
            drawn = 0,
            count = V.stats.frame,
            moved = false,
            rest = 0;
          const t0 = performance.now();
          for (;;) {
            const t = await new Promise(requestAnimationFrame),
              v = (performance.now() - t0) / ms,
              u = steps ? (Math.floor(v * steps) + Math.min(1, ((v * steps) % 1) / 0.3)) / steps : v;
            if (v >= 2) break;
            const n = V.stats.frame - count;
            count += n;
            if (moved) {
              gaps.push(t - last);
              drawn += n;
              sizes[V.stage.vw] = (sizes[V.stage.vw] || 0) + 1;
            } else rest += n;
            last = t;
            const was = had;
            set(Math.exp(Math.log(12) * (u < 1 ? u : 2 - u)));
            moved = had !== was;
          }
          return { rows: J.stop(), gaps, drawn, sizes, rest };
        },
        x,
        y,
        ms,
        steps,
      );
      gaps.sort((a, b) => a - b);
      const p = f => gaps[Math.floor(gaps.length * f)].toFixed(1);
      return Object.assign(rows, {
        pace: `${drawn} pictures in ${(gaps.reduce((a, b) => a + b, 0) / 1000).toFixed(1)} s, usual gap ${p(0.5)} ms, 1 in 20 ${p(0.95)}, worst ${gaps.at(-1).toFixed(1)}; pictures so wide: ${Object.entries(
          sizes,
        )
          .map(([w, n]) => `${w} px ${n}`)
          .join(', ')}; ${rest} pictures while it stands`,
      });
    };
    await rest();
    await speed(0);
    await d.run(meter);
    if (arg('scale'))
      await d.run(s => {
        game.view.scale = s;
      }, +arg('scale'));
    const [mx, my] = await d.run(() => game.world.places.marrable.centre),
      WOOD = [6850, 3350];
    if (ONLY.includes('month')) {
      await at(mx, my, 5);
      await d.run(() => {
        game.part = 0.985;
      });
      await speed(2);
      const go = record(5000);
      await nap(700);
      await speed(0);
      tell('month: March to April, 5 px', await go);
      await d.run(() => {
        game.view.sky({ season: null });
      });
      await at(...WOOD, 4);
      await d.run(async () => {
        const sim = await import('/experiments/prototype/sim/index.mjs');
        while ((game.world.t + 2) % 12 !== 8) sim.month(game.world, {});
        game.view.follow(game.world);
      });
      await rest();
      await d.run(() => {
        game.part = 0.985;
      });
      await speed(2);
      const go2 = record(5000);
      await nap(700);
      await speed(0);
      tell('month: September to October, wood', await go2);
    }
    if (ONLY.includes('build')) {
      await at(mx, my, 6);
      const go = record(9000);
      await nap(500);
      console.log(
        '  built',
        await d.run(async () => {
          const R = await import('/experiments/prototype/record.mjs'),
            w = game.world,
            near = Object.values(w.plots)
              .filter(p => p.gone == null && !p.far && p.place === 'marrable' && !p.building)
              .map(p => [
                p,
                p.poly.reduce((a, q) => [a[0] + q[0] / p.poly.length, a[1] + q[1] / p.poly.length], [0, 0]),
              ]),
            b0 = game.view.cam.mid,
            L = near.sort(
              (a, b) => Math.hypot(a[1][0] - b0[0], a[1][1] - b0[1]) - Math.hypot(b[1][0] - b0[0], b[1][1] - b0[1]),
            );
          for (const [p, c] of L) {
            const q = game.view.project(c);
            if (q[0] < 100 || q[0] > innerWidth - 100 || q[1] < 100 || q[1] > innerHeight - 100) continue;
            const b = R.build(w, p.id, { kit: 'cottage', homes: 1, people: 4 });
            game.view.follow(w);
            window.newest = b.id;
            return [b.id, q.map(Math.round)];
          }
          return 'no plot in view';
        }),
      );
      await nap(4500);
      await d.run(async () => {
        const R = await import('/experiments/prototype/record.mjs');
        if (window.newest) {
          R.clear(game.world, newest);
          game.view.follow(game.world);
        }
      });
      tell('a house up, and down again, 6 px', await go);
    }
    if (ONLY.includes('zoom')) tell('zoom 1 to 12 to 1, wood', await zoom(...WOOD, 9000));
    // Five times from 5 to .9 pixels a metre and back, .6 s each way. Jumps don't count here, for nobody sees them, but
    // no tree may be drawn with both its models for more than a tenth of a second on end; and the steps after it must
    // find nothing out of order.
    if (ONLY.includes('quick')) {
      await at(...WOOD, 5);
      const r = await d.run(async () => {
        let worst = 0,
          from = 0,
          most = 0;
        const T = () => game.view.sites.get(game.view.here).town,
          look = t => {
            const n = T().plants.filter(q => q.weights && q.stand % 1).length;
            most = Math.max(most, n);
            if (!n) from = 0;
            else {
              from ||= t;
              worst = Math.max(worst, t - from);
            }
          };
        let last = 0;
        const gaps = [];
        for (let i = 0; i < 10; i++) {
          const t0 = performance.now(),
            [a, b] = i % 2 ? [0.9, 5] : [5, 0.9];
          for (;;) {
            const t = await new Promise(requestAnimationFrame),
              u = Math.min(1, (t - t0) / 600),
              p = a * (b / a) ** Math.max(0, u);
            if (last) gaps.push(t - last);
            last = t;
            look(t);
            game.cam.want.ppm = p;
            game.view.look({ ppm: p });
            if (u >= 1) break;
          }
          const t1 = performance.now();
          while (performance.now() - t1 < 700) {
            const t = await new Promise(requestAnimationFrame);
            gaps.push(t - last);
            last = t;
            look(t);
          }
        }
        return { worst: Math.round(worst), most, over50: gaps.filter(g => g > 50).length, scale: game.view.scale };
      });
      t.ifQuiet(
        'quick zoom, 5 to .9 and back x 5: no tree is drawn twice for more than a tenth of a second',
        r.worst <= 100,
        `${r.worst} ms at most, ${r.most} models at once; ${r.over50} gaps over 50 ms, drawn at ${r.scale}`,
        r.over50 ? busy() : 0, // the frames came as they should: then it can be judged on any machine
      );
      busy = t.others();
    }
    if (ONLY.includes('steps')) tell('the same in steps, wood', await zoom(...WOOD, 10000, 8));
    if (ONLY.includes('town')) tell('zoom 1 to 12 to 1, town', await zoom(mx, my, 9000));
    if (ONLY.includes('fly')) {
      await at(mx, my, 5);
      await speed(3);
      await nap(3000);
      const r = await record(13000);
      tell('months flying, 5 px', r);
      const go = record(5000);
      await speed(0);
      tell('and time stopped', await go);
    }
    if (ONLY.includes('day')) {
      await at(mx, my, 5);
      await d.run(h => game.view.sky({ hour: h }), +arg('hour', 4.5));
      await nap(4000);
      await speed(1);
      tell('the day going round, 5 px', await record(+arg('ms', 60000)));
      console.log('  hour', await d.run(() => [game.view.sky().hour, game.view.stats.ticks, game.view.stats.frame]));
      await speed(0);
    }
    await t.noProblems();

    fs.writeFileSync(path.join(OUT, NAME + '.json'), JSON.stringify(all));
  },
};
await alone(import.meta, test);
