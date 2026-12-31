// Walks from Holm Weir to Marrable along the road, without the map.   node ../gpu.mjs node test-travel.mjs [fresh]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const PORT = 1999,
  srv = spawn(
    process.execPath,
    [
      path.join(import.meta.dirname, 'serve.mjs'),
      '--trial',
      '--port',
      String(PORT),
      ...(process.argv.includes('fresh') ? [] : ['--keep']),
    ],
    { stdio: ['ignore', 'inherit', 'inherit'] },
  );
await nap(900);
const d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?at=holm`, {
  limit: 400,
  quiet: true,
});
try {
  const t0 = Date.now();
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 300000);
  console.log('Holm after', Date.now() - t0, 'ms');
  await d.until(
    () =>
      ['holm', 'marrable'].every(p => game.server.places[p] === 'ready') ||
      (fetch('/state')
        .then(r => r.json())
        .then(s => {
          game.server = s;
        }),
      false),
    300000,
  );
  await nap(2000);
  const go = await d.run(async () => {
    const L = game.world.roads['marrable-holm'].pts.slice().reverse(),
      G = [],
      log = [];
    game.long.length = 0;
    let last = performance.now(),
      place = game.place;
    const len = L.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) : 0), 0);
    game.view.look({ ppm: 1.6 });
    game.cam.want.ppm = 1.6;
    for (let s = 0; s < len;) {
      await new Promise(requestAnimationFrame);
      const t = performance.now(),
        dt = t - last;
      last = t;
      G.push(dt);
      s += (260 * Math.min(dt, 50)) / 1000;
      let q = s,
        i = 1;
      while (i < L.length - 1 && q > Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]))
        ((q -= Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])), i++);
      const k = q / (Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) || 1),
        x = L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k,
        y = L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k;
      game.view.look({ x, y });
      if (Math.abs(s - len / 2) < 3) window.half = true;
      if (game.place !== place) {
        log.push(`${place} to ${game.place} at ${Math.round(s)} of ${Math.round(len)} m, ${game.view.sites.size} held`);
        place = game.place;
      }
    }
    G.sort((a, b) => a - b);
    return {
      log,
      median: +G[G.length >> 1].toFixed(1),
      p95: +G[Math.floor(G.length * 0.95)].toFixed(1),
      worst: Math.round(G.at(-1)),
      over50: G.filter(x => x > 50).length,
      long: game.long
        .slice(-12)
        .map(l => JSON.stringify(l))
        .join(' '),
      MB: Math.round(game.view.stats.bytes / 1e6),
      scale: game.view.scale,
    };
  });
  console.log(
    'frames',
    JSON.stringify(
      await d.run(() => {
        const v = game.view,
          o = {},
          was = game.cam.spot(),
          L = game.world.roads['marrable-holm'].pts,
          spots = { town: null, between: L[L.length >> 1] };
        for (const k in spots)
          for (const ppm of [1.2, 2.6])
            for (const s of [1, 0.42]) {
              if (spots[k]) v.look({ x: spots[k][0], y: spots[k][1], ppm });
              else v.look({ ppm });
              v.scale = s;
              const cpu = [],
                all = [];
              for (let i = 0; i < 24; i++) {
                v.wake();
                const t = performance.now();
                v.frame(t);
                const u = performance.now();
                v.gpu.sync();
                cpu.push(u - t);
                all.push(performance.now() - t);
              }
              cpu.sort((a, b) => a - b);
              all.sort((a, b) => a - b);
              o[`${k} ${ppm} px/m, scale ${s}`] =
                `${cpu[12].toFixed(1)} calls, ${all[12].toFixed(1)} in all, ${(v.stats.tris / 1e6).toFixed(1)}M`;
            }
        v.scale = 0;
        v.look(was);
        return o;
      }),
      null,
      1,
    ),
  );
  console.log(JSON.stringify(go));
  await nap(1500);
  await d.shot('travel-1-marrable');
  await d.run(() => {
    const L = game.world.roads['marrable-holm'].pts,
      p = L[L.length >> 1];
    game.view.look({ x: p[0], y: p[1], ppm: 1.2 });
    game.cam.want.ppm = 1.2;
  });
  await nap(3500);
  await d.shot('travel-2-between');
  console.log(
    'where',
    await d.run(() => document.querySelector('#where').textContent),
    JSON.stringify(await d.run(() => game.problems)).slice(0, 1200),
  );
} catch (e) {
  console.error(e.message);
  await d.shot('travel-error');
  console.log(JSON.stringify(await d.run(() => window.game?.problems)).slice(0, 1500));
}
await d.close();
srv.kill();
process.exit(0);
