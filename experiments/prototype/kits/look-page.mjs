// The browser half of look-land.mjs: draws each job until it settles, and times it properly on a Mac.
const post = (u, b) => fetch(u, { method: 'POST', body: b });
try {
  const times = {};
  let gpu;
  for (const [i, j] of (await (await fetch('/jobs')).json()).entries()) {
    const dir = (j.old ? '/old' : '') + '/buildings/',
      [{ Gpu }, { district }, { loadTown }, { sunDir }] = await Promise.all(
        ['gpu', 'orbit-gl', 'orbit-town', 'camera'].map(f => import(dir + f + '.mjs')),
      );
    // sync() alone reads a target nothing drew to and does not wait here. See README.md.
    class G extends Gpu {
      sync() {
        const gl = this.gl;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.target('sync', 1, 1).f);
        gl.clearBufferfv(gl.COLOR, 0, new Float32Array([1, 0, 0, 1]));
        super.sync();
      }
    }
    const g = new G(document.createElement('canvas')),
      c = await (await fetch('/buildings/bounce.json')).json().catch(() => ({}));
    if (c.blk) {
      g.blk = c.blk;
      g.gnd = c.gnd;
    }
    gpu = g.name;
    const bytes = await (await fetch('/pack/' + i)).arrayBuffer(),
      light = sunDir(j.turn);
    const s = district(g, null, {
      w: j.w,
      h: j.h,
      zoom: j.zoom,
      scale: j.scale,
      town: r => loadTown(g, bytes, r),
      sunAt: () => light,
      turnAt: () => j.turn,
      checks: j.checks || {},
    });
    s.reset();
    let r;
    for (let k = 0; k < 40; k++) r = s.draw(k / 30, false);
    g.sync();
    if (j.time) {
      const a = [];
      for (let k = 0; k < 30; k++) {
        const t = performance.now();
        r = s.draw(2 + k / 30, false);
        g.sync();
        a.push(performance.now() - t);
      }
      a.sort((x, y) => x - y);
      times[j.name] = +a[15].toFixed(1);
    }
    const img = g.read(r.output),
      e = g.gl.getError();
    if (e) throw Error('GL error ' + e);
    await post(`/save?name=${j.name}&w=${img.w}&h=${img.h}`, img.data);
    g.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  await post('/done', JSON.stringify({ gpu, times }));
} catch (e) {
  await post('/done', JSON.stringify({ error: String(e.stack || e) }));
}
