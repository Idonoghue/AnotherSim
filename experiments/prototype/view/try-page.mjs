// The browser half of try.mjs: a place of its own with a few plots, on an old pack.
import { open } from './index.mjs';
import * as R from '../record.mjs';
const w = R.empty(1);
R.addPlace(w, { id: 'try', name: 'Try', at: [0, 0], W: 760, D: 640 });
R.addParty(w, { id: 'landlords', name: 'Landlords', kind: 'person' });
try {
  const view = (window.view = await open(document.getElementById('c'), w, {
    tell: m => m.problem && console.log('problem', m.problem),
  }));
  await view.show('try', { ppm: 5 });
  (function loop(t) {
    view.follow(w);
    view.frame(t);
    requestAnimationFrame(loop);
  })(performance.now());
  window.world = w;
  // Frame times with a sync that waits, over frames that really draw
  window.report = () => {
    const a = [];
    for (let i = 0; i < 30; i++) {
      view.wake();
      const t = performance.now();
      view.frame(t);
      view.gpu.sync();
      a.push(performance.now() - t);
    }
    a.sort((x, y) => x - y);
    return {
      gpu: view.gpu.name,
      median: +a[15].toFixed(1),
      worst: +a[29].toFixed(1),
      gl: view.gpu.gl.getError(),
      ...view.stats,
    };
  };
  window.edit = async () => {
    const m = view.sites.get('try').town.mid,
      p = R.addPlot(w, {
        place: 'try',
        poly: [
          [m[0] - 6, m[1] - 13],
          [m[0] + 6, m[1] - 13],
          [m[0] + 6, m[1] + 13],
          [m[0] - 6, m[1] + 13],
        ],
        street: [1, 0, 0, 0],
        use: 'home',
      }),
      b = R.build(w, p.id, { kit: 'cottage', homes: 1, people: 4, built: 1890 }),
      t = performance.now();
    for (;;) {
      await new Promise(requestAnimationFrame);
      if (view.sites.get('try').town.items.has(b.id)) break;
      if (performance.now() - t > 15000) return 'never went up: ' + view.stats.problems.join(' | ');
    }
    return { upAfterMs: Math.round(performance.now() - t) };
  };
  window.ready = true;
} catch (e) {
  window.failed = String(e.stack || e);
}
