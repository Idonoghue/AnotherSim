// The awkward things: picking, a lost graphics card, a building that can't be raised, an old save, years going by at
// 1080p.   node tools/test.mjs hard
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'go=marrable&paper=0',
  w: 1920,
  h: 1080,
  async run(t) {
    const { d, ok, still, months, nap } = t,
      in3d = id => d.until(id => window.game?.ready && game.cam.mode === '3d' && game.place === id, 300000, id);
    const pace = async (name, f) => {
      await d.run(() => {
        game.long.length = 0;
        window.gaps = [];
        let l = 0;
        window.tick = t => {
          if (l) gaps.push(t - l);
          l = t;
          if (window.tick) requestAnimationFrame(window.tick);
        };
        requestAnimationFrame(window.tick);
      });
      await f();
      console.log(
        name.padEnd(26),
        JSON.stringify(
          await d.run(() => {
            window.tick = null;
            const a = gaps.sort((x, y) => x - y);
            return {
              frames: a.length,
              median: +a[a.length >> 1].toFixed(1),
              p95: +a[Math.floor(a.length * 0.95)].toFixed(1),
              worst: +a.at(-1).toFixed(1),
              over50: a.filter(x => x > 50).length,
              scale: game.view?.scale,
              long: game.long
                .slice(0, 8)
                .map(l => JSON.stringify(l))
                .join(' '),
            };
          }),
        ),
      );
    };
    await still();
    const picks = () =>
      d.run(() => {
        const v = game.view,
          w = game.world,
          s = v.sites.get(game.place);
        let right = 0,
          hidden = 0,
          stray = 0,
          bad = [];
        for (const b of s.town.order) {
          const r = w.buildings[b.id];
          if (!r) {
            if (!b.id.startsWith('bake')) stray++;
            continue;
          }
          const q = v.project([
            (b.lo[0] + b.hi[0]) / 2 + s.at[0],
            (b.lo[1] + b.hi[1]) / 2 + s.at[1],
            b.lo[2] + 0.5 * (b.hi[2] - b.lo[2]),
          ]);
          if (q[0] < 5 || q[1] < 5 || q[0] > innerWidth - 5 || q[1] > innerHeight - 60) continue;
          const h = v.pick(...q);
          if (h.building === b.id) right++;
          else {
            hidden++;
            bad.push(`${r.kit} ${b.id}>${h.building && w.buildings[h.building].kit}`);
          }
        }
        const inPlot = s.town.order.filter(b => {
          const p = w.buildings[b.id] && w.plots[w.buildings[b.id].plot];
          if (!p) return false;
          const X = p.poly.map(q => q[0] - s.at[0]),
            Y = p.poly.map(q => q[1] - s.at[1]),
            x = (b.lo[0] + b.hi[0]) / 2,
            y = (b.lo[1] + b.hi[1]) / 2;
          return x > Math.min(...X) && x < Math.max(...X) && y > Math.min(...Y) && y < Math.max(...Y);
        }).length;
        return {
          right,
          hidden,
          stray,
          standOnTheirPlots: inPlot,
          of: s.town.order.filter(b => w.buildings[b.id]).length,
          bad: bad.slice(0, 6),
        };
      });
    const right = (what, p, least) => ok(what, p.right >= least && !p.hidden && p.standOnTheirPlots === p.of, p);
    right('the pointer finds what is drawn, and all stands on its plot', await picks(), 100);
    console.log(
      'sync cost',
      JSON.stringify(
        await d.run(() => {
          const v = game.view,
            a = [];
          for (let i = 0; i < 40; i++) {
            v.wake();
            const t = performance.now();
            v.frame(t);
            v.gpu.sync();
            a.push(performance.now() - t);
          }
          a.sort((x, y) => x - y);
          return {
            median: +a[20].toFixed(1),
            p95: +a[37].toFixed(1),
            size: v.stats.size,
            scale: v.scale,
            tris: v.stats.tris,
            MB: Math.round(v.stats.bytes / 1e6),
          };
        }),
      ),
    );
    await d.key('3', { code: 'Digit3' });
    await pace('half a year, still', () => nap(8000));
    await pace('panning as time runs', async () => {
      for (const [a, b] of [
        [1300, 700],
        [800, 1300],
      ]) {
        await d.drag(a, 600, b, 420, { steps: 50 });
        await nap(400);
      }
    });
    await d.key('0', { code: 'Digit0' });
    await months(30);
    await still();
    console.log(
      JSON.stringify(
        await d.run(() => ({
          t: game.world.t,
          edits: game.view.stats.edits,
          waiting: game.view.stats.waiting,
          monthMs: +game.monthMs.toFixed(1),
        })),
      ),
    );
    await d.shot('hard-1-years');
    // A building the kits can't raise must only be missing
    const odd = await d.run(async () => {
      const w = game.world,
        R = await import('../record.mjs'),
        p = game.desk.free('marrable')[0];
      const b = R.build(w, p.id, { kit: 'cottage' });
      b.kit = 'no such kit';
      game.view.follow(w);
      await new Promise(r => setTimeout(r, 1500));
      const said = game.problems.findLast(p => /no kit called/.test(p)),
        f = game.view.stats.frame;
      game.view.wake();
      await new Promise(r => setTimeout(r, 300));
      R.clear(w, b.id);
      game.view.follow(w);
      return { said, draws: game.view.stats.frame > f };
    });
    ok('a building that cannot be raised is only missing', !!odd.said && odd.draws, odd);
    // The graphics card gives up
    const was = await d.run(() => {
        const s = game.cam.spot();
        return [Math.round(s.x), Math.round(s.y)];
      }),
      t1 = Date.now();
    await d.run(() => {
      game.view.gpu.gl.getExtension('WEBGL_lose_context').loseContext();
    });
    await d.until(() => game.cam.mode === 'map', 10000);
    await d.shot('hard-2-lost');
    await in3d('marrable');
    console.log('back after a lost context in', Date.now() - t1, 'ms');
    await still();
    const is = await d.run(() => {
      const s = game.cam.spot();
      return [Math.round(s.x), Math.round(s.y)];
    });
    ok('a lost card comes back to the same spot', Math.hypot(is[0] - was[0], is[1] - was[1]) < 2, [was, is]);
    await d.shot('hard-3-back');
    // A game ten years on, loaded into a page that has only the 1904 drawings
    console.log(
      'old save',
      await d.run(async () => {
        const w = game.fresh(),
          sim = await import('../sim/index.mjs');
        for (let i = 0; i < 120; i++) sim.month(w);
        game.old = JSON.parse(JSON.stringify(w));
        return `${w.log.length} log lines`;
      }),
    );
    const t2 = Date.now();
    await d.run(() => game.desk.adopt(game.old));
    await d.until(() => !game.view.busy && !game.view.stats.waiting, 120000);
    console.log('Marrable caught up in', Date.now() - t2, 'ms; edits', await d.run(() => game.view.stats.edits));
    await still();
    await d.shot('hard-4-old');
    right('ten years on as well', await picks(), 1);
    const t3 = Date.now();
    d.run(() => {
      game.desk.jump({ place: 'holm' });
    });
    await in3d('holm');
    console.log('Holm, ten years on, after', Date.now() - t3, 'ms');
    await still();
    await d.shot('hard-5-holm');
    // The odd building is missed from afar as well, and the lost card is noted
    const id = odd.said?.match(/b\d+/)?.[0];
    await t.noProblems(new RegExp(`graphics card dropped|no such kit|seen from afar were missing.*: ${id}$`));
  },
};
await alone(import.meta, test);
