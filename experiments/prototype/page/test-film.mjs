// Films the game being played, with the pointer showing, and writes out/<name>.webm (or .mp4 if this Chrome can).
// node ../gpu.mjs node test-film.mjs [w h] [name]
// Chrome sends each frame it shows; a second page plays them on a canvas at their own times and records that. No other
// tools needed.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { drive, nap, OUT } from './drive.mjs';
const N = process.argv
    .slice(2)
    .filter(a => /^\d+$/.test(a))
    .map(Number),
  [w = 1280, h = 720] = N,
  name = process.argv.slice(2).find(a => /^[a-z-]+$/.test(a)) || 'film-letter',
  PORT = 1984,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--port', String(PORT), '--keep'],
    { stdio: 'ignore' },
  );
process.on('exit', () => srv.kill());
await nap(900);
const d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?at=holm`, {
    w,
    h,
    limit: 280,
    quiet: true,
  }),
  frames = [];
let P = [w * 0.5, h * 0.45];
const glide = async (x, y, ms = 650) => {
    const [a, b] = P,
      n = Math.max(6, Math.round(ms / 16));
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      await d.move(a + (x - a) * e, b + (y - b) * e + Math.sin(t * Math.PI) * -14);
      await nap(9);
    }
    P = [x, y];
  },
  at = (q, i = 0) =>
    d.run(
      (q, i) => {
        const e = document.querySelectorAll(q)[i],
          b = e.getBoundingClientRect();
        return [b.x + b.width / 2, b.y + b.height / 2, b.width, b.height, b.x, b.y];
      },
      q,
      i,
    ),
  press = async () => {
    await d.run(() => window.dip?.(1));
    await d.ask('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: P[0],
      y: P[1],
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await nap(70);
    await d.ask('Input.dispatchMouseEvent', { type: 'mouseReleased', x: P[0], y: P[1], button: 'left', clickCount: 1 });
    await d.run(() => window.dip?.(0));
  },
  go = async (q, ms, i) => {
    const b = await at(q, i);
    await glide(b[0], b[1], ms);
    return b;
  };
try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d' && game.offers, 60000);
  await d.run(async () => {
    const sim = await import('../sim/index.mjs'),
      g = window.game;
    for (let i = 0; i < 6; i++) sim.month(g.world, { due: g.due });
    g.part = 0.4;
    g.desk.changed(true);
    document.querySelector('#notice').hidden = true;
    const c = document.createElement('div');
    c.style.cssText =
      'position:fixed;left:0;top:0;z-index:99;pointer-events:none;width:22px;height:30px;filter:drop-shadow(1px 2px 2px rgba(0,0,0,.5))';
    c.innerHTML =
      '<svg viewBox="0 0 22 30" width="22" height="30"><path d="M2 1V23L7.6 18 11.4 27 15.2 25.4 11.4 16.6H19Z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.body.append(c);
    let s = 1;
    const put = e => {
      c.dataset.x = e.clientX;
      c.dataset.y = e.clientY;
      c.style.transform = `translate(${e.clientX - 2}px, ${e.clientY - 1}px) scale(${s})`;
    };
    addEventListener('pointermove', put, true);
    window.dip = on => {
      s = on ? 0.84 : 1;
      put({ clientX: +c.dataset.x || 0, clientY: +c.dataset.y || 0 });
    };
  });
  await nap(5000);
  // Every frame Chrome shows, with the time it was shown
  let cast = true;
  const S = d.on('Page.screencastFrame', async p => {
    if (cast) frames.push([p.metadata.timestamp, p.data]);
    d.ask('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
  });
  await glide(w * 0.55, h * 0.4, 300);
  await d.ask('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: w, maxHeight: h, everyNthFrame: 1 });
  await nap(700);
  // The letter, alone
  await glide(w * 0.5, h - 9, 700);
  await nap(350);
  await go('#tools [data-open=offers]', 350);
  await press();
  await nap(900);
  const env = await d.run(() => !document.querySelector('#offers .epistle'));
  if (env) {
    const i = await d.run(() =>
      [...document.querySelectorAll('.envelope')].findIndex(e => /Pallister/.test(e.innerText)),
    );
    await go('.envelope', 600, Math.max(0, i));
    await nap(250);
    await press();
  }
  await nap(2300);
  // Garside
  await go('#garside', 800);
  await nap(250);
  await press();
  await nap(2600);
  // The contract comes out from behind the letter. What we shall write is chosen beforehand, so that he answers with a
  // figure of his own
  const plan = await d.run(async () => {
    const O = await import('../trade/offers.mjs'),
      w = game.world,
      l = w.trade.letters.find(l => l.to === 'pallister' && l.state === 'open');
    for (const v of [0.1, 0.15, 0.2, 0.05, 0.25])
      for (const cash of [300, 200, 100, 50]) {
        const o = structuredClone(l.offer);
        o.give.find(p => p.k === 'bear').share = v;
        o.give.push({ k: 'now', amount: cash });
        const r = O.reckon(w, o);
        if (r.answer !== 'yes' && r.terms) return { v, cash, back: JSON.stringify(r.terms.give) };
      }
    return { v: 0.05, cash: 0 };
  });
  console.log('plan', JSON.stringify(plan));
  const draw = async (from, to) => {
      await d.ask('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: P[0],
        y: P[1],
        button: 'left',
        buttons: 1,
        clickCount: 1,
      });
      const n = Math.max(20, Math.round(Math.abs(to - from) / 4));
      for (let i = 1; i <= n; i++) {
        const e = i / n,
          x = from + (to - from) * (e < 0.5 ? 2 * e * e : 1 - (2 - 2 * e) ** 2 / 2);
        await d.ask('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: P[1], button: 'left', buttons: 1 });
        P = [x, P[1]];
        await nap(16);
      }
    },
    drop = async () => {
      await nap(500);
      await d.ask('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: P[0],
        y: P[1],
        button: 'left',
        clickCount: 1,
      });
    };
  {
    const b = await at('.draftpad');
    await glide(b[4] + b[2] * 0.72, b[5] + 60, 800);
    await nap(400);
    await press();
  }
  await nap(1700);
  await go('#offers .figure.open', 700);
  {
    const wide = Math.min(240, (await at('#offers .contract'))[2] - 158),
      x = P[0];
    await draw(x, x - (wide * (0.5 - plan.v)) / 0.95);
    await drop();
  }
  await nap(1300);
  // A clause struck out: over its words the line shows, and pressed, it stays
  {
    const q = await d.run(() => {
      const c = [...document.querySelectorAll('#offers .contract .clause')][2],
        r = document.createRange();
      r.selectNodeContents(c.querySelector('.says'));
      const b = r.getClientRects()[0];
      return [b.x + 34, b.y + b.height / 2];
    });
    await glide(q[0], q[1], 700);
    await nap(700);
    await press();
    await nap(1300);
    await press();
    await nap(1000);
  }
  // A line written in, from our own slip
  await go('#offers .adds', 700);
  await nap(250);
  await press();
  await nap(900);
  await go('#offers .choices [data-tick^=give]', 500);
  await nap(400);
  await press();
  await nap(1100);
  if (plan.cash) {
    const q = await d.run(() => {
      const e = [...document.querySelectorAll('#offers .added .figure.open')].at(-1),
        b = e.getBoundingClientRect();
      return [b.x + b.width / 2, b.y + b.height / 2];
    });
    await glide(q[0], q[1], 500);
    await press();
    await nap(450);
    await d.run(v => {
      document.activeElement.value = v;
    }, String(plan.cash));
    await nap(350);
    await d.key('Enter');
    await nap(900);
  }
  // Sent, answered, and agreed
  await go('#rack [data-act=terms]', 800);
  await nap(250);
  await press();
  await nap(250);
  {
    const L = await at('#offers .contract');
    await glide(L[0] + 80, L[1] + 130, 800);
    await nap(400);
    await press();
  }
  await nap(4200);
  if (await d.run(() => document.querySelector('#rack [data-act=agree]').getAttribute('aria-disabled') === 'false')) {
    await go('#rack [data-act=agree]', 800);
    await nap(200);
    await press();
    await nap(250);
    const L = await at('#offers .contract');
    await glide(L[0] + 60, L[1] + 40, 800);
    await nap(400);
    await press();
    await nap(3000);
  }
  cast = false;
  await d.ask('Page.stopScreencast');
  await d.shot(name + '-last');
  console.log('problems', JSON.stringify(await d.run(() => game.problems)).slice(0, 600));
} catch (e) {
  console.error(e.stack);
  await d.shot(name + '-error').catch(() => {});
}
await d.close();
srv.kill();
if (frames.length > 20) {
  const t0 = frames[0][0],
    T = frames.map(f => Math.round((f[0] - t0) * 1000));
  console.log(frames.length, 'frames in', (T.at(-1) / 1000).toFixed(1), 's');
  const web = http
      .createServer((q, r) => {
        const i = +q.url.slice(1);
        if (q.url === '/') {
          r.writeHead(200, { 'content-type': 'text/html' });
          return r.end('<body style="margin:0">');
        }
        r.writeHead(200, { 'content-type': 'image/jpeg' });
        r.end(Buffer.from(frames[i]?.[1] || '', 'base64'));
      })
      .listen(1983),
    p = await drive('http://127.0.0.1:1983/', { w, h, limit: 280, quiet: true });
  const { type, data } = await p.run(
    async (T, w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      document.body.append(c);
      const x = c.getContext('2d'),
        type = ['video/mp4;codecs=avc1.640028', 'video/webm;codecs=vp9', 'video/webm'].find(t =>
          MediaRecorder.isTypeSupported(t),
        ),
        load = async i => createImageBitmap(await (await fetch('/' + i)).blob()),
        ahead = new Map();
      const get = i => {
        if (!ahead.has(i)) ahead.set(i, load(i));
        return ahead.get(i);
      };
      for (let i = 0; i < 40; i++) get(i);
      x.drawImage(await get(0), 0, 0, w, h);
      const rec = new MediaRecorder(c.captureStream(60), { mimeType: type, videoBitsPerSecond: 14e6 }),
        parts = [];
      rec.ondataavailable = e => parts.push(e.data);
      const over = new Promise(r => (rec.onstop = r));
      rec.start(500);
      const t0 = performance.now();
      let k = 0;
      while (k < T.length - 1) {
        await new Promise(requestAnimationFrame);
        const t = performance.now() - t0;
        let n = k;
        while (n + 1 < T.length && T[n + 1] <= t) n++;
        if (n !== k) {
          for (let i = n; i < Math.min(T.length, n + 40); i++) get(i);
          x.drawImage(await get(n), 0, 0, w, h);
          for (let i = k; i < n; i++) {
            ahead.get(i)?.then(b => b.close());
            ahead.delete(i);
          }
          k = n;
        }
      }
      await new Promise(r => setTimeout(r, 400));
      rec.stop();
      await over;
      const b = new Uint8Array(await new Blob(parts).arrayBuffer());
      let s = '';
      for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
      return { type, data: btoa(s) };
    },
    T,
    w,
    h,
  );
  for (let k = 0; k * 2500 < T.at(-1); k++) {
    const i = T.findLastIndex(t => t <= k * 2500);
    fs.writeFileSync(
      path.join(OUT, 'paper', `${name}-${String(k).padStart(2, '0')}.jpg`),
      Buffer.from(frames[i][1], 'base64'),
    );
  }
  const file = path.join(OUT, name + (type.includes('mp4') ? '.mp4' : '.webm'));
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(file, (fs.statSync(file).size / 1e6).toFixed(1), 'MB', type);
  if (type.includes('mp4'))
    await new Promise(r =>
      spawn(
        '/usr/bin/avconvert',
        ['-p', 'PresetPassthrough', '--replace', '-s', file, '-o', file.replace('.mp4', '-whole.mp4')],
        { stdio: 'ignore' },
      )
        .on('error', r)
        .on('exit', c => {
          if (c === 0) fs.renameSync(file.replace('.mp4', '-whole.mp4'), file);
          else console.log('left in pieces', c);
          r();
        }),
    ); // the recorder writes it in pieces, and players then misread its length
  // Does it play? Open it, go through it, and look at a frame near the end
  frames.length = 0;
  web.removeAllListeners('request');
  web.on('request', (q, r) => {
    if (q.url === '/v') {
      r.writeHead(200, { 'content-type': type.split(';')[0], 'content-length': fs.statSync(file).size });
      return fs.createReadStream(file).pipe(r);
    }
    r.writeHead(200, { 'content-type': 'text/html' });
    r.end('<body style="margin:0;background:#000"><video src="/v" muted></video>');
  });
  await p.ask('Page.navigate', { url: 'http://127.0.0.1:1983/' });
  await nap(800);
  console.log(
    'plays:',
    JSON.stringify(
      await p.run(async () => {
        const v = document.querySelector('video');
        await v.play();
        await new Promise(r => setTimeout(r, 1500));
        const a = v.currentTime;
        v.pause();
        return { seconds: v.duration, size: [v.videoWidth, v.videoHeight], after: a, error: v.error?.message };
      }),
    ),
  );
  await p.close();
  web.close();
}
process.exit(0);
