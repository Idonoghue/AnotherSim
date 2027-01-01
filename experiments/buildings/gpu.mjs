// WebGL2: two ways to show the same buildings.
//   A. bakeSprite: light one building offscreen, keep a flat picture with layers. composite() places pictures in a
//   street.
//   B. bakeVolume: store sky light in a small 3D grid per building. live() draws the real triangles every frame.
import { SHADE, TYPES, SKYTINT, SQUEEZE, SCORCH } from './glsl.mjs';
import { GROUND, GW } from './ground-gl.mjs';
import { SV, SW } from './shade.mjs';
import { dot } from './camera.mjs';
const V = '#version 300 es\nprecision highp float; precision highp int;\n',
  F =
    V +
    'precision highp sampler2DShadow; precision highp sampler2DArrayShadow; precision highp sampler3D; precision highp sampler2D;\n';
const FS = V + 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';
const add = (a, b, s = 1) => a.map((v, i) => v + b[i] * s),
  norm = a => {
    const l = Math.hypot(...a);
    return a.map(v => v / l);
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Column-major orthographic matrix looking from a light in direction d (towards the light), covering a sphere.
const lightMat = (d, c, R, Z = R) => {
  const r = norm(Math.abs(d[2]) < 0.95 ? cross([0, 0, 1], d) : cross([0, 1, 0], d)),
    u = cross(d, r);
  return [
    r[0] / R,
    u[0] / R,
    -d[0] / Z,
    0,
    r[1] / R,
    u[1] / R,
    -d[1] / Z,
    0,
    r[2] / R,
    u[2] / R,
    -d[2] / Z,
    0,
    -dot(r, c) / R,
    -dot(u, c) / R,
    dot(d, c) / Z,
    1,
  ];
};
// Conservative clip against the two sides of the orthographic shadow map.
// The caller can reject a caster before asking for its mesh.
export function sunFrustum(sun, mid, R) {
  const M = lightMat(sun, mid, R);
  return ({ lo, hi }) => {
    for (let i = 0; i < 2; i++) {
      let a = M[12 + i],
        b = a;
      for (let j = 0; j < 3; j++) {
        const s = M[j * 4 + i],
          x = s * lo[j],
          y = s * hi[j];
        a += Math.min(x, y);
        b += Math.max(x, y);
      }
      if (a > 1.001 || b < -1.001) return false;
    }
    return true;
  };
}
export const viewMat = (cam, v, mid, H = 500) => {
  const k = 2 * cam.ppm;
  const r = cam.right,
    u = cam.up,
    f = cam.fwd,
    a = k / v.w,
    b = k / v.h;
  return [
    r[0] * a,
    u[0] * b,
    f[0] / H,
    0,
    r[1] * a,
    u[1] * b,
    f[1] / H,
    0,
    r[2] * a,
    u[2] * b,
    f[2] / H,
    0,
    -v.u0 * a - 1,
    1 - v.v1 * b,
    -dot(f, mid) / H,
    1,
  ];
};
// WORK: samples across and down that a bake in steps can hold at once; larger pictures are baked in parts
export const DIRS = 64,
  WORK = [1632, 1248];
const hemi = n =>
    Array.from({ length: n }, (_, i) => {
      const z = (i + 0.5) / n,
        q = Math.sqrt(1 - z * z),
        a = i * 2.399963;
      return [Math.cos(a) * q, Math.sin(a) * q, z];
    }),
  HEMI = { 16: hemi(16), 32: hemi(32), 64: hemi(64) };

function slim(s, w) {
  const o = { ...s, pos: new Float32Array(s.n * 9), mat: new Uint16Array(s.n), seed: new Float32Array(s.n), n: 0 };
  let leaves = 0;
  for (let i = 0; i < s.n; i++) {
    const p = s.pos.subarray(i * 9, i * 9 + 9),
      leaf = s.mats[s.mat[i]].type === 'leaf';
    if (leaf) {
      if (leaves++ % 3) continue;
    } else {
      const a = [p[3] - p[0], p[4] - p[1], p[5] - p[2]],
        b = [p[6] - p[0], p[7] - p[1], p[8] - p[2]],
        c = [p[6] - p[3], p[7] - p[4], p[8] - p[5]];
      if (Math.hypot(...cross(a, b)) / Math.max(Math.hypot(...a), Math.hypot(...b), Math.hypot(...c)) < w) continue;
    }
    if (leaf) {
      const m = [0, 1, 2].map(k => (p[k] + p[k + 3] + p[k + 6]) / 3);
      for (let k = 0; k < 9; k++) o.pos[o.n * 9 + k] = m[k % 3] + (p[k] - m[k % 3]) * 1.7;
    } else o.pos.set(p, o.n * 9);
    o.mat[o.n] = s.mat[i];
    o.seed[o.n++] = s.seed[i];
  }
  return o;
}
export class Gpu {
  constructor(canvas) {
    const gl = (this.gl = canvas.getContext('webgl2', {
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    }));
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float targets');
    gl.getExtension('OES_texture_float_linear');
    this.name = (e => (e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)))(
      gl.getExtension('WEBGL_debug_renderer_info'),
    );
    this.blk = [0.2, 0.2, 0.2];
    this.gnd = [0.3, 0.3, 0.3];
    this.empty = gl.createVertexArray();
    this.cache = new Map();
    gl.vertexAttrib4f(3, 0, 0, 0, 0);
    gl.vertexAttribI4ui(2, 0, 0, 0, 0); // terrain has no material buffer, GEO expects uint
    // The live-volume, far-patch and reference experiments use separate
    // programs. Leave the driver alone until a path actually needs one.
    const lazy = (name, v, f) => {
      let p;
      Object.defineProperty(this, name, { get: () => (p ||= this.prog(v, f)) });
    };
    const GEO =
      V +
      'layout(location=0) in vec3 pos; layout(location=1) in float seed; layout(location=2) in uint mat; layout(location=3) in vec4 at; uniform mat4 M; out vec3 P, Q; flat out vec2 rot; flat out float S; flat out uint I; void main() { rot = at.w == 0. ? vec2(1., 0.) : vec2(cos(at.w), sin(at.w)); Q = pos; P = vec3(rot.x * pos.x - rot.y * pos.y, rot.y * pos.x + rot.x * pos.y, pos.z) + at.xyz; S = seed; I = mat; gl_Position = M * vec4(P, 1.); }';
    const SURF =
      F +
      SHADE +
      `in vec3 P, Q; flat in vec2 rot; flat in float S; flat in uint I; uniform sampler2D mats; uniform vec3 fwd, sun; uniform mat4 sunM; uniform sampler2DShadow sunT; uniform float sunBias;
      vec4 mt(int k) { int i = int(I) * 3 + k; return texelFetch(mats, ivec2(i % 1020, i / 1020), 0); }
      float sunVis(vec3 p, vec3 n) { vec3 q = (sunM * vec4(p + n * .06, 1.)).xyz * .5 + .5; vec2 t = 1. / vec2(textureSize(sunT, 0)); float s = 0.; for (int i = 0; i < 4; i++) s += texture(sunT, vec3(q.xy + (vec2(i & 1, i >> 1) - .5) * t * 1.2, q.z - sunBias)); return s * .25; }
      vec3 nrm() { vec3 n = normalize(cross(dFdx(P), dFdy(P))); return dot(n, fwd) > 0. ? -n : n; } vec3 own(vec3 n) { return vec3(rot.x * n.x + rot.y * n.y, rot.x * n.y - rot.y * n.x, n.z); }`;
    this.depthP = this.prog(GEO, F + 'void main() {}');
    // Pass 1 of a bake: surface properties, at several samples per pixel.
    // Only bakes need it, and it takes Direct3D 12 s to compile.
    lazy(
      'gbufP',
      GEO,
      SURF +
        `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main() { vec4 m0 = mt(0), m1 = mt(1), m2 = mt(2); vec3 n = nrm(); float w; vec3 a = shade(m0, m1, m2, Q, own(n), S, w); int T = int(m0.w + .5); float nl = sunN(T, dot(n, sun)); o0 = vec4(a, float(T)); o1 = vec4(n, nl > 0. ? nl * sunVis(P, n) : 0.); o2 = vec4(P, w > 0. ? 100. + m1.y * 50. + min(.99, S / m1.z) : T == 16 ? 100. : m1.x + .9 * m2.w); }`,
    );
    this.SURF = SURF;
    this.burnP = () =>
      (this.burnP_ ||= this.prog(
        GEO,
        SURF +
          SCORCH +
          `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main() { vec4 m0 = mt(0), m1 = mt(1), m2 = mt(2); vec3 n = nrm(); float w; vec3 a = shade(m0, m1, m2, Q, own(n), S, w); int T = int(m0.w + .5); scorch(a, w, T, Q, own(n)); float nl = sunN(T, dot(n, sun)); o0 = vec4(a, float(T)); o1 = vec4(n, nl > 0. ? nl * sunVis(P, n) : 0.); o2 = vec4(P, w > 0. ? 100. + m1.y * 50. + min(.99, S / m1.z) : T == 16 ? 100. : m1.x + .9 * m2.w); }`,
      ));
    this.groundP = () =>
      (this.groundP_ ||= this.prog(
        GEO,
        SURF +
          GROUND +
          `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main() { vec3 n; float r; vec3 a = groundAt(P, n, r); float nl = dot(n, sun); o0 = vec4(a, 18.); o1 = vec4(n, nl > 0. ? nl * sunVis(P, n) : 0.); o2 = vec4(P, r > 0. ? 200. + r : 0.); }`,
      ));
    this.groundTest = () =>
      this.prog(
        FS,
        F +
          SHADE +
          GROUND +
          'uniform vec4 box; uniform sampler2D t; out vec4 o; void main() { vec3 n; float r; vec2 p = box.xy + floor(gl_FragCoord.xy) * box.zw; o = vec4(groundAt(vec3(p, 0.), n, r), n.z); }',
      );
    // Pass 2: add up sky directions, 16 at a time.
    const lights = 'uniform mat4 LM[16]; uniform vec3 LD[16]; uniform float bias;';
    const ACC = 'uniform sampler2DArrayShadow sky;' + lights;
    const accumulate = lookup => `uniform sampler2D g1, g2; out vec4 o;
      void main() {
        ivec2 c = ivec2(gl_FragCoord.xy);
        vec3 n = texelFetch(g1, c, 0).xyz;
        if (dot(n, n) < .1) discard;
        vec3 p = texelFetch(g2, c, 0).xyz + n * .05;
        o = vec4(0.);
        for (int i = 0; i < 16; i++) {
          float w = dot(n, LD[i]);
          if (w <= 0.) continue;
          vec3 q = (LM[i] * vec4(p, 1.)).xyz * .5 + .5;
          o.r += w * texture(sky, ${lookup});
          o.g += w;
        }
      }`;
    lazy('accP', FS, F + ACC + accumulate('vec4(q.xy, float(i), q.z - bias)'));
    // Clamp the comparison filter to the pixel centres of each shadow view.
    lazy(
      'atlasAccP',
      FS,
      F +
        lights +
        'uniform sampler2DShadow sky; uniform float span;' +
        accumulate(
          'vec3((vec2(i & 3, i >> 2) + clamp(q.xy, vec2(.5 / span), vec2(1. - .5 / span))) * .25, q.z - bias)',
        ),
    );
    // Pass 3: combine and average down to final pixels. Four layers plus depth.
    const JOIN =
      F +
      SHADE +
      `uniform sampler2D g0, g1, g2, acc; uniform int ss; uniform vec3 fwd; vec4 p0, p1, p2, p3; float p4;
      bool join() { ivec2 b = ivec2(gl_FragCoord.xy) * ss; p0 = p1 = p2 = p3 = vec4(0.); float z = 0.; for (int y = 0; y < ss; y++) for (int x = 0; x < ss; x++) { ivec2 c = b + ivec2(x, y); vec4 A = texelFetch(g0, c, 0), N = texelFetch(g1, c, 0), Q = texelFetch(g2, c, 0), S = texelFetch(acc, c, 0); if (dot(N.xyz, N.xyz) < .1) continue; int T = int(A.w + .5); float open = S.g > 0. ? S.r / S.g : 0., up = (1. + N.z) * .5, sk = open * up, age = Q.w < 90. ? Q.w : 0.; float vis = clamp(sk + (up - sk) * .35 + (1. - up) * .6, 0., 1.); vec3 al = A.rgb * grime(T, age, vis);
        p0 += vec4(al * N.w, 1.); p1.rgb += al * skyLight(sk, N.z); if (T == 15) { float k = Q.w - 100., s = fract(k), r = floor(k) / 50.; r = (k - s) / 50.; p2.rgb += mirror(fwd, N.xyz, Q.xyz, max(.1, r), open); p2.w += s; p1.w += 1.; } else if (T == 16) p1.w += 1.; else if (T == 18 && Q.w > 200.) { float r = Q.w - 200., d = abs(dot(fwd, N.xyz)); p2.rgb += (r + (1. - r) * pow(1. - d, 4.) * .6) * .8 * vec3(.5, .68, .92); } p3 += vec4(N.xyz * .5 + .5, sk); z += dot(Q.xyz, fwd); }
        if (p0.w == 0.) return false; float k = float(ss * ss), a = p0.w; p4 = z / a; p3 /= a; p2.w = p1.w > 0. ? p2.w / p1.w : 0.; p0 /= k; p1 /= k; p2.rgb /= k; return true; }`;
    lazy(
      'combP',
      FS,
      JOIN +
        'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; layout(location=4) out float o4; void main() { if (!join()) discard; o0 = p0; o1 = p1; o2 = p2; o3 = p3; o4 = p4; }',
    );
    // The same pixels squeezed into 64 bits each, for the atlas in store.mjs.
    this.squeezeP = () => (this.squeezeP_ ||= this.prog(FS, JOIN + SKYTINT + SQUEEZE));
    // Volume bake: average visibility and its direction (first-order harmonics) per grid cell.
    lazy(
      'volP',
      FS,
      F +
        ACC +
        `uniform vec3 lo, cell; uniform float slice; out vec4 o; void main() { vec3 p = lo + (vec3(gl_FragCoord.xy - .5, slice) + .5) * cell; o = vec4(0.); for (int i = 0; i < 16; i++) { vec3 q = (LM[i] * vec4(p, 1.)).xyz * .5 + .5; float v = texture(sky, vec4(q.xy, float(i), q.z)); o += vec4(LD[i] * 2., 1.) * v * .5 / ${DIRS}.; } }`,
    );
    this.VOL = `vec4 vol(sampler3D t, vec3 lo, vec3 sz, vec3 p) { vec3 q = (p - lo) / sz; return texture(t, clamp(q, .5 / vec3(textureSize(t, 0)), 1. - .5 / vec3(textureSize(t, 0)))); }
      // Cells buried in walls are zero in every channel; dividing by the share of open cells stops them leaking darkness.
      float volSky(sampler3D t, sampler3D ok, vec3 lo, vec3 sz, vec3 p, vec3 n) { float v = vol(ok, lo, sz, p).r; vec4 s = vol(t, lo, sz, p) / max(v, .08); return clamp(s.w + dot(s.xyz, n), 0., 1.); }`;
    lazy(
      'okP',
      FS,
      F +
        'uniform highp sampler3D t; uniform int z; out vec4 o; void main() { o = vec4(texelFetch(t, ivec3(gl_FragCoord.xy, z), 0).w > .004 ? 1. : 0.); }',
    );
    lazy(
      'liveP',
      GEO,
      SURF +
        this.VOL +
        `uniform sampler3D sk, ok, csk, cok; uniform vec3 lo, sz, clo, csz; uniform float cell, city; uniform vec3 Lsun, Lsky; uniform vec4 Lx; out vec4 o; void main() { vec4 m0 = mt(0), m1 = mt(1), m2 = mt(2); vec3 n = nrm(); float w; vec3 a = shade(m0, m1, m2, Q, own(n), S, w); int T = int(m0.w + .5); float nl = sunN(T, dot(n, sun)), up = (1. + n.z) * .5; float s = volSky(sk, ok, lo, sz, P + n * cell * .6, n); if (city > 0.) s = min(s, volSky(csk, cok, clo, csz, P + n * city, n)); s = min(s, up); float open = up > .01 ? s / up : 0.; a *= grime(T, w > 0. ? 0. : m1.x + .9 * m2.w, clamp(s + (up - s) * .35 + (1. - up) * .6, 0., 1.)); vec3 c = a * (nl > 0. ? nl * sunVis(P, n) : 0.) * Lsun + a * skyLight(s, n.z) * Lsky; if (w > 0.) c += mirror(fwd, n, P, m1.y, open) * Lx.x; o = vec4(c, 1.); }`,
    );
    // Stand-in for stored textures: same lighting, no surface formulas. For timing only.
    lazy(
      'cheapP',
      GEO,
      SURF +
        this.VOL +
        `uniform sampler3D sk, ok, csk, cok; uniform vec3 lo, sz, clo, csz; uniform float cell, city; uniform vec3 Lsun, Lsky; uniform vec4 Lx; out vec4 o; void main() { vec4 m0 = mt(0), m1 = mt(1), m2 = mt(2); vec3 n = nrm(); float w; vec3 a = (w = int(m0.w + .5) == 15 ? 1. : 0., m0.rgb); int T = int(m0.w + .5); float nl = sunN(T, dot(n, sun)), up = (1. + n.z) * .5; float s = volSky(sk, ok, lo, sz, P + n * cell * .6, n); if (city > 0.) s = min(s, volSky(csk, cok, clo, csz, P + n * city, n)); s = min(s, up); float open = up > .01 ? s / up : 0.; a *= grime(T, w > 0. ? 0. : m1.x + .9 * m2.w, clamp(s + (up - s) * .35 + (1. - up) * .6, 0., 1.)); vec3 c = a * (nl > 0. ? nl * sunVis(P, n) : 0.) * Lsun + a * skyLight(s, n.z) * Lsky; if (w > 0.) c += vec3(.12, .16, .22) * Lx.x; o = vec4(c, 1.); }`,
    );
    // Street composite for sprites: depth from the picture, neighbours' shadows and sky blocking from coarse boxes.
    lazy(
      'compP',
      V +
        'uniform vec4 rect; out vec2 T; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); T = q; gl_Position = vec4(rect.xy + q * rect.zw, 0., 1.); }',
      F +
        this.VOL +
        `in vec2 T; uniform sampler2D t0, t1, t2, t3, t4; uniform sampler2DShadow sunT; uniform mat4 sunM; uniform float sunBias, midT; uniform vec3 fwd, right, vup; uniform vec4 org; uniform sampler3D csk, cok; uniform vec3 clo, csz; uniform float city; uniform vec3 Lsun, Lsky; uniform vec4 Lx; out vec4 o;
      void main() { ivec2 c = ivec2(T * vec2(textureSize(t0, 0))); vec4 a = texelFetch(t0, c, 0); if (a.w < .5) discard; vec4 b = texelFetch(t1, c, 0), r = texelFetch(t2, c, 0), nq = texelFetch(t3, c, 0); float d = texelFetch(t4, c, 0).r; vec3 n = nq.xyz * 2. - 1., P = right * (org.x + gl_FragCoord.x / org.z) + vup * (org.y + gl_FragCoord.y / org.z) + fwd * d; gl_FragDepth = clamp((d - midT) / 1000. + .5, 0., 1.);
        vec3 q = (sunM * vec4(P + n * .3, 1.)).xyz * .5 + .5; vec2 t = 1. / vec2(textureSize(sunT, 0)); float s = 0.; for (int i = 0; i < 4; i++) s += texture(sunT, vec3(q.xy + (vec2(i & 1, i >> 1) - .5) * t * 1.2, q.z - sunBias)) * .25; float k = 1.; if (city > 0.) k = clamp((volSky(csk, cok, clo, csz, P + n * city, n) + .06) / (nq.w + .06), .35, 1.);
        o = vec4((a.rgb * s * Lsun + b.rgb * k * Lsky + r.rgb * mix(.5, 1., k) * Lx.x) / a.w, 1.); }`,
    );
    lazy(
      'packP',
      FS,
      F +
        'uniform sampler2D t0, t1, t2; layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c; void main() { ivec2 q = ivec2(gl_FragCoord.xy); vec4 x = texelFetch(t0, q, 0), y = texelFetch(t1, q, 0), z = texelFetch(t2, q, 0); float k = max(x.w, .001); a = vec4(sqrt(x.rgb / k), x.w); b = vec4(sqrt(y.rgb / k * .5), y.w / k); c = vec4(sqrt(z.rgb / k * .5), z.w); }',
    );
    lazy(
      'farP',
      V +
        'uniform vec4 rect; out vec2 T; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); T = q; gl_Position = vec4(rect.xy + q * rect.zw, 0., 1.); }',
      F +
        'in vec2 T; uniform sampler2D t0, t1, t2; uniform vec3 Lsun, Lsky; uniform vec4 Lx; out vec4 o; void main() { ivec2 c = ivec2(T * vec2(textureSize(t0, 0))); vec4 a = texelFetch(t0, c, 0); if (a.w < .5) discard; vec3 b = texelFetch(t1, c, 0).rgb, r = texelFetch(t2, c, 0).rgb; o = vec4(a.rgb * a.rgb * Lsun + b * b * 2. * Lsky + r * r * 2. * Lx.x, 1.); }',
    );
    lazy(
      'sumP',
      FS,
      F +
        'uniform sampler2D t0, t1, t2; uniform vec3 Lsun, Lsky; uniform vec4 Lx; out vec4 o; void main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(t0, c, 0); o = vec4(a.rgb * Lsun + texelFetch(t1, c, 0).rgb * Lsky + texelFetch(t2, c, 0).rgb * Lx.x, a.w); }',
    );
    // Same grade and sharpening as image.mjs.
    this.gradeP = this.prog(
      FS,
      F +
        'uniform sampler2D t; uniform int ss; uniform float satu; out vec4 o; void main() { vec4 s = vec4(0.); ivec2 b = ivec2(gl_FragCoord.xy) * ss; for (int y = 0; y < ss; y++) for (int x = 0; x < ss; x++) s += texelFetch(t, b + ivec2(x, y), 0); s /= float(ss * ss); if (s.w <= 0.) { o = vec4(0.); return; } vec3 c = s.rgb / s.w; float l = dot(c, vec3(.3, .59, .11)); c = max(vec3(0.), l + (c - l) * satu); c = clamp(c * (1. + c * .12) / (1. + c * .55), 0., 1.); o = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)), s.w); }',
    );
    this.sharpP = this.prog(
      FS,
      F +
        'uniform sampler2D t; uniform float k; out vec4 o; void main() { ivec2 c = ivec2(gl_FragCoord.xy), z = textureSize(t, 0); vec4 a = texelFetch(t, c, 0), s = vec4(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { ivec2 q = c + ivec2(x, y); if ((x == 0 && y == 0) || any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, z))) continue; vec4 v = texelFetch(t, q, 0); if (v.w < .5) continue; s += vec4(v.rgb, 1.) * (x == 0 || y == 0 ? 2. : 1.); } o = vec4(s.w > 0. ? a.rgb + k * (a.rgb - s.rgb / s.w) : a.rgb, a.w); }',
    );
  }
  prog(v, f) {
    const gl = this.gl,
      p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS))
        throw new Error(
          gl.getShaderInfoLog(h) +
            '\n' +
            s
              .split('\n')
              .map((l, i) => i + 1 + ' ' + l.slice(0, 160))
              .slice(0, 60)
              .join('\n'),
        );
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    p.u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i),
        k = a.name.replace('[0]', '');
      p.u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type };
    }
    p.uniforms = Object.entries(p.u);
    return p;
  }
  use(p, U = {}) {
    const gl = this.gl;
    gl.useProgram(p);
    let unit = 0;
    U = { BLK: this.blk, GND: this.gnd, SV, SW, ...U };
    for (const [k, { l, t }] of p.uniforms) {
      const v = U[k];
      if (v === undefined) throw new Error('uniform ' + k);
      if (v && v.tex) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(v.target, v.tex);
        if (p.u[k].unit !== unit) gl.uniform1i(l, (p.u[k].unit = unit));
        unit++;
      } else if (t === gl.FLOAT) gl.uniform1f(l, v);
      else if (t === gl.INT) v.length ? gl.uniform1iv(l, v) : gl.uniform1i(l, v);
      else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v);
      else if (t === gl.INT_VEC2) gl.uniform2iv(l, v);
      else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v);
      else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v);
      else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v);
      else throw new Error('type ' + k);
    }
  }
  tex(w, h, fmt, d = 0, linear = false, levels = 1) {
    const gl = this.gl,
      g = d
        ? fmt === gl.DEPTH_COMPONENT24 || fmt === gl.DEPTH_COMPONENT16
          ? gl.TEXTURE_2D_ARRAY
          : gl.TEXTURE_3D
        : gl.TEXTURE_2D,
      t = { tex: gl.createTexture(), target: g, w, h, d };
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(g, t.tex);
    d ? gl.texStorage3D(g, 1, fmt, w, h, d) : gl.texStorage2D(g, levels, fmt, w, h);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(g, p, f);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(g, p, gl.CLAMP_TO_EDGE);
    if (fmt === gl.DEPTH_COMPONENT24 || fmt === gl.DEPTH_COMPONENT16) {
      gl.texParameteri(g, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(g, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    }
    return t;
  }
  fbo(colors, depth, layer) {
    const gl = this.gl,
      f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    colors.forEach((t, i) =>
      !t
        ? 0
        : t.d
          ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t.tex, 0, layer)
          : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.tex, 0),
    );
    if (depth)
      depth.d
        ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, depth.tex, 0, layer)
        : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.tex, 0);
    gl.drawBuffers(colors.length ? colors.map((t, i) => (!t ? gl.NONE : gl.COLOR_ATTACHMENT0 + i)) : [gl.NONE]);
    const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer ' + s);
    return f;
  }
  free(...x) {
    const gl = this.gl;
    for (const t of x.flat()) if (t) t.tex ? gl.deleteTexture(t.tex) : gl.deleteFramebuffer(t);
  }
  // Reused scratch targets, grown as needed, so bakes don't pay for allocation.
  scratch(key, make) {
    let v = this.cache.get(key);
    if (!v) this.cache.set(key, (v = make()));
    return v;
  }
  // All ground cells of a given resolution share one index buffer. The
  // painter and the shadow passes only need the XYZ vertex attribute.
  positions(positions) {
    const gl = this.gl,
      vao = gl.createVertexArray(),
      vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    return { vao, vbo, n: positions.length / 3 };
  }
  terrain(positions, n, lo, hi) {
    const gl = this.gl,
      { vao, vbo } = this.positions(positions);
    const indices = this.scratch('grid' + n, () => {
      const data = new Uint16Array(n * n * 6),
        buf = gl.createBuffer();
      let at = 0;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const a = y * (n + 1) + x;
          data[at++] = a;
          data[at++] = a + 1;
          data[at++] = a + n + 2;
          data[at++] = a;
          data[at++] = a + n + 2;
          data[at++] = a + n + 1;
        }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return buf;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    return { vao, vbo, lo, hi, n: n * n * 6, indexed: true };
  }
  // A mesh already packed by a worker: see gpu-worker.mjs.
  uploadPacked({ buf, n, mats, lo, hi }) {
    const gl = this.gl,
      m = {
        n,
        lo,
        hi,
        bytes: buf.byteLength,
        vao: gl.createVertexArray(),
        vbo: gl.createBuffer(),
        mid: lo.map((v, i) => (v + hi[i]) / 2),
        R: Math.hypot(...lo.map((v, i) => hi[i] - v)) / 2 + 0.5,
      };
    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, 20, 16);
    if (mats) {
      const W = 1020,
        H = mats.length / W / 4;
      m.mats = this.tex(W, H, gl.RGBA32F);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, mats);
    }
    return m;
  }
  upload(s, thin = 0) {
    // Scene -> GPU mesh. 20 bytes per corner. thin: drop slivers narrower than this, for distant views.
    if (thin) s = slim(s, thin);
    const gl = this.gl,
      n = s.n,
      buf = new ArrayBuffer(n * 60),
      f = new Float32Array(buf),
      u = new Uint32Array(buf),
      lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 3; k++) {
        const o = (i * 3 + k) * 5;
        for (let a = 0; a < 3; a++) {
          const v = (f[o + a] = s.pos[i * 9 + k * 3 + a]);
          if (v < lo[a]) lo[a] = v;
          if (v > hi[a]) hi[a] = v;
        }
        f[o + 3] = s.seed[i];
        u[o + 4] = s.mat[i];
      }
    const m = {
      n: n * 3,
      lo,
      hi,
      bytes: buf.byteLength,
      vao: gl.createVertexArray(),
      vbo: gl.createBuffer(),
      masses: s.masses,
      mid: lo.map((v, i) => (v + hi[i]) / 2),
      R: Math.hypot(...lo.map((v, i) => hi[i] - v)) / 2 + 0.5,
    };
    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, 20, 16);
    if (s.mats.length) {
      const W = 1020,
        H = Math.ceil((s.mats.length * 3) / W),
        d = new Float32Array(W * H * 4);
      s.mats.forEach((q, i) =>
        d.set(
          [
            ...q.c,
            TYPES.indexOf(q.type),
            q.age ?? 0.35,
            q.refl || 0,
            q.occ || 1,
            q.org[2],
            q.ivy || 0,
            q.soot || 0,
            q.dry || 0,
            q.old || 0,
          ],
          i * 12,
        ),
      );
      m.mats = this.tex(W, H, gl.RGBA32F);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, d);
    }
    return m;
  }
  drop(m) {
    this.gl.deleteBuffer(m.vbo);
    this.gl.deleteVertexArray(m.vao);
    if (m.mats) this.free(m.mats);
  }
  depth(meshes, M, target, layer, size) {
    const gl = this.gl,
      f = this.scratch('d' + size + layer + (target.id ||= Math.random()), () => this.fbo([], target, layer));
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, size, size);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.use(this.depthP, { M });
    for (const m of meshes) this.draw(m);
  }
  // Many copies of one mesh: at = [x, y, z, angle] each.
  copies(m, at) {
    const gl = this.gl,
      c = { ...m, vao: gl.createVertexArray(), at: gl.createBuffer(), count: at.length / 4 };
    gl.bindVertexArray(c.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, 20, 16);
    gl.bindBuffer(gl.ARRAY_BUFFER, c.at);
    gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 16, 0);
    gl.vertexAttribDivisor(3, 1);
    if (m.elements) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.elements);
    return c;
  }
  uncopy(c) {
    this.gl.deleteBuffer(c.at);
    this.gl.deleteVertexArray(c.vao);
  }
  draw(m) {
    const gl = this.gl;
    gl.bindVertexArray(m.vao);
    if (m.elements) return gl.drawElementsInstanced(gl.TRIANGLES, m.n, m.indexType, 0, m.count);
    if (m.indexed) return gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    if (m.count) gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, m.count);
    else gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }
  // Numbers into part of the picture bound now. By way of a buffer: sent straight into a picture that is in use, every
  // piece leaves
  // a copy of the whole picture behind in the driver (Windows: ten copies of the ground maps, 600 MB).
  send(x, y, w, h, fmt, type, data) {
    const gl = this.gl;
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, (this.sender ||= gl.createBuffer()));
    gl.bufferData(gl.PIXEL_UNPACK_BUFFER, data, gl.STREAM_DRAW);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, fmt, type, 0);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  }
  groundMaps(p) {
    const it = this.groundMapsSlowly(p);
    let r;
    while (!(r = it.next()).done);
    return r.value;
  }
  // The same, two million numbers or fewer at a time. Yields the bytes it has just sent.
  *groundMapsSlowly(p) {
    const gl = this.gl,
      up = function* (g, d, w, h, fmt, a, b) {
        const t = g.tex(w, h, fmt);
        /* wiped as a picture: left to itself the driver fills all of it with noughts by hand before the first rows
         * go in, a tenth of a second for a big one */
        {
          const f = g.fbo([t]);
          gl.disable(gl.SCISSOR_TEST);
          fmt === gl.R32F
            ? gl.clearBufferfv(gl.COLOR, 0, new Float32Array(4))
            : gl.clearBufferuiv(gl.COLOR, 0, new Uint32Array(4));
          gl.deleteFramebuffer(f);
        }
        const rows = Math.max(1, Math.floor(2e6 / d.BYTES_PER_ELEMENT / w));
        for (let y = 0; y < h; y += rows) {
          const n = Math.min(rows, h - y);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, t.tex);
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
          g.send(0, y, w, n, a, b, d.subarray(y * w, (y + n) * w));
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
          yield n * w * d.BYTES_PER_ELEMENT;
        }
        return t;
      };
    return {
      GF: yield* up(this, p.F, GW, p.F.length / GW, gl.R32F, gl.RED, gl.FLOAT),
      GU: yield* up(this, p.U, GW, p.U.length / GW, gl.R32UI, gl.RED_INTEGER, gl.UNSIGNED_INT),
      GM: yield* up(this, p.M, p.mw, p.mh, gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE),
      GI: p.GI,
      GR: p.GR,
      GX: p.GX,
      GS: p.GS,
      GK: [p.dry, p.woodK],
      fields: p.fields,
    };
  }
  sunMap(meshes, sun, mid, R, size, reuse, Z = R, tag = '') {
    const t = this.scratch('sun' + tag + size, () => this.tex(size, size, this.gl.DEPTH_COMPONENT24, 0, true)),
      M = lightMat(sun, mid, R, Z);
    if (!reuse) this.depth(meshes, M, t, 0, size);
    return { sunT: t, sunM: M, sunBias: Math.max(0.07, (2.4 * R) / size) / (2 * Z), sun };
  }
  skyPasses(meshes, mid, R, size, fn, dirs = DIRS, Z = R) {
    const gl = this.gl,
      t = this.scratch('sky' + size, () => this.tex(size, size, gl.DEPTH_COMPONENT24, 16, true));
    const H = HEMI[dirs];
    for (let b = 0; b < dirs; b += 16) {
      const Ms = H.slice(b, b + 16).map(d => lightMat(d, mid, R, Z));
      Ms.forEach((M, i) => this.depth(meshes, M, t, i, size));
      fn({
        sky: t,
        LM: Ms.flat(),
        LD: H.slice(b, b + 16).flat(),
        bias: Math.max(0.12, (3 * R) / size) / (2 * Z),
        span: 2 * R,
      });
    }
  }
  quad(p, U) {
    const gl = this.gl;
    gl.bindVertexArray(this.empty);
    this.use(p, U);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  bakeSprite(m, v, cam, sun, o = {}) {
    return this.bakeScene([m], v, cam, sun, { mid: m.mid, R: m.R, ...o });
  }
  // Several meshes in one picture. land: ground mesh and its maps. shade: cheap stand-ins that block the sky instead of
  // the drawn meshes. sunOnly: more casters for the sun.
  bakeScene(...a) {
    const it = this.bakeSteps(...a);
    let r;
    while (!(r = it.next()).done);
    this.gl.flush();
    return r.value;
  }
  // The same bake in small steps, so a game can do a few per frame. Before each step it says what kind of work comes
  // next and how much; other drawing may happen in between.
  // cut: most samples to shade in one step. extra: neighbours that only cast shadow. reach: how far outside the patch
  // they may stand
  // Finished bakes wait here for a moment before they are cut into tiles. Reused, because making textures holds up a
  // frame.
  sheet(w, h) {
    const gl = this.gl;
    w = Math.ceil(w / 256) * 256;
    h = Math.ceil(h / 256) * 256;
    const k = w + 'x' + h,
      P = (this.pool ||= new Map()),
      t = P.get(k)?.pop();
    if (t) return t;
    const s = this.tex(w, h, gl.RG32UI);
    s.k = k;
    s.f = this.fbo([s]);
    return s;
  }
  giveBack(s) {
    this.pool.get(s.k)?.push(s) || this.pool.set(s.k, [s]);
  }
  *bakeSteps(
    L0,
    v,
    cam,
    sun,
    {
      mid,
      R,
      land,
      maps,
      shade,
      sunOnly = [],
      ss = 3,
      size = 512,
      sunSize = 1024,
      extra = [],
      dirs = DIRS,
      reach = 0,
      cut = 0,
      tag = '',
      zr,
      share = false,
      reuse = false,
      sameLight = false,
    } = {},
  ) {
    const gl = this.gl,
      W = v.w * ss,
      H = v.h * ss,
      [SW, SH] = tag ? WORK : [W, H].map(n => (n <= 1024 ? 1024 : 2 ** Math.ceil(Math.log2(n)))),
      Z = R + reach,
      tris = L => {
        let n = 0;
        for (const m of L) n += (m.n * (m.count || 1)) / 3;
        return n + L.length * 400;
      },
      edge =
        land &&
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].map(([i, j]) => {
          const p = [i ? land.hi[0] : land.lo[0], j ? land.hi[1] : land.lo[1], (land.lo[2] + land.hi[2]) / 2];
          return [(dot(p, cam.right) - v.u0) * cam.ppm * ss, H - (v.v1 - dot(p, cam.up)) * cam.ppm * ss];
        });
    if (W > SW || H > SH) throw new Error('picture larger than the workspace: ' + W + 'x' + H);
    // Samples of ground in these rows: it lies as a diamond in its picture.
    const across = (y, h) => {
      let n = 0;
      for (const q of [0.1, 0.5, 0.9]) {
        const Y = y + h * q,
          X = [];
        edge.forEach((a, i) => {
          const b = edge[(i + 1) % 4];
          if (a[1] > Y !== b[1] > Y) X.push(a[0] + ((b[0] - a[0]) * (Y - a[1])) / (b[1] - a[1]));
        });
        if (X.length > 1) n += (Math.max(0, Math.min(W, Math.max(...X)) - Math.max(0, Math.min(...X))) * h) / 3;
      }
      return Math.max(n, W * h * 0.06);
    };
    const strips = k => {
        const h = cut ? Math.max(ss, Math.floor((cut * k) / W / ss) * ss) : H,
          o = [];
        for (let y = 0; y < H; y += h) o.push([y, Math.min(h, H - y)]);
        return o;
      },
      clip = (y, h, w = W) => {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, y, w, h);
      };
    const suns = [...L0, ...(land ? [land] : []), ...(shade ? [] : extra), ...sunOnly],
      M = viewMat(cam, v, mid);
    if (!reuse) yield ['sun', tris(suns)];
    const g = this.scratch('g' + SW + 'x' + SH, () => {
        const T = [gl.RGBA16F, gl.RGBA16F, gl.RGBA32F].map(f => this.tex(SW, SH, f)),
          z = this.tex(SW, SH, gl.DEPTH_COMPONENT24),
          a = this.tex(SW, SH, gl.RG16F);
        return { T, a, f: this.fbo(T, z), fa: this.fbo([a]) };
      }),
      S = this.sunMap(suns, sun, mid, R, sunSize, reuse, Z, tag);
    const into = f => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.viewport(0, 0, W, H);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        f === g.f ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
      },
      wipe = (f, open = 0) => {
        into(f);
        clip(0, H);
        gl.clearColor(open, open ? 1 : 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | (f === g.f ? gl.DEPTH_BUFFER_BIT : 0));
        gl.disable(gl.SCISSOR_TEST);
      };
    // Meshes first, so the expensive ground painter skips what they hide.
    let first = true;
    for (let i = 0; i < L0.length;) {
      const part = [];
      let n = 0;
      while (i < L0.length && (!part.length || !cut || n < 120000)) {
        n += tris([L0[i]]);
        part.push(L0[i++]);
      }
      yield ['mesh', n];
      if (first) wipe(g.f);
      first = false;
      into(g.f);
      clip(0, H);
      for (const m of part) {
        this.use(m.burn ? this.burnP() : this.gbufP, { M, mats: m.mats, burn: m.burn, fwd: cam.fwd, ...S });
        this.draw(m);
      }
      gl.disable(gl.SCISSOR_TEST);
    }
    if (land)
      for (const [y, h] of strips(1)) {
        yield ['ground', across(y, h)];
        if (first) wipe(g.f);
        first = false;
        into(g.f);
        clip(y, h);
        this.use(this.groundP(), { M, fwd: cam.fwd, ...S, ...maps });
        this.draw(land);
        gl.disable(gl.SCISSOR_TEST);
      }
    const block = [...(shade || L0), ...(land ? [land] : []), ...extra],
      bt = tris(block) + 40000;
    if (!dirs) wipe(g.fa, 0.72);
    for (let b = 0; !sameLight && b < dirs; b += 16) {
      const D = HEMI[dirs].slice(b, b + 16),
        LM = D.map(d => lightMat(d, mid, R, Z));
      let sky;
      if (tag) {
        const target = this.scratch('sky' + tag + size + '/' + (share ? b : 0), () => {
          const t = this.tex(size * 4, size * 4, gl.DEPTH_COMPONENT16, 0, true);
          return { t, f: this.fbo([], t) };
        });
        sky = target.t;
        // Keep the scheduler's fine granularity for expensive ground patches.
        const batch = bt < 90000 ? 4 : 1;
        if (!reuse)
          for (let i = 0; i < 16; i += batch) {
            yield ['sky', bt * batch];
            gl.bindFramebuffer(gl.FRAMEBUFFER, target.f);
            gl.disable(gl.SCISSOR_TEST);
            gl.enable(gl.DEPTH_TEST);
            gl.depthMask(true);
            if (!i) gl.clear(gl.DEPTH_BUFFER_BIT);
            gl.useProgram(this.depthP);
            for (let j = i; j < i + batch; j++) {
              gl.viewport((j & 3) * size, (j >> 2) * size, size, size);
              gl.uniformMatrix4fv(this.depthP.u.M.l, false, LM[j]);
              for (const m of block) this.draw(m);
            }
          }
      } else {
        sky = this.scratch('sky' + size, () => this.tex(size, size, gl.DEPTH_COMPONENT24, 16, true));
        for (let i = 0; i < 16; i++) {
          yield ['sky', bt];
          this.depth(block, LM[i], sky, i, size);
        }
      }
      const U = {
        sky,
        LM: LM.flat(),
        LD: D.flat(),
        bias: Math.max(0.12, (3 * R) / size) / (2 * Z),
        span: size,
        g1: g.T[1],
        g2: g.T[2],
      };
      for (const [y, h] of strips(8)) {
        yield ['add', W * h];
        if (!b && !y) wipe(g.fa);
        into(g.fa);
        clip(y, h);
        if (b) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE);
        }
        this.quad(tag ? this.atlasAccP : this.accP, U);
        gl.disable(gl.BLEND);
        gl.disable(gl.SCISSOR_TEST);
      }
    }
    if (tag) {
      let s;
      for (const [y, h] of strips(8)) {
        yield ['join', W * h];
        s ||= this.sheet(v.w, v.h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.viewport(0, 0, v.w, v.h);
        clip(y / ss, h / ss, v.w);
        this.quad(this.squeezeP(), { g0: g.T[0], g1: g.T[1], g2: g.T[2], acc: g.a, ss, fwd: cam.fwd, zr });
        gl.disable(gl.SCISSOR_TEST);
      }
      return s;
    }
    const L = [gl.RGBA16F, gl.RGBA16F, gl.RGBA16F, gl.RGBA8, gl.R32F].map(f => this.tex(v.w, v.h, f)),
      f = this.fbo(L);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, v.w, v.h);
    this.quad(this.combP, { g0: g.T[0], g1: g.T[1], g2: g.T[2], acc: g.a, ss, fwd: cam.fwd });
    gl.deleteFramebuffer(f);
    return { L, v };
  }
  bakeVolume(meshes, lo, hi, cell, { size = 512, mid, R } = {}) {
    const gl = this.gl,
      n = lo.map((a, i) => Math.max(2, Math.ceil((hi[i] - a) / cell) + 2)),
      o = lo.map(a => a - cell),
      t = this.tex(n[0], n[1], gl.RGBA16F, n[2], true),
      k = this.tex(n[0], n[1], gl.R8, n[2], true),
      f = Array.from({ length: n[2] }, (_, z) => this.fbo([t], null, z));
    gl.clearColor(0, 0, 0, 0);
    for (const x of f) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, x);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    mid ||= lo.map((v, i) => (v + hi[i]) / 2);
    R ||= Math.hypot(...lo.map((v, i) => hi[i] - v)) / 2 + 0.5;
    this.skyPasses(meshes, mid, R, size, U => {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.viewport(0, 0, n[0], n[1]);
      gl.bindVertexArray(this.empty);
      this.use(this.volP, { ...U, lo: o, cell: [cell, cell, cell], slice: 0 });
      for (let z = 0; z < n[2]; z++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f[z]);
        gl.uniform1f(this.volP.u.slice.l, z);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
    });
    for (let z = 0; z < n[2]; z++) {
      const q = this.fbo([k], null, z);
      gl.viewport(0, 0, n[0], n[1]);
      this.quad(this.okP, { t, z });
      gl.deleteFramebuffer(q);
    }
    this.free(f);
    gl.flush();
    /* without this, Adreno's driver draws the next frame with a stale shadow map */ return {
      t,
      k,
      lo: o,
      sz: n.map(v => v * cell),
      cell,
      bytes: n[0] * n[1] * n[2] * 9,
    };
  }
  // Far zooms: three byte layers per patch instead of five large ones (12 bytes a pixel against 32), drawn back to
  // front.
  pack(s) {
    const gl = this.gl,
      L = [0, 1, 2].map(() => this.tex(s.v.w, s.v.h, gl.RGBA8)),
      f = this.fbo(L);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, s.v.w, s.v.h);
    this.quad(this.packP, { t0: s.L[0], t1: s.L[1], t2: s.L[2] });
    gl.deleteFramebuffer(f);
    gl.flush();
    return { L, v: s.v };
  }
  packedBytes(p) {
    const gl = this.gl,
      f = this.fbo(p.L),
      n = p.v.w * p.v.h * 4,
      d = new Uint8Array(n * 3);
    for (let i = 0; i < 3; i++) {
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
      gl.readPixels(0, 0, p.v.w, p.v.h, gl.RGBA, gl.UNSIGNED_BYTE, d.subarray(n * i));
    }
    gl.deleteFramebuffer(f);
    return d;
  }
  fromBytes(d, v) {
    const gl = this.gl,
      n = v.w * v.h * 4;
    return {
      v,
      L: [0, 1, 2].map(i => {
        const t = this.tex(v.w, v.h, gl.RGBA8);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, v.w, v.h, gl.RGBA, gl.UNSIGNED_BYTE, d.subarray(n * i, n * (i + 1)));
        return t;
      }),
    };
  }
  drawFar(tiles, v, cam, L) {
    const gl = this.gl,
      T = this.target('comp', v.w, v.h, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
    gl.viewport(0, 0, v.w, v.h);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(this.empty);
    this.use(this.farP, {
      ...this.light(L),
      rect: [0, 0, 0, 0],
      t0: tiles[0].L[0],
      t1: tiles[0].L[1],
      t2: tiles[0].L[2],
    });
    const at = ['t0', 't1', 't2'].map(k => this.farP.u[k].unit);
    let drawn = 0;
    for (const { L: t, v: q } of tiles) {
      const x = Math.round((q.u0 - v.u0) * cam.ppm),
        y = Math.round((v.v1 - q.v1) * cam.ppm);
      if (x > v.w || y > v.h || x + q.w < 0 || y + q.h < 0) continue;
      t.forEach((a, i) => {
        gl.activeTexture(gl.TEXTURE0 + at[i]);
        gl.bindTexture(gl.TEXTURE_2D, a.tex);
      });
      gl.uniform4f(this.farP.u.rect.l, (x / v.w) * 2 - 1, 1 - ((y + q.h) / v.h) * 2, (q.w / v.w) * 2, (q.h / v.h) * 2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      drawn++;
    }
    this.drawn = drawn;
    return this.post(T.t, v.w, v.h, 1, L);
  }
  target(key, w, h, z) {
    const gl = this.gl;
    return this.scratch(key + w + 'x' + h, () => {
      const t = this.tex(w, h, gl.RGBA16F),
        d = z && this.tex(w, h, gl.DEPTH_COMPONENT24);
      return { t, z: d, f: this.fbo([t], d) };
    });
  }
  light(L) {
    return { Lsun: L.sun, Lsky: L.sky, Lx: [L.refl, 0, 0, 0] };
  }
  // Draw meshes with stored sky volumes. coarse: optional street-wide volume for neighbours.
  live(
    items,
    v,
    cam,
    sun,
    L,
    { ss = 2, shadow = 2048, coarse, mid, R, msaa = 0, pre = true, reuse = false, cheap = false, casters } = {},
  ) {
    const gl = this.gl,
      T = this.target('live', v.w * ss, v.h * ss, true),
      X = msaa && this.multi(v.w * ss, v.h * ss, msaa),
      S = this.sunMap(casters || items.map(i => i.m), sun, mid, R, shadow, reuse),
      P = cheap ? this.cheapP : this.liveP;
    gl.bindFramebuffer(gl.FRAMEBUFFER, X || T.f);
    gl.viewport(0, 0, v.w * ss, v.h * ss);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const M = viewMat(cam, v, mid),
      c = coarse || items[0].vol,
      U = {
        M,
        fwd: cam.fwd,
        ...S,
        ...this.light(L),
        csk: c.t,
        cok: c.k,
        clo: c.lo,
        csz: c.sz,
        city: coarse ? coarse.cell : 0,
      };
    if (pre) {
      gl.colorMask(false, false, false, false);
      this.use(this.depthP, { M });
      for (const { m } of items) {
        gl.bindVertexArray(m.vao);
        gl.drawArrays(gl.TRIANGLES, 0, m.n);
      }
      gl.colorMask(true, true, true, true);
      gl.depthFunc(gl.LEQUAL);
    }
    for (const { m, vol } of items) {
      this.use(P, { ...U, mats: m.mats, sk: vol.t, ok: vol.k, lo: vol.lo, sz: vol.sz, cell: vol.cell });
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    gl.depthFunc(gl.LESS);
    if (X) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, X);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.f);
      gl.blitFramebuffer(0, 0, v.w * ss, v.h * ss, 0, 0, v.w * ss, v.h * ss, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    return this.post(T.t, v.w, v.h, ss, L);
  }
  multi(w, h, n) {
    const gl = this.gl;
    return this.scratch(`ms${w}x${h}`, () => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      for (const [a, t] of [
        [gl.COLOR_ATTACHMENT0, gl.RGBA16F],
        [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24],
      ]) {
        const r = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, r);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, t, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r);
      }
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('multisample target');
      return f;
    });
  }
  composite(sprites, boxes, v, cam, sun, L, { coarse, mid, R, shadow = 2048, extra = [], reuse = false }) {
    const gl = this.gl,
      T = this.target('comp', v.w, v.h, true),
      S = this.sunMap([boxes, ...extra], sun, mid, R, shadow, reuse);
    S.sunBias = 1.1 / (2 * R);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
    gl.viewport(0, 0, v.w, v.h);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(this.empty);
    const U = {
      ...S,
      ...this.light(L),
      fwd: cam.fwd,
      right: cam.right,
      vup: cam.up,
      midT: dot(cam.fwd, mid),
      org: [v.u0, v.v1 - v.h / cam.ppm, cam.ppm, 0],
      csk: coarse.t,
      cok: coarse.k,
      clo: coarse.lo,
      csz: coarse.sz,
      city: coarse.cell,
    };
    for (const { L: t, v: q } of sprites) {
      const x = Math.round((q.u0 - v.u0) * cam.ppm),
        y = Math.round((v.v1 - q.v1) * cam.ppm);
      if (x > v.w || y > v.h || x + q.w < 0 || y + q.h < 0) continue;
      this.use(this.compP, {
        ...U,
        rect: [(x / v.w) * 2 - 1, 1 - ((y + q.h) / v.h) * 2, (q.w / v.w) * 2, (q.h / v.h) * 2],
        t0: t[0],
        t1: t[1],
        t2: t[2],
        t3: t[3],
        t4: t[4],
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    return this.post(T.t, v.w, v.h, 1, L);
  }
  showSprite(s, L) {
    const T = this.target('one', s.v.w, s.v.h),
      gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
    gl.viewport(0, 0, s.v.w, s.v.h);
    gl.disable(gl.DEPTH_TEST);
    this.quad(this.sumP, { t0: s.L[0], t1: s.L[1], t2: s.L[2], ...this.light(L) });
    return this.post(T.t, s.v.w, s.v.h, 1, L);
  }
  post(t, w, h, ss, L) {
    this.postVersion = (this.postVersion || 0) + 1;
    const gl = this.gl,
      G = this.target('grade', w, h),
      O = this.scratch('out' + w + 'x' + h, () => {
        const t = this.tex(w, h, gl.RGBA8);
        return { t, f: this.fbo([t]), w, h };
      });
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.f);
    this.quad(this.gradeP, { t, ss, satu: L.sat });
    gl.bindFramebuffer(gl.FRAMEBUFFER, O.f);
    this.quad(this.sharpP, { t: G.t, k: L.sharp });
    return O;
  }
  read(O) {
    const gl = this.gl,
      d = new Uint8Array(O.w * O.h * 4),
      o = new Uint8Array(d.length);
    gl.bindFramebuffer(gl.FRAMEBUFFER, O.f);
    gl.readPixels(0, 0, O.w, O.h, gl.RGBA, gl.UNSIGNED_BYTE, d);
    for (let y = 0; y < O.h; y++) o.set(d.subarray(y * O.w * 4, (y + 1) * O.w * 4), (O.h - 1 - y) * O.w * 4);
    return { w: O.w, h: O.h, data: o };
  }
  sync() {
    const p = new Uint8Array(4);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.target('sync', 1, 1).f);
    this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.FLOAT, new Float32Array(4));
    const e = this.gl.getError();
    if (e) throw new Error('GL error ' + e);
  } // forces the card to finish
  readFloat(t) {
    const gl = this.gl,
      f = this.fbo([t]),
      d = new Float32Array(t.w * t.h * 4);
    gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, d);
    gl.deleteFramebuffer(f);
    return d;
  }
}
