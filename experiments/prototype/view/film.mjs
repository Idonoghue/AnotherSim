// Two short films of how the picture moves, into out/<name>.mp4, 1280 x 720. No other tools than Chrome and, on a Mac,
// avconvert.
//   node gpu.mjs node view/film.mjs woods <old prototype folder> [new prototype folder]    a hand zooms and tilts over
//   a wood in June, the old version left and the new one right
//   node gpu.mjs node view/film.mjs day [prototype folder]                                 from before sunset over
//   Marrable to after sunrise, at eight times its speed
// Chrome sends the frames it shows with their times (as in page/test-film.mjs); a second page plays them on a canvas
// and records that.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { drive, nap, OUT } from '../page/drive.mjs';
const [what = 'woods', ...dirs] = process.argv.slice(2),
  HERE = path.join(import.meta.dirname, '..'),
  PORT = 1924,
  W = 1280,
  H = 720,
  WOOD = [6850, 3350],
  MAC = process.platform === 'darwin';

// One game, filmed. act(d) does what is to be seen; every: one in so many of the frames shown.
async function film(dir, query, ready, act, every = 1) {
  const srv = spawn(
      process.execPath,
      [path.join(dir, 'page', 'serve.mjs'), '--trial', '--keep', '--port', String(PORT)],
      { stdio: 'ignore' },
    ),
    over = () => srv.kill();
  process.on('exit', over);
  await nap(1200);
  const d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?go=marrable${query}`, {
      w: W,
      h: H,
      quiet: true,
      limit: 420,
    }),
    F = [];
  try {
    await d.until(() => window.game?.ready && game.cam.mode === '3d', 120000);
    await nap(3000);
    await ready(d);
    let on = true;
    d.on('Page.screencastFrame', p => {
      if (on) F.push([p.metadata.timestamp, p.data]);
      d.ask('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
    });
    await d.ask('Page.startScreencast', {
      format: 'jpeg',
      quality: 92,
      maxWidth: W,
      maxHeight: H,
      everyNthFrame: every,
    });
    const mark = await act(d);
    on = false;
    await d.ask('Page.stopScreencast');
    console.log(
      dir,
      F.length,
      'frames,',
      JSON.stringify(mark),
      'faults',
      JSON.stringify(await d.run(() => game.problems)).slice(0, 300),
    );
  } finally {
    await d.close();
    srv.kill();
    process.off('exit', over);
    await nap(800);
  }
  const t0 = F[0][0];
  return F.map(([t, data]) => ({ t: (t - t0) * 1000, data }));
}
// Several strips of frames side by side: [{ frames, sx }], each a slice of the picture w wide from sx on, with a word
// over it.
async function put(name, strips, seconds, speed = 1) {
  const srv = http
    .createServer((q, r) => {
      const [, i, k] = q.url.split('/');
      if (!k) {
        r.writeHead(200, { 'content-type': 'text/html' });
        return r.end('<body style="margin:0">');
      }
      r.writeHead(200, { 'content-type': 'image/jpeg' });
      r.end(Buffer.from(strips[i].frames[k]?.data || '', 'base64'));
    })
    .listen(0, '127.0.0.1');
  await new Promise(r => srv.on('listening', r));
  const at = `http://127.0.0.1:${srv.address().port}/`,
    p = await drive(at, { w: W, h: H, limit: 300, quiet: true });
  const { type, data } = await p.run(
    async (S, W, H, ms, speed) => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      document.body.append(c);
      const x = c.getContext('2d'),
        type = ['video/mp4;codecs=avc1.640028', 'video/webm;codecs=vp9'].find(t => MediaRecorder.isTypeSupported(t)),
        w = W / S.length,
        kept = S.map(() => new Map());
      const get = (s, i) => {
          if (!kept[s].has(i))
            kept[s].set(
              i,
              fetch(`/${s}/${i}`)
                .then(r => r.blob())
                .then(createImageBitmap),
            );
          return kept[s].get(i);
        },
        now = S.map(() => -1),
        show = async t => {
          for (const [s, q] of S.entries()) {
            let i = Math.max(0, now[s]);
            while (i + 1 < q.T.length && q.T[i + 1] <= t * speed) i++;
            for (let k = i; k < Math.min(q.T.length, i + 30); k++) get(s, k);
            if (i === now[s]) continue;
            const b = await get(s, i);
            x.drawImage(b, q.sx, 0, w, H, s * w, 0, w, H);
            for (const [k, v] of kept[s])
              if (k < i) {
                v.then(b => b.close());
                kept[s].delete(k);
              }
            now[s] = i;
            if (q.say) {
              x.font = '600 22px Georgia, serif';
              x.fillStyle = 'rgba(20,14,6,.55)';
              x.fillRect(s * w + 14, 14, x.measureText(q.say).width + 24, 36);
              x.fillStyle = '#f4ecd2';
              x.fillText(q.say, s * w + 26, 39);
            }
            if (s) {
              x.fillStyle = '#f4ecd2';
              x.fillRect(s * w - 1, 0, 2, H);
            }
          }
        };
      await show(0);
      const rec = new MediaRecorder(c.captureStream(60), { mimeType: type, videoBitsPerSecond: 8e6 }),
        parts = [];
      rec.ondataavailable = e => parts.push(e.data);
      const over = new Promise(r => (rec.onstop = r));
      rec.start(500);
      const t0 = performance.now();
      for (let t = 0; t < ms;) {
        await new Promise(requestAnimationFrame);
        t = performance.now() - t0;
        await show(t);
      }
      rec.stop();
      await over;
      const b = new Uint8Array(await new Blob(parts).arrayBuffer());
      let s = '';
      for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
      return { type, data: btoa(s) };
    },
    strips.map(q => ({ T: q.frames.map(f => Math.round(f.t)), sx: q.sx || 0, say: q.say })),
    W,
    H,
    seconds * 1000,
    speed,
  );
  const file = path.join(OUT, name + (type.includes('mp4') ? '.mp4' : '.webm'));
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  if (MAC && type.includes('mp4'))
    await new Promise(r =>
      spawn(
        '/usr/bin/avconvert',
        ['-p', 'PresetPassthrough', '--replace', '-s', file, '-o', file.replace('.mp4', '-whole.mp4')],
        { stdio: 'ignore' },
      )
        .on('error', r)
        .on('exit', c => {
          if (c === 0) fs.renameSync(file.replace('.mp4', '-whole.mp4'), file);
          r();
        }),
    ); // the recorder writes it in pieces, and players then misread its length
  // Does it play, how long is it, and what is in it at three moments?
  srv.removeAllListeners('request');
  srv.on('request', (q, r) => {
    if (q.url === '/v') {
      const size = fs.statSync(file).size,
        m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''),
        a = m ? +m[1] : 0,
        z = m?.[2] ? +m[2] : size - 1;
      r.writeHead(m ? 206 : 200, {
        'content-type': type.split(';')[0],
        'accept-ranges': 'bytes',
        'content-length': z - a + 1,
        ...(m ? { 'content-range': `bytes ${a}-${z}/${size}` } : {}),
      });
      return fs.createReadStream(file, { start: a, end: z }).pipe(r);
    }
    r.writeHead(200, { 'content-type': 'text/html' });
    r.end('<body style="margin:0;background:#000"><video src="/v" muted></video>');
  });
  await p.ask('Page.navigate', { url: at });
  await nap(900);
  for (const k of [0.2, 0.5, 0.8]) {
    const m = await p.run(async k => {
      const v = document.querySelector('video');
      if (v.readyState < 1) await new Promise(r => (v.onloadedmetadata = r));
      v.currentTime = v.duration * k;
      await new Promise(r => {
        v.onseeked = r;
        setTimeout(r, 3000);
      });
      return { seconds: v.duration, size: [v.videoWidth, v.videoHeight], at: v.currentTime, error: v.error?.message };
    }, k);
    console.log(file, (fs.statSync(file).size / 1e6).toFixed(1), 'MB', JSON.stringify(m));
    await nap(200);
    await p.shot(`${name}-${k * 10}`);
  }
  await p.close();
  srv.close();
}

if (what === 'woods') {
  const ready = async d => {
    await d.run(
      (x, y) => {
        document.querySelectorAll('body > *:not(#stage)').forEach(e => {
          e.style.visibility = 'hidden';
        });
        game.view.sky({ season: 5.5, hour: 15 });
        const c = game.cam;
        c.glide = null;
        c.want.ppm = 1.1;
        c.want.tilt = 0;
        game.view.look({ x, y, ppm: 1.1, tilt: 0 });
      },
      ...WOOD,
    );
    await d.key('0', { code: 'Digit0' });
    await nap(9000);
  };
  // Bursts of the wheel as a hand makes them, through the page's own camera: in, a tilt there and back, and out again
  const act = d =>
    d.run(async () => {
      const c = game.cam,
        nap = ms => new Promise(r => setTimeout(r, ms)),
        t0 = performance.now(),
        turn = async (k, n) => {
          for (let i = 0; i < n; i++) {
            c.zoom(k, innerWidth / 2, innerHeight / 2);
            await nap(45);
          }
        };
      await nap(900);
      for (let i = 0; i < 6; i++) {
        await turn(1.08, 5);
        await nap(1050);
      }
      for (const tilt of [12, -14, 0]) {
        c.want.tilt = tilt;
        await nap(900);
      }
      for (let i = 0; i < 6; i++) {
        await turn(1 / 1.08, 5);
        await nap(1050);
      }
      await nap(1200);
      return { seconds: (performance.now() - t0) / 1000, ppm: c.want.ppm, near: game.view.stats.near };
    });
  const [old, now = HERE] = dirs;
  const a = await film(old, '&paper=0', ready, act),
    b = await film(now, '&paper=0', ready, act),
    last = Math.min(a.at(-1).t, b.at(-1).t) / 1000;
  await put(
    'film-woods',
    [
      { frames: a, sx: W / 4, say: 'before' },
      { frames: b, sx: W / 4, say: 'now' },
    ],
    Math.min(24.5, last),
  );
} else {
  const { dayLong } = await import('./sky.mjs'),
    M = 5.5,
    start = 12.1 + dayLong(M) - 0.85;
  const ready = async d => {
    await d.run(h => {
      game.view.sky({ season: 5.5, hour: h });
      const c = game.cam,
        m = game.world.places.marrable.centre;
      c.glide = null;
      c.want.ppm = 5;
      game.view.look({ x: m[0], y: m[1], ppm: 5 });
      document.querySelector('#notice').hidden = true;
    }, start);
    await nap(7000);
    await d.key('1', { code: 'Digit1' });
    await nap(300);
  };
  const a = await film(
    dirs[0] || HERE,
    '&day=1',
    ready,
    async d => {
      const from = await d.run(() => game.view.sky().hour);
      await nap(199000);
      return { from, to: await d.run(() => game.view.sky().hour) };
    },
    6,
  );
  await put('film-day', [{ frames: a }], Math.min(24.7, a.at(-1).t / 8000), 8);
}
process.exit(0);
