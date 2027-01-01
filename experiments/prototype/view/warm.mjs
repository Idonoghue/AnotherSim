// Getting the graphics programs ready while the page goes on. Two things take long, and both would stop everything if
// they were left to the first picture:
//  1  Compiling. The driver does it to one side, so ask now and then which are done (pending() in gl.mjs), and never
//  wait for one.
//  2  The first drawing with each, 10 to 300 ms. So every program draws here once, one at a time, into targets like
//  those it will have. No pixel of it is ever worked out.
export const nap = ms => new Promise(yes => setTimeout(yes, ms));
export async function until(g, list) {
  for (;;) {
    await g.passed();
    if (!g.pending(list)) return;
    await nap(15);
  }
}
// cast: [program, the formats of what it draws into (null for a gap), 'depth' if it is tested, 'blend' if it is laid
// over, 'mesh' if it draws corners from a buffer]. told(part): how far it is.
export async function rehearse(g, cast, told = () => {}) {
  const { gl } = g,
    made = new Map(),
    own = [],
    tex = f => {
      const t = g.tex(1, 1, f);
      own.push(t);
      return t;
    },
    all = cast.length;
  const target = (formats, depth) => {
    const k = formats.join() + depth;
    if (!made.has(k)) {
      const f = g.fbo(
        formats.map(f => f && tex(f)),
        depth ? tex(gl.DEPTH_COMPONENT24) : null,
      );
      own.push(f);
      made.set(k, f);
    }
    return made.get(k);
  };
  gl.vertexAttribI4ui(4, 0, 0, 0, 0);
  const mesh = g.uploadPacked({ buf: new ArrayBuffer(60), n: 3, mats: null, lo: [0, 0, 0], hi: [0, 0, 0] });
  for (const left = [...cast]; left.length;) {
    const i = left.findIndex(([p]) => !g.pending([p]));
    if (i < 0) {
      await nap(15);
      await g.passed();
      continue;
    }
    const [[p, formats, ...how]] = left.splice(i, 1);
    p.u;
    await nap(0); // asks how compiling went, and for the names of everything the program reads
    gl.bindFramebuffer(gl.FRAMEBUFFER, target(formats, how.includes('depth')));
    gl.viewport(0, 0, 1, 1);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(4, 4, 1, 1);
    /* beside the target: with nothing set, some of these would go round for ever */ gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl[how.includes('depth') ? 'enable' : 'disable'](gl.DEPTH_TEST);
    gl[how.includes('blend') ? 'enable' : 'disable'](gl.BLEND);
    gl.useProgram(p);
    let unit = 0;
    for (const [k, { l, t }] of p.uniforms) {
      const flat = t === gl.SAMPLER_2D || t === gl.UNSIGNED_INT_SAMPLER_2D || t === gl.SAMPLER_2D_SHADOW,
        deep = t === gl.SAMPLER_3D || t === gl.SAMPLER_2D_ARRAY_SHADOW;
      if (!flat && !deep) continue;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(flat ? gl.TEXTURE_2D : t === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D_ARRAY, null);
      gl.uniform1i(l, (p.u[k].unit = unit++));
    }
    gl.bindVertexArray(how.includes('mesh') ? mesh.vao : g.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    await g.passed();
    told(1 - left.length / all);
  }
  gl.deleteBuffer(mesh.vbo);
  gl.deleteVertexArray(mesh.vao);
  g.free(own);
}
