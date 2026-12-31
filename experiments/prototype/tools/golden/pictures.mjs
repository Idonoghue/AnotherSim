// Fixed views of the real page with everything still, taken from the graphics card and compared pixel by pixel.   Only
// through gpu.mjs; golden.mjs does that.
//   node pictures.mjs record|check
// Out of the picture: smoke and whoever walks about, because which chimney smokes depends on when its month was worked
// out. The clock stands, the camera too.
// The light round the first view after a start is made for another spot, so the first one is taken twice and the second
// counts.
// Every frame is an average of many, each a little moved: so every view begins from nothing and has the same number of
// frames.
//
// The pictures lie in out/golden/pictures/ and stay on this machine. In the list: of every picture a hash and the
// average colour of 8 x 5 tiles.
// `record` starts the browser twice. A view that differs between those two is marked `unsteady`, with how much, and is
// later compared by its tiles, not by its pixels.
// `check` starts it a second time only if a steady view differs, and takes the view from there if that one is right.
// Those from afar are left out of this: golden.mjs says why.
// Besides: the shaders as the browser was given them, and every style rule as the browser understood it.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { drive, nap } from '../../page/drive.mjs';
import { PROTO, OUT, hash, say, done } from './common.mjs';
import { shaderLines } from './shader-lines.mjs';
import { write, read, differ, tiles } from './raster.mjs';

const recording = process.argv[2] === 'record';
const PORT = 1990,
  W = 1280,
  H = 720;
const [JUNE, OCTOBER, DECEMBER] = [5.5, 9.5, 11.5];
const VIEWS = [
  ...['marrable', 'holm', 'stennet'].flatMap(place =>
    [JUNE, DECEMBER].flatMap(month => [12, 5, 1.4].map(ppm => [place, ppm, month, 11.5])),
  ),
  ...['gant', 'cray', 'lowmere'].map(place => [place, 5, OCTOBER, 14]),
  ['marrable', 5, DECEMBER, 18], // lamps and lit windows
  ['stennet', 9, OCTOBER, 7],
];
const nameOf = ([place, ppm, month, hour]) =>
  `${place}-${ppm}px-${{ [JUNE]: 'June', [OCTOBER]: 'October', [DECEMBER]: 'December' }[month]}-${hour}h`;

// ---- In the page
const HOOK = `{ const was = WebGL2RenderingContext.prototype.shaderSource, L = window.shadersGiven = []; WebGL2RenderingContext.prototype.shaderSource = function (s, t) { L.push([this.getShaderParameter(s, this.SHADER_TYPE) === this.VERTEX_SHADER, t]); return was.call(this, s, t); }; }`;
const TOOLS = () => {
  const V = () => game.view,
    frame = () => new Promise(requestAnimationFrame);
  const one = now => {
    const v = V();
    v.wake();
    v.stage.now = 100;
    v.real(now);
    v.gpu.sync();
  };
  const hold = () => {
    // the page's own loop no longer draws, or both would
    const v = V();
    if (!v.real) {
      v.real = v.frame;
      v.frame = () => false;
      v.clock = v.run;
      v.run = () => {};
      game.cam.update = () => {};
      game.cam.dirty = false;
    }
  };
  const letGo = () => {
    const v = V();
    if (v.real) {
      v.frame = v.real;
      delete v.real;
      v.run = v.clock;
      delete v.clock;
      delete game.cam.update;
    }
    v.scale = 0;
  };
  const settle = async (most = 40000) => {
    // until nothing is being painted, lit or fetched any more
    const v = V(),
      t0 = performance.now();
    let still = t0; // since when nothing has happened. After a second everything that fades has faded
    while (performance.now() - still < 1000) {
      if (performance.now() - t0 > most) throw Error('the picture never came to rest');
      await frame();
      one(performance.now());
      const s = v.sites.get(v.here),
        c = v.gpu.country,
        far = s?.town?.country && v.cam.ppm < 1.7;
      if (
        (far && (!s.wide || s.near)) ||
        v.busy ||
        v.stage.painting ||
        s?.next ||
        c?.coming ||
        c?.jobs.length ||
        c?.stale
      )
        still = performance.now();
    }
  };
  window.G = {
    letGo,
    async view(place, ppm, season, hour) {
      const v = V();
      if (v.here !== place) {
        letGo();
        await v.show(place);
        game.place = place;
      }
      hold();
      const p = game.world.places[place],
        [x, y] = p.centre || [p.at[0] + p.W / 2, p.at[1] + p.D / 2];
      v.sky({ hour, season });
      v.clock(false);
      v.look({ x, y, ppm, turn: 0, tilt: 0 });
      v.look({ x, y });
      v.scale = 0.42;
      await settle();
      v.scale = 1;
      await settle(); // light is made while the picture is small, which is quicker
      const s = v.stage;
      s.movers = null;
      v.sites.get(place).town.chimneys = () => [];
      s.reset();
      s.easing = 0;
      s.frames = 0;
      const from = performance.now();
      // by a clock of our own, so that nothing depends on how fast this machine is today
      for (let i = 0; i < 64; i++) one(from + i * 16);
      const gl = v.gpu.gl,
        w = gl.canvas.width,
        h = gl.canvas.height,
        a = new Uint8Array(w * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
      let t = '';
      for (let i = 0; i < a.length; i += 32768) t += String.fromCharCode(...a.subarray(i, i + 32768));
      return { w, h, rgba: btoa(t), problems: JSON.stringify(game.problems) };
    },
    styles: () =>
      [...document.styleSheets].map(s => [
        (s.href || 'in the page').split('/').at(-1),
        [...s.cssRules].map(r => r.cssText),
      ]),
  };
};
// What the card gives stands on its head and has a fourth value
const upright = ({ w, h, rgba }) => {
  const a = Buffer.from(rgba, 'base64'),
    rgb = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) a.copy(rgb, (y * w + x) * 3, ((h - 1 - y) * w + x) * 4, ((h - 1 - y) * w + x) * 4 + 3);
  return { w, h, rgb };
};

// ---- One start of the browser
const round = async () => {
  const srv = spawn(process.execPath, [path.join(PROTO, 'page', 'serve.mjs'), '--trial', '--port', String(PORT)], {
    stdio: ['ignore', 'pipe', 'inherit'],
    windowsHide: true,
  });
  const port = await new Promise((yes, no) => {
    let t = '';
    srv.stdout.on('data', d => {
      t += d;
      const m = t.match(/127\.0\.0\.1:(\d+)/);
      if (m) yes(+m[1]);
    });
    srv.on('exit', () => no(Error('the server stopped: ' + t)));
  });
  const d = await drive('about:blank', { w: W, h: H, limit: 1500, quiet: true });
  try {
    const got = new Map();
    const open = async q => {
      await d.ask('Page.navigate', { url: `http://127.0.0.1:${port}/experiments/prototype/page/index.html?${q}` });
      await d.until(() => window.game?.ready && game.cam.mode === '3d' && !!game.view, 300000);
      await d.run(TOOLS);
    };
    await d.ask('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });

    // The desk, the letters and the map, as the page shows them. After six months, so that there is post
    await open('at=holm');
    await d.run(async () => {
      const sim = await import('../sim/index.mjs');
      for (let i = 0; i < 6; i++) sim.month(game.world, { due: game.due });
      document.querySelector('#notice').hidden = true;
      game.desk.changed();
    });
    const styles = await d.run(() => G.styles());
    const sheet = async (name, calm, f) => {
      // it has to stay the same for so many looks, half a second apart: then the paper has come and nothing glides any
      // more
      await d.run(f);
      await nap(1500);
      let was = null;
      for (let i = 0, same = 0; i < 60 && same < calm; i++) {
        const { data } = await d.ask('Page.captureScreenshot', { format: 'png' });
        same = data === was ? same + 1 : 0;
        was = data;
        await nap(500);
      }
      got.set(name, read(Buffer.from(was, 'base64')));
    };
    // Without what lies behind: the place goes on moving, and the map is painted roughly first and properly when there
    // is time
    await d.run(() => {
      const s = document.createElement('style');
      s.id = 'alone';
      s.textContent = '#stage { visibility: hidden !important; }';
      document.head.append(s);
    });
    await sheet('desk-post', 2, () => game.desk.open('offers'));
    await sheet('desk-letter', 2, () =>
      game.desk.open('offers', game.world.trade.letters.find(l => l.to === 'pallister').id),
    );
    await sheet('desk-money', 2, () => {
      game.desk.close();
      game.desk.open('money');
    });
    await sheet('map', 8, () => {
      document.querySelector('#alone').remove();
      game.desk.close();
      document.querySelector('#tomap').click();
    });

    // The places
    await open('go=marrable&paper=0');
    await d.run(() => {
      document.body.classList.add('bare');
    });
    let problems = '';
    for (const [i, v] of [VIEWS[0], ...VIEWS].entries()) {
      const r = await d.run((...a) => G.view(...a), ...v);
      problems = r.problems;
      if (i) got.set(nameOf(v), upright(r));
      if (i) await d.run(() => 0);
    }
    const shaders = await d.run(() => {
      const L = window.shadersGiven,
        out = [];
      for (let i = 0; i + 1 < L.length; i += 2) out.push([L[i][1], L[i + 1][1]]);
      return out;
    });
    const card = await d.run(() => game.view.gpu.name + ' | ' + navigator.userAgent.match(/Chrome\/\S+/)?.[0]);
    return { got, shaders, styles, card, problems, said: d.log.filter(l => /error|warn|uncaught/i.test(l)) };
  } finally {
    await d.close();
    srv.kill();
  }
};

// ---- Taking them
const KEPT = path.join(OUT, 'golden', 'pictures'),
  NOW = path.join(OUT, 'golden', 'now', 'pictures');
fs.rmSync(NOW, { recursive: true, force: true });
fs.mkdirSync(NOW, { recursive: true });
const a = await round(),
  b = recording ? await round() : null;
const list = path.join(PROTO, 'golden', `${process.platform}-${process.arch}`, 'pictures.txt');
if (!recording && fs.existsSync(list)) {
  const was = new Map(
    fs
      .readFileSync(list, 'utf8')
      .split(/\r?\n/)
      .map(l => l.match(/^view (\S+) (\S+) \| steady/))
      .filter(Boolean)
      .map(m => [m[1], m[2]]),
  );
  const off = [...was].filter(
    ([name, h]) => !name.includes('-1.4px-') && a.got.has(name) && hash(a.got.get(name).rgb) !== h,
  );
  if (off.length) {
    say('# taken twice:', off.map(([name]) => name).join(' '));
    const again = await round();
    for (const [name, h] of off) if (hash(again.got.get(name).rgb) === h) a.got.set(name, again.got.get(name));
  }
}
say('# taken with', a.card);
say('problems', a.problems, ...a.said.map(s => s.slice(0, 200)));
for (const [name, p] of a.got) {
  write(path.join(NOW, name + '.png'), p);
  let how = '';
  if (b) {
    const d = differ(p, b.got.get(name));
    how = d.pixels ? `unsteady ${d.pixels} pixels, at most ${d.most}, mean ${d.mean.toFixed(4)}` : 'steady';
  } else if (fs.existsSync(path.join(KEPT, name + '.png'))) {
    const d = differ(p, read(fs.readFileSync(path.join(KEPT, name + '.png'))));
    how = d.pixels ? `differs ${d.pixels} pixels, at most ${d.most}, mean ${d.mean.toFixed(4)}` : 'steady';
  } else how = 'no picture here to compare with';
  say('view', name, hash(p.rgb), '|', how, '|', tiles(p).join(' '));
}
// The browser writes most values its own way, but leaves those of --names as they stand in the file
const plain = r =>
  r
    .replace(/"/g, "'")
    .replace(/(?<![\w.])0+(?=\.\d)/g, '')
    .replace(/\s+/g, ' ');
for (const [file, rules] of a.styles) say('styles', file, rules.length, 'rules', hash(rules.map(plain).join('\n')));
for (const [, , line] of shaderLines(a.shaders)) say('given', line);
if (recording) {
  fs.rmSync(KEPT, { recursive: true, force: true });
  fs.cpSync(NOW, KEPT, { recursive: true });
}
done();
process.exit(0);
