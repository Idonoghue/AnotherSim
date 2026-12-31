// A layer over the 3D picture. For every point of the finished picture the depth says which spot of land it stands
// over, and that spot's tone is laid on it: so a wash lies on ground, garden and roof alike, houses stand in front of
// what is behind them, and the drawing's own light and grain show through.
// Two steps. The plan: outlines drawn from straight above into a small picture turned with the camera, a point to a
// pixel, only when camera or answer has changed. The wash: one pass over the canvas, after stage.present().
// ASKED OF view/: a call of its own after the picture is on the canvas, stage.after = ({ stage, W, H }) => {}. Until
// then present() is wrapped here, on this one stage, and given back by close().
import { INK } from './washes.mjs';
import { triangles } from './shapes.mjs';
const V = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n',
  SCREEN = V + 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';
const PLAN = `uniform vec2 mid, right; uniform vec4 onto; uniform float ppm; // onto: half the plan's width, the least s in it, half its height, all in pixels
  vec4 place(vec2 p) { p -= mid; vec2 q = vec2(dot(p, right), dot(p, vec2(-right.y, right.x))) * ppm; return vec4(q.x / onto.x, (q.y - onto.y) / onto.z - 1., 0., 1.); }`;
const AREA =
    V +
    'layout(location=0) in vec2 at; layout(location=1) in vec2 off; layout(location=2) in vec4 c; out vec4 C;' +
    PLAN +
    'void main() { float w = length(off); C = c; gl_Position = place(w > 0. ? at + off / w * max(w, 1.7 / ppm) : at); }',
  FILL = V + 'in vec4 C; out vec4 o; void main() { o = C; }';
const EDGE =
  V +
  'layout(location=0) in vec2 at; layout(location=1) in vec2 off; layout(location=2) in vec4 c; uniform float reach; out float side; flat out float strong;' +
  PLAN +
  'void main() { side = c.x > .5 ? 1. : -1.; strong = c.y; gl_Position = place(at + off * reach / ppm); }';
const RULE =
  V +
  'in float side; flat in float strong; uniform float reach, thick; out vec4 o; void main() { float d = abs(side) * reach; o = vec4(strong * clamp(thick * .5 + .5 - d, 0., 1.), strong * pow(max(0., 1. - d / reach), 1.5), 0., 0.); }';
const LAY =
  V +
  `uniform sampler2D depthT, toneT, lineT, picT; uniform vec3 org; uniform vec4 hatchA, hatchB; uniform vec2 onto, phase, scale, size, tilt; uniform float ruled, faint; out vec4 o;
  // hatchA, hatchB: which way the hatching runs, along right, forward and up. A tone's fourth byte: 5 bits of strength, then one bit each for lines, cross and dots, so that a second hatching adds to the first. tilt: cosine and sine of the angle from straight down
  float at(ivec2 i) { return (texelFetch(depthT, i, 0).r - .5) * 8000.; }
  float rule(float q, float fade) { float a = abs(fract(q) - .5), b = abs(fract(q * .5) - .5) * 2.; float w = .62 / ruled; float all = 1. - smoothstep(w, w + 1.1 / ruled, .5 - a), odd = 1. - smoothstep(w, w + 1.1 / ruled, (.5 - abs(fract(q * .5) - .5)) * 2.); return mix(all, odd, fade); }
  void main() {
    vec2 c = gl_FragCoord.xy * scale, g = c - .5; ivec2 z = textureSize(depthT, 0), i = clamp(ivec2(floor(g)), ivec2(0), z - 2); vec2 f = clamp(g - vec2(i), 0., 1.);
    if (texelFetch(depthT, clamp(ivec2(c), ivec2(0), z - 1), 0).r == 0.) discard;
    float a = at(i), b = at(i + ivec2(1, 0)), d = at(i + ivec2(0, 1)), e = at(i + ivec2(1, 1)), px = 1. / org.z, span = max(max(a, b), max(d, e)) - min(min(a, b), min(d, e)); bool flat_ = span < 9. * px + .02;
    float t = flat_ ? mix(mix(a, b, f.x), mix(d, e, f.x), f.y) : f.y < .5 ? (f.x < .5 ? a : b) : (f.x < .5 ? d : e);
    vec3 n = normalize(vec3((b - a + e - d) * .5 * org.z, (d - a + e - b) * .5 * org.z, -1.)); // along right, up and forward
    float u = org.x + c.x * px, v = org.y + c.y * px, s = v * tilt.x + t * tilt.y, h = v * tilt.y - t * tilt.x, up = n.y * tilt.y - n.z * tilt.x, wall = flat_ ? 1. - smoothstep(.3, .55, abs(up)) : 0.;
    u -= wall * .45 * n.x; s -= wall * .45 * (n.y * tilt.x + n.z * tilt.y); // a wall stands on its plot's very edge: ask a little inside it
    vec2 q = vec2(u * org.z * onto.x + size.x * .5, (s * org.z * onto.x - onto.y)); if (any(lessThan(q, vec2(0.))) || any(greaterThanEqual(q, size))) discard;
    vec4 tone = texelFetch(toneT, ivec2(q), 0), line = textureLod(lineT, q / size, 0.); int code = int(tone.a * 255. + .5), hatch = code >> 5; float strong = (code & 31) == 0 ? 1. : float(code & 31) / 31.; if (code == 0 && line.r < .02) discard;
    vec3 pic = textureLod(picT, gl_FragCoord.xy * scale / vec2(z), 0.).rgb; float l = dot(pic, vec3(.3, .59, .11)); bool wash = dot(tone.rgb, vec3(1.)) > 0.;
    vec3 C = vec3(0.); float A = 0.; if (wash) { A = min(.92, strong * (1. + .35 * line.g)); C = tone.rgb * (.32 + 1.1 * l) * A; }
    if (hatch > 0) { vec3 p = vec3(u, s, h); float r = rule(dot(p, hatchA.xyz) + phase.x, hatchA.w); if (hatch > 1) { float r2 = rule(dot(p, hatchB.xyz) + phase.y, hatchA.w); r = (hatch & 2) != 0 ? max(r, r2) : r * r2 * 1.4; } r = min(1., r) * .78 * min(1., .35 + strong * 1.5); vec3 k = wash ? tone.rgb * .3 : vec3(${INK.map(v => (v / 255).toFixed(3))}); C = mix(C, k * (.5 + l), r); A = mix(A, 1., r); }
    float ink = line.r * (1. - wall) * faint; C = mix(C, vec3(${INK.map(v => (v / 255).toFixed(3))}) * (.6 + .5 * l), ink); A = mix(A, 1., ink); o = vec4(C, A);
  }`;

export class OnLand {
  constructor(view) {
    this.view = view;
    this.g = view.gpu;
    const { g } = this,
      gl = g.gl,
      stage = (this.stage = view.stage);
    this.areaP = g.prog(AREA, FILL);
    this.edgeP = g.prog(EDGE, RULE);
    this.layP = g.prog(SCREEN, LAY);
    this.on = false;
    this.sets = [this.array(), this.array()];
    this.key = '';
    this.was = stage.present;
    stage.present = this.mine = (...a) => {
      this.was.apply(stage, a);
      if (this.on) this.lay(a[0], a[1]);
    };
  }
  array() {
    const { gl } = this.g,
      vao = gl.createVertexArray(),
      vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    for (const [i, n, type, norm, at] of [
      [0, 2, gl.FLOAT, false, 0],
      [1, 2, gl.FLOAT, false, 8],
      [2, 4, gl.UNSIGNED_BYTE, true, 16],
    ]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, type, norm, 20, at);
    }
    gl.bindVertexArray(null);
    return { vao, vbo, n: 0 };
  }
  fill(set, L) {
    const { gl } = this.g,
      b = new ArrayBuffer(L.length * 20),
      f = new Float32Array(b),
      u = new Uint8Array(b);
    for (let i = 0; i < L.length; i++) {
      const v = L[i];
      f[i * 5] = v[0];
      f[i * 5 + 1] = v[1];
      f[i * 5 + 2] = v[2];
      f[i * 5 + 3] = v[3];
      u.set(v[4], i * 20 + 16);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, set.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
    set.n = L.length;
  }
  // The answer to be shown, or null. In region metres, whole: the card leaves out what isn't in sight
  set(L, lit) {
    this.on = !!L?.length;
    this.key = '';
    if (this.on) {
      const area = [],
        bare = [],
        edge = [],
        order = { field: 0, plot: 1, road: 2 };
      for (const s of [...L].sort((a, b) => order[a.kind] - order[b.kind] || !!b.wash.colour - !!a.wash.colour)) {
        const { colour, hatch } = s.wash,
          c = [
            ...(colour || [0, 0, 0]),
            (hatch && 16 << hatch) +
              (colour
                ? Math.round(31 * (s.kind === 'field' ? (lit ? 0.4 : 0.24) : s.kind === 'road' ? 0.6 : 0.52))
                : 0),
          ],
          into = colour ? area : bare;
        if (s.pts) {
          const h = s.wide / 2;
          for (let i = 1; i < s.pts.length; i++) {
            const a = s.pts[i - 1],
              b = s.pts[i],
              l = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (l < 0.01) continue;
            const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
              o = [-u[1] * h, u[0] * h],
              A = [a[0] - u[0] * h * 0.3, a[1] - u[1] * h * 0.3],
              B = [b[0] + u[0] * h * 0.3, b[1] + u[1] * h * 0.3],
              v = (p, m) => [p[0], p[1], o[0] * m, o[1] * m, c];
            into.push(v(A, -1), v(B, -1), v(B, 1), v(A, -1), v(B, 1), v(A, 1));
          }
          continue;
        }
        for (const i of triangles(s.poly)) into.push([s.poly[i][0], s.poly[i][1], 0, 0, c]);
        if (!colour) continue;
        const strong = s.kind === 'field' ? 120 : 255;
        for (let i = 0; i < s.poly.length; i++) {
          const a = s.poly[i],
            b = s.poly[(i + 1) % s.poly.length],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l < 0.01) continue;
          const o = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l],
            v = (p, m) => [p[0], p[1], o[0] * m, o[1] * m, [m > 0 ? 255 : 0, strong, 0, 0]];
          edge.push(v(a, -1), v(b, -1), v(b, 1), v(a, -1), v(b, 1), v(a, 1));
        }
      }
      this.solid = area.length;
      this.fill(this.sets[0], area.concat(bare));
      this.fill(this.sets[1], edge);
    }
    this.view.wake(2);
  }
  // Both plan pictures, as large as the view needs. Kept, and made again only when it needs more or much less
  room(w, h) {
    const { g } = this,
      gl = g.gl,
      [a, b] = [w, h].map(v => Math.min(4096, Math.ceil(v / 256) * 256));
    if (this.pw === a && this.ph >= b && this.ph <= b + 512) return;
    this.wipe();
    this.pw = a;
    this.ph = b;
    this.toneT = g.tex(a, b, gl.RGBA8);
    this.lineT = g.tex(a, b, gl.RG8, 0, true);
    this.toneF = g.fbo([this.toneT]);
    this.lineF = g.fbo([this.lineT]);
    this.key = '';
  }
  wipe() {
    if (this.pw) this.g.free(this.toneT, this.lineT, this.toneF, this.lineF);
    this.pw = this.ph = 0;
  }
  lay(W, H) {
    const { g, stage, view } = this,
      gl = g.gl,
      seen = stage.seen;
    if (!seen || !stage.last) return;
    const { cam, org, town } = seen,
      site = [...view.sites.values()].find(s => s.town === town);
    if (!site) return;
    const { right: r, up, fwd } = cam,
      co = -fwd[2],
      si = Math.hypot(fwd[0], fwd[1]),
      mid = [cam.mid[0] + site.at[0], cam.mid[1] + site.at[1]],
      f = [-r[1], r[0]],
      ppm = (W / stage.w) * cam.ppm,
      w = W / ppm,
      h = H / ppm;
    // How far forward and back the land in sight reaches: what stands high shows further back than the level middle,
    // what lies low nearer
    let lo = 0,
      hi = 0;
    const far = h / 2 / co;
    for (let j = -2; j <= 2; j++)
      for (let i = -1; i <= 1; i++) {
        const z =
          town.height(
            cam.mid[0] + (r[0] * i * w) / 2 + (f[0] * j * far) / 2,
            cam.mid[1] + (r[1] * i * w) / 2 + (f[1] * j * far) / 2,
          ) - cam.mid[2];
        if (z < lo) lo = z;
        if (z > hi) hi = z;
      }
    const s0 = -far - ((hi + 22) * si) / co,
      s1 = far - ((lo - 6) * si) / co,
      fit = Math.min(1, 4000 / Math.max(W, (s1 - s0) * ppm)),
      k = ppm * fit;
    this.room(Math.ceil(W * fit), Math.ceil((s1 - s0) * k));
    const onto = [this.pw / 2, s0 * k, this.ph / 2],
      key = [...mid, ...r, k, s0].join();
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    if (key !== this.key) {
      this.key = key;
      const U = { mid, right: [r[0], r[1]], onto: [...onto, 0], ppm: k },
        none = new Float32Array(4);
      gl.viewport(0, 0, this.pw, this.ph);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.toneF);
      gl.clearBufferfv(gl.COLOR, 0, none);
      const [A, E] = this.sets;
      if (A.n) {
        g.use(this.areaP, U);
        gl.bindVertexArray(A.vao);
        if (this.solid) gl.drawArrays(gl.TRIANGLES, 0, this.solid);
        if (this.solid < A.n) {
          /* bare hatching: the colour under it stays, and its strength */ gl.enable(gl.BLEND);
          gl.blendFuncSeparate(gl.ZERO, gl.ONE, gl.ONE, gl.ONE);
          gl.drawArrays(gl.TRIANGLES, this.solid, A.n - this.solid);
          gl.disable(gl.BLEND);
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.lineF);
      gl.clearBufferfv(gl.COLOR, 0, none);
      if (E.n) {
        g.use(this.edgeP, { ...U, reach: 5, thick: ppm > 3 ? 1.5 : 1.15 });
        gl.bindVertexArray(E.vao);
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.MAX);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.drawArrays(gl.TRIANGLES, 0, E.n);
        gl.blendEquation(gl.FUNC_ADD);
      }
    }
    // Hatching lies on the land, a line every seven pixels or so. As one goes further away every second line fades, so
    // that it never jumps
    const e = Math.log2(7.5 / ppm),
      o = Math.floor(e),
      gap = 2 ** o,
      S = Math.SQRT1_2,
      D = [
        [S, S, 0.55],
        [S, -S, 0.55],
      ].map(q => q.map(v => v / gap)),
      turned = q => [q[0] * r[0] + q[1] * r[1], q[0] * f[0] + q[1] * f[1], q[2]],
      phase = q => {
        const v = (q[0] * mid[0] + q[1] * mid[1] + q[2] * cam.mid[2]) / 2;
        return (v - Math.floor(v)) * 2;
      };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    g.quad(this.layP, {
      depthT: stage.depthT,
      toneT: this.toneT,
      lineT: this.lineT,
      picT: stage.out.t,
      org,
      onto: [(fit * W) / stage.w, onto[1]],
      size: [this.pw, this.ph],
      scale: [stage.w / W, stage.h / H],
      tilt: [co, si],
      hatchA: [...turned(D[0]), e - o],
      hatchB: [...turned(D[1]), 0],
      phase: [phase(D[0]), phase(D[1])],
      ruled: gap * ppm,
      faint: 0.5 + 0.42 * Math.min(1, Math.max(0, (ppm - 0.8) / 2)),
    });
    gl.disable(gl.BLEND);
  }
  close() {
    if (this.stage.present === this.mine) delete this.stage.present;
    this.on = false;
    try {
      this.wipe();
      for (const s of this.sets) {
        this.g.gl.deleteBuffer(s.vbo);
        this.g.gl.deleteVertexArray(s.vao);
      }
    } catch {
      /* the card has gone */
    }
  }
}
