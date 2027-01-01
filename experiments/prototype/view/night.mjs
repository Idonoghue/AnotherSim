// Street lamps after dark. Their light on the ground and the walls is one picture seen from above, drawn anew for
// wherever the camera is; the haze round each lamp is laid over the finished picture.
const V = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n',
  TALL = 3.3,
  SIZE = 768;
// What the streets are lit with. hue: colour and strength of its light on the ground; haze: of the glow round the lamp;
// reach: metres. Gas is weak and a little green. When a town gets its electric light, this is the one line to change.
export const LAMPS = {
    gas: { hue: [0.86, 0.98, 0.56], haze: [0.62, 0.74, 0.4], reach: 14 },
    electric: { hue: [2.1, 1.9, 1.45], haze: [1.5, 1.4, 1.15], reach: 22 },
  },
  POWER = 'gas',
  STREET = LAMPS[POWER],
  REACH = STREET.reach;
const POOL =
  V +
  `layout(location=0) in vec4 at; uniform vec4 lampAt; out vec2 q; flat out vec4 L; void main() { vec2 c = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.; q = c * ${REACH}.; L = vec4(at.xy - lampAt.xy, at.zw); gl_Position = vec4((L.xy + q) * lampAt.z * 2. - 1., 0., 1.); }`;
const LIGHT =
  V +
  `in vec2 q; flat in vec4 L; out vec4 o; void main() { float d = length(q), k = clamp(1. - d / ${REACH}., 0., 1.), w = L.w * k * k * 8. / (d * d + 8.); if (w < .001) discard; o = vec4(w, w * L.xy, w * L.z); }`;
const HALO =
  V +
  `layout(location=0) in vec4 at; uniform mat4 M; uniform vec3 eye, fwd; uniform float ppm; uniform vec2 view; out vec2 q; out float dep, near; void main() { vec2 c = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.; vec4 o = M * vec4(at.xyz, 1.); float r = max(2.6, 11. / ppm) * sqrt(at.w); near = min(1., r * ppm / 40.); o.xy += c * r * ppm / view * 2.; q = c; dep = dot(at.xyz - eye, fwd); gl_Position = vec4(o.xy, 0., 1.); }`;
const HAZE =
  V +
  `in vec2 q; in float dep, near; uniform sampler2D depthT; uniform float lamp; out vec4 o; void main() { float d = length(q); if (d >= 1.) discard; float z = texelFetch(depthT, ivec2(gl_FragCoord.xy), 0).r, clear = z == 0. ? 1. : clamp(((z - .5) * 8000. - dep) / 2. + 1.2, 0., 1.), k = 1. - d, a = (k * k * k * mix(.3, .16, near) + pow(k, 14.) * mix(1.9, .5, near)) * clear * lamp; o = vec4(vec3(${STREET.haze.map(v => v.toFixed(3)).join(', ')}) * a, 0.); }`;
export class Night {
  constructor(g) {
    this.g = g;
    const gl = g.gl;
    this.pool = g.prog(POOL, LIGHT);
    this.halo = g.prog(HALO, HAZE);
    this.buf = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
    this.n = 0;
    this.none = g.scratch('no lamps', () => {
      const t = g.tex(1, 1, gl.RGBA16F, 0, true),
        f = g.fbo([t]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.clearBufferfv(gl.COLOR, 0, new Float32Array(4));
      g.free(f);
      return t;
    });
  }
  // The lamplighter begins half an hour before dusk, so they come on one after another, those nearest each other in
  // turn; lamps() is in that order. part: how far he has got, 0 to 1.
  update(town, { mid }, r, lamp, part = 1) {
    const { g } = this,
      gl = g.gl;
    if (!(lamp > 0)) {
      if (this.t) {
        g.free(this.f, this.t, this.f2, this.t2);
        this.t = this.f = this.t2 = this.f2 = null;
      }
      this.n = 0;
      return { lampT: this.none, lampAt: [0, 0, 1, 0] };
    }
    if (!this.t) {
      [this.t, this.t2] = [0, 1].map(() => g.tex(SIZE, SIZE, gl.RGBA16F, 0, true));
      [this.f, this.f2] = [this.t, this.t2].map(t => g.fbo([t]));
      this.key = '';
    } // two: the light of a moment ago is still wanted, see slowly() in stage.mjs
    const R = Math.max(40, r * 1.05),
      at = [mid[0] - R, mid[1] - R, 1 / (2 * R), 0],
      all = town.lamps(),
      done = Math.ceil(all.length * part),
      last = Math.round((all.length * part - done + 1) * 20) / 20 /* how far the flame of the last one is turned up */,
      key = [town.place, town.version, done, last, ...at].join();
    if (key !== this.key) {
      this.key = key;
      [this.t, this.t2, this.f, this.f2] = [this.t2, this.t, this.f2, this.f];
      const near = [],
        L = done < all.length ? all.slice(0, done) : all;
      for (const [x, y, z, k] of L.map((q, i) => (i === done - 1 && last < 1 ? [q[0], q[1], q[2], q[3] * last] : q)))
        if (Math.abs(x - mid[0]) < R + REACH && Math.abs(y - mid[1]) < R + REACH) near.push(x, y, z + TALL, k);
      this.n = near.length / 4;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(near), gl.DYNAMIC_DRAW);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.f);
      gl.viewport(0, 0, SIZE, SIZE);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearBufferfv(gl.COLOR, 0, new Float32Array(4));
      if (this.n) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        g.use(this.pool, { lampAt: at });
        gl.bindVertexArray(this.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
        gl.disable(gl.BLEND);
      }
    }
    return { lampT: this.t, lampAt: at };
  }
  // Drawn into the finished picture, under the smoke.
  glow(stage, { curr, cam }) {
    if (!this.n) return;
    const { g } = this,
      gl = g.gl,
      { w, h, F } = stage;
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.rgb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    g.use(this.halo, {
      M: curr,
      eye: cam.mid,
      fwd: cam.fwd,
      ppm: cam.ppm,
      view: [w, h],
      depthT: stage.depthT,
      lamp: stage.L.lamp,
    });
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.disable(gl.BLEND);
  }
}
