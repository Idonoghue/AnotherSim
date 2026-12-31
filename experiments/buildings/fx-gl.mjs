// Things that move over the baked pictures while something is happening: firelight, a falling building, its shadow,
// smoke, dust and flames.
import { scheduleDebris, updateDebris } from './debris.mjs';
import { SHADE, SKYTINT, SCORCH } from './glsl.mjs';
import { viewMat } from './gpu.mjs';
import { dot } from './camera.mjs';
const V = '#version 300 es\nprecision highp float; precision highp int;\n',
  F =
    V +
    'precision highp sampler2DShadow; precision highp sampler2D; precision highp usampler2D; precision highp usampler2DArray;\n',
  FS = V + 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';
const UNPACK =
  SKYTINT +
  `const vec3 GLASS = vec3(.5, .68, .92); void unpack(uvec2 u, out vec3 C, out float s, out float k, out float r, out float w) { w = float(u.x >> 16 & 7u) / 7.; C = vec3(u.y & 127u, u.y >> 7 & 127u, u.y >> 14 & 127u) / 127.; C *= C; s = float((u.y >> 26) << 1 | u.x >> 31) / 127.; s *= s; r = float(u.y >> 21 & 31u) / 31.; r *= r; k = float(u.x >> 25 & 63u) / 63.; }\n`;
export const LIGHTS = 16,
  GLOW = `uniform int lamps; uniform vec4 lamp[${LIGHTS}]; vec3 firelight(vec3 P, vec3 n) { vec3 f = vec3(0.); for (int i = 0; i < lamps; i++) { vec3 v = lamp[i].xyz - P; float e = dot(v, v); f += lamp[i].w * (.3 + .7 * max(0., dot(n, v) / sqrt(e + .01))) / (1. + e * .03 + e * e * .00006); } return f * vec3(1., .42, .11); }\n`;
// Where a piece is at a given moment, worked out from the piece's own middle c, so nothing is stored or stepped.
// Everything above the break comes down as one block and is
// eaten from below; everything under it holds until the block arrives, then bursts outward.
const MOVE = `uniform float time; uniform vec4 frame, how; float expires; const float A = 6.2, G = 9.8; // frame: middle and half size; how: height of the break, top, direction it leans
  vec4 dice(vec3 c) { uvec3 q = uvec3(ivec3(floor(c * 64.)) + 65536); uint h = q.x * 374761393u ^ q.y * 668265263u ^ q.z * 1440662683u; h = (h ^ h >> 13) * 1274126177u; h ^= h >> 16; uvec4 v = uvec4(h, h * 747796405u + 1u, h * 2891336453u + 7u, h * 1597334677u + 3u); v ^= v >> 15; v *= 0x85ebca6bu; v ^= v >> 13; return vec4(v & 0xffffffu) / 16777215.; }
  vec3 spin(vec3 v, vec3 a, float t) { float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1. - c); }
  vec3 block(vec3 p, float t) { float q = min(.2, .02 * t * t); p.z -= .5 * A * t * t; float z = p.z + .5 * A * t * t - how.x; p.xy += how.zw * z * q; return p; }
  // loose: 0 while the piece still belongs to the wall, 1 once it is flying. size: shrinks into the heap after landing.
  vec3 fall(vec3 c, out float loose, out mat3 axes) { axes = mat3(1.); vec4 r = dice(c), r2 = dice(c.zxy + 9.); float w = dot(c.xy - frame.xy, how.zw) / frame.z, delay = .35 * (1. - clamp(w, -1., 1.)), jitter = .12 * r.x, t = time - delay - jitter; bool up = c.z > how.x; loose = 0.; if (t <= 0.) return c;
    float rel = up ? max(.4, how.x * (.1 + .75 * r.y * r.y)) : 0., tr = sqrt(2. * max(0., up ? c.z - rel : how.x - c.z) / A); if (t < tr) { if (up) { axes[2].xy = how.zw * min(.2, .02 * t * t); return block(c, t); } return c + vec3((r2.xy - .5) * .1 * smoothstep(tr - .5, tr, t), 0.); }
    float s = t - tr; vec3 at = up ? block(c, tr) : c; vec2 o = c.xy - frame.xy; float far = length(o) / frame.z; o = normalize(o + (r2.xy - .5) * frame.z * .5); vec3 v0 = vec3(o * (1.2 + 5.5 * r.z * r.z) * (.3 + .7 * min(1., far)), up ? -A * tr * .5 : 1.5 * r.w); float rest = .2 + 2.6 * r.w * max(.15, 1. - far * .6), land = (v0.z + sqrt(max(0., v0.z * v0.z + 2. * G * (at.z - rest)))) / G, m = min(s, max(.05, land)), gone = clamp((s - land - .25) / .7, 0., 1.);
    expires = delay + jitter + tr + max(0., land + .25 + .7);
    loose = smoothstep(0., .3, s); float size = 1. - gone * gone; vec3 p = at + vec3(v0.xy * (1. - exp(-1.1 * m)) / 1.1, v0.z * m - .5 * G * m * m); p.z = max(p.z, min(at.z, rest)) - gone * .6; vec3 axis = normalize(r2.xyz - .5 + .001);
    for (int i = 0; i < 3; i++) axes[i] = spin(axes[i], axis, (1.5 + 4.5 * r2.w) * m) * size;
    return p; }\n`;
export const FALL_VERTEX =
  V +
  `precision highp sampler2D;
      layout(location=0) in vec3 pos; layout(location=1) in float seed; layout(location=2) in uint mat; layout(location=3) in uint piece;
      uniform sampler2D ax, ay, az, centre;
      uniform int start; uniform mat4 M; uniform float base;
      out vec3 P, Q; flat out vec2 rot; flat out float S; flat out uint I; out float loose; flat out uint shard;
      void main() {
        rot = vec2(1., 0.); S = seed; I = mat; Q = pos;
        int i = int(piece) + start; shard = uint(i); ivec2 t = ivec2(i & 255, i >> 8);
        vec4 a = texelFetch(ax, t, 0), b = texelFetch(ay, t, 0), d = texelFetch(az, t, 0), e = texelFetch(centre, t, 0);
        P = e.xyz + mat3(a.xyz, b.xyz, d.xyz) * (pos - vec3(a.w, b.w, d.w)) + vec3(0., 0., base);
        loose = e.w;
        gl_Position = M * vec4(P, 1.);
      }`;

export class Fx {
  // height of the land is not needed: smoke and dust fade out where the pictures say something solid is.
  constructor(g, atlas, { cam, sun, org, most = 4096, sparks = 3072, crowded = false }) {
    Object.assign(this, { g, atlas, cam, sun, org, crowded });
    const gl = g.gl,
      SUN = `uniform mat4 sunM; uniform sampler2DShadow sunT; uniform float sunBias; float shadow(vec3 p) { vec3 q = (sunM * vec4(p, 1.)).xyz * .5 + .5; if (any(lessThan(q.xy, vec2(0.))) || any(greaterThan(q.xy, vec2(1.)))) return 1.; vec2 t = 1. / vec2(textureSize(sunT, 0)); float s = 0.; for (int i = 0; i < 4; i++) s += texture(sunT, vec3(q.xy + (vec2(i & 1, i >> 1) - .5) * t * 1.5, q.z - sunBias)); return s * .25; }\n`;
    // The pictures again, plus: a shadow that moves, firelight, and a fade from how things looked before the last
    // change.
    if (atlas)
      this.show = g.prog(
        atlas.showV,
        F +
          UNPACK +
          SUN +
          GLOW +
          `in vec2 T; flat in float layer, solid; flat in vec2 zr; uniform usampler2DArray atlas; uniform float midT, fade, same, casting; uniform vec3 Lsun, Lsky, right, vup, fwd; uniform vec4 Lx, org; uniform sampler2D old, oldZ; uniform ivec2 slip; out vec4 o;
      void main() { uvec2 u = texelFetch(atlas, ivec3(ivec2(T), int(layer)), 0).xy; vec3 C; float s, k, r, w; unpack(u, C, s, k, r, w); float d = zr.x + float(u.x & 65535u) / 65535. * zr.y; vec3 P = right * (org.x + gl_FragCoord.x / org.z) + vup * (org.y + gl_FragCoord.y / org.z) + fwd * d, n = cross(dFdx(P), dFdy(P)); if (w < (solid > 0. ? .3 : .08)) discard; float z = clamp((d - midT) / 8000. + .5, 0., 1.); gl_FragDepth = z; float nl = length(n); n = nl > 1e-6 && nl < 1. ? n / nl : -fwd; if (dot(n, fwd) > 0.) n = -n;
        if (casting > 0. && s > 0.) s *= shadow(P); vec3 c = C * (s * Lsun + skyTint(k) * Lsky) + r * GLASS * Lx.x; c += (C + .01) * firelight(P, n);
        if (fade > 0.) { ivec2 q = ivec2(gl_FragCoord.xy) + slip; vec4 b = texelFetch(old, q, 0); if (b.w > .5 && (same < .5 || abs(texelFetch(oldZ, q, 0).r - z) < .00008)) c = mix(c, b.rgb / b.w, fade); } o = vec4(c, solid > 0. ? 1. : w); }`,
      );
    // Compute one rigid transform per shard. The main and shadow draws
    // fetch it by vertex ID, instead of running the physics on every corner.
    this.poseP = g.prog(
      V +
        MOVE +
        `
      layout(location=0) in vec3 c;
      uniform int start;
      uniform vec2 grid;
      flat out vec4 a, b, d, e;
      void main() {
        int i = gl_VertexID + start;
        gl_PointSize = 1.;
        gl_Position = vec4((vec2(i & 255, i >> 8) + .5) / grid * 2. - 1., 0., 1.);
        float loose;
        mat3 axes;
        vec3 p = fall(c, loose, axes);
        a = vec4(axes[0], c.x); b = vec4(axes[1], c.y); d = vec4(axes[2], c.z); e = vec4(p, loose);
      }`,
      F +
        `flat in vec4 a, b, d, e;
        layout(location=0) out vec4 x; layout(location=1) out vec4 y;
        layout(location=2) out vec4 z; layout(location=3) out vec4 w;
        void main() { x = a; y = b; z = d; w = e; }`,
    );
    this.castP = g.prog(FALL_VERTEX, F + 'void main() {}');
    // Same ballistic calculation as poseP. With a far-future time the
    // shader can discard all outputs except the end of the shrink curve.
    this.expiryP = g.prog(
      V +
        MOVE +
        `
      layout(location=0) in vec3 c;
      uniform int start;
      uniform vec2 grid;
      flat out float endTime;
      void main() {
        int i = gl_VertexID + start;
        gl_PointSize = 1.;
        gl_Position = vec4((vec2(i & 255, i >> 8) + .5) / grid * 2. - 1., 0., 1.);
        float loose;
        mat3 axes;
        expires = 0.;
        fall(c, loose, axes);
        endTime = expires;
      }`,
      F + 'flat in float endTime; out vec4 o; void main() { o = vec4(endTime); }',
    );
    this.retire = true;
    // At rest a piece shows exactly what was baked, read from the picture by where the piece used to be. Sides the
    // picture never saw are painted on the spot.
    // In a district collapse only newly exposed interiors skip procedural
    // fine texture. Keep their real material, burn, lighting and motion.
    const surface = crowded ? 'm0.rgb' : 'shade(m0, m1, m2, Q, q, S, w)';
    if (atlas)
      this.fallP = g.prog(
        FALL_VERTEX,
        g.SURF +
          SCORCH +
          UNPACK +
          GLOW +
          `precision highp usampler2D; in float loose; uniform usampler2D pic; uniform vec4 org, box; uniform vec2 zr; uniform vec3 right, vup, Lsun, Lsky; uniform vec4 Lx; uniform float base; out vec4 o;
      void main() { vec3 n = nrm(), W = Q + vec3(0., 0., base), q = cross(dFdx(Q), dFdy(Q)); q = dot(q, q) > 0. ? normalize(q) : vec3(0., 0., 1.); if (dot(q, fwd) > 0.) q = -q; ivec2 t = ivec2(floor(vec2(dot(W, right) - org.x, dot(W, vup) - org.y) * org.z - box.xy)); float d = dot(W, fwd), nl = max(0., dot(n, sun)), live = nl > 0. ? nl * sunVis(P, n) : 0., sk = .3 + .3 * n.z; vec3 C; float s = live, k = sk, r = 0., w = 0.; bool seen = false; uvec2 u;
        if (all(greaterThanEqual(t, ivec2(0))) && all(lessThan(t, ivec2(box.zw)))) { u = texelFetch(pic, t, 0).xy; seen = (u.x >> 16 & 7u) > 0u && abs(zr.x + float(u.x & 65535u) / 65535. * zr.y - d) < .5; }
        if (seen) { unpack(u, C, s, k, r, w); s = mix(s, live, loose); k = mix(k, sk, loose * .7); r *= 1. - loose; } else { vec4 m0 = mt(0), m1 = mt(1), m2 = mt(2); int T = int(m0.w + .5); C = ${surface}; scorch(C, w, T, Q, q); }
        o = vec4(C * (s * Lsun + skyTint(k) * Lsky) + r * GLASS * Lx.x + (C + .01) * firelight(P, n), 1.); }`,
      );
    // Puffs. Each is one picture that knows its birth and works out its own place; nothing is stepped or sorted.
    const PUFF =
      V +
      `layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec4 d; uniform mat4 M; uniform vec3 right, vup, fwd, wind; uniform float time, ppm; uniform vec2 view; out vec2 T; out vec4 K; flat out vec2 spin; out float dep; flat out float kind; // a: place, birth. b: speed, life. c: size at first and last, kind, chance. d: darkness, strength, heat, drag
      void main() { float t = time - a.w, u = t / b.w; kind = c.z; dep = 0.; spin = vec2(1., 0.); K = vec4(0.); gl_Position = vec4(2., 2., 2., 1.); T = vec2(0.); if (t < 0. || u >= 1. || b.w <= 0.) return; float g = (1. - exp(-d.w * t)) / d.w; vec3 p = a.xyz + b.xyz * g + wind * (kind == 1. ? .45 : kind == 0. ? 1. : .5) * (t - g); if (kind == 0.) p += vec3(sin(t * .7 + c.w * 40.), cos(t * .6 + c.w * 70.), 0.) * .35 * t * .5; if (kind == 3.) p.z -= 3. * t * t;
        float size = mix(c.x, c.y, kind < 2. ? 1. - pow(1. - u, 2.2) : u); vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float n = c.w * 6.2832 + (kind < 2. ? (c.w - .5) * t * .5 : 0.); spin = kind == 2. ? vec2(1., 0.) : vec2(cos(n), sin(n)); T = q; K = vec4(d.xyz, u); vec2 s = kind == 2. ? vec2(.6 + .5 * fract(c.w * 7.), 1.1 + .6 * fract(c.w * 13.)) : vec2(1.); vec4 o = M * vec4(p - fwd * size * .5, 1.); o.xy += q * s * size * ppm / view * 2.; dep = dot(p, fwd); gl_Position = o; }`;
    const LOOK =
      'in vec2 T; in vec4 K; flat in vec2 spin; in float dep; flat in float kind; uniform sampler2D puff; out vec4 o; vec4 tex(float c) { vec2 q = vec2(spin.x * T.x - spin.y * T.y, spin.y * T.x + spin.x * T.y) * .5 + .5; return texture(puff, vec2((clamp(q.x, .01, .99) + floor(fract(c) * 4.)) * .25, clamp(q.y, .01, .99))); }\n';
    this.smokeP = g.prog(
      PUFF,
      F +
        LOOK +
        `uniform sampler2D zed; uniform float midT, scale; uniform vec2 ember; uniform vec3 Lsun, Lsky, right, vup, fwd, sun, ash, soil; void main() { vec4 t = tex(K.w * 0. + spin.x * 7.3 + 9.); float z = (texelFetch(zed, ivec2(gl_FragCoord.xy * scale), 0).r - .5) * 8000. + midT, soft = clamp((z - dep) / 2.5 + .5, 0., 1.), a = t.a * K.y * soft * smoothstep(0., .1, K.w) * (kind == 1. ? 1. - smoothstep(.35, 1., K.w) : 1. - smoothstep(.45, 1., K.w)); if (a < .004) discard;
      vec2 e = t.xy * 2. - 1.; e = vec2(spin.x * e.x + spin.y * e.y, spin.x * e.y - spin.y * e.x); vec3 n = normalize(right * e.x + vup * e.y - fwd * .9); float l = max(0., .35 + .65 * dot(n, sun)); vec3 c = mix(ash, soil, K.x) * (Lsun * l * (.35 + .65 * t.z) + Lsky * (.75 + .35 * n.z)); c += K.z * ember.x * exp(-K.w * ember.y) * vec3(1.1, .3, .05) * (.4 + .6 * t.z); o = vec4(c * a, a); }`,
    );
    this.flameP = g.prog(
      PUFF,
      F +
        LOOK +
        `uniform float glow; void main() { if (kind == 3.) { float a = max(0., 1. - length(T)) * (1. - K.w); o = vec4(vec3(3.2, 1.1, .2) * a * K.y, 0.); return; } if (kind == 4.) { float a = max(0., 1. - dot(T, T)); o = vec4(vec3(1.5, .5, .1) * a * a * a * K.y * sin(min(1., K.w) * 3.1416), 0.); return; } vec4 t = tex(K.x); vec2 q = vec2(T.x * (1. + 1.2 * max(0., T.y + .3)), T.y) + (t.xy - .5) * vec2(.75, .5); float body = max(0., 1. - dot(q, q)) * (.35 + 1.1 * t.z), v = body - K.w * .72 - .10; if (v <= 0.) discard; float h = clamp(v * 2.6, 0., 1.); vec3 c = mix(vec3(.8, .09, .01), vec3(2.1, .62, .07), h); c = mix(c, vec3(3.6, 2.1, .6), smoothstep(.72, 1.25, h)); float a = clamp(v * 5., 0., 1.) * K.y; o = vec4(c * a * glow, a * .55); }`,
    );
    this.overP = g.prog(
      FS,
      F + 'uniform sampler2D t; uniform vec2 px; out vec4 o; void main() { o = texture(t, gl_FragCoord.xy * px); }',
    );
    this.puff = this.puffs();
    this.smoke = this.ring(most);
    this.fire = this.ring(sparks);
    this.plain = gl.createSampler();
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.samplerParameteri(this.plain, p, gl.NEAREST);
    gl.samplerParameteri(this.plain, gl.TEXTURE_COMPARE_MODE, gl.NONE);
    this.many = 1; // draws everything this many times over, to time several events at once
    this.falls = [];
    this.fade = 0;
    this.lamp = new Float32Array(LIGHTS * 4);
    this.lamps = [];
    this.wind = [1.7, 2.9, 2.3];
    this.time = 0;
    this.dirt = [0.35, 0.3, 0.245];
    this.ash = [0.05, 0.045, 0.043];
    this.off = this.scrap();
    this.ok = { glow: 1 };
  }
  scrap() {
    const g = this.g,
      gl = g.gl,
      t = g.tex(4, 4, gl.DEPTH_COMPONENT24),
      f = g.fbo([], t);
    gl.viewport(0, 0, 4, 4);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.deleteFramebuffer(f);
    return {
      sunT: t,
      sunM: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      sunBias: 0,
      none: g.tex(1, 1, gl.RGBA8),
      sun: this.sun,
    };
  }
  // Four soft lumpy balls: which way each point faces, how lit it is, how thick.
  puffs() {
    const g = this.g,
      gl = g.gl,
      t = g.tex(1024, 256, gl.RGBA8, 0, true),
      f = g.fbo([t]);
    gl.viewport(0, 0, 1024, 256);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    g.quad(
      g.prog(
        FS,
        F +
          SHADE +
          'out vec4 o; float ball(vec2 p, float k) { float h = 0.; for (int i = 0; i < 26; i++) { float a = h3(float(i), k, 1.) * 6.2832, d = sqrt(h3(float(i), k, 2.)) * .62, r = .16 + .22 * h3(float(i), k, 3.); vec2 q = p - vec2(cos(a), sin(a)) * d; h = max(h, sqrt(max(0., r * r - dot(q, q))) + .25 * (1. - d)); } return h; } void main() { float k = floor(gl_FragCoord.x / 256.); vec2 p = (vec2(mod(gl_FragCoord.x, 256.), gl_FragCoord.y) / 128. - 1.) * 1.04; p += (vec2(fbm(p.x * 5. + 20., p.y * 5. + 20., k + 1.), fbm(p.x * 5. + 50., p.y * 5. + 20., k + 7.)) - .5) * .22; float e = .02, h = ball(p, k), x = ball(p + vec2(e, 0.), k), y = ball(p + vec2(0., e), k); vec2 n = clamp(-vec2(x - h, y - h) / e * .45, -1., 1.); float a = smoothstep(.04, .5, h + .22 * (fbm(p.x * 7. + 30., p.y * 7. + 30., k + 3.) - .5)) * smoothstep(1., .5, length(p)); o = vec4(n * .5 + .5, clamp(h * 1.9, 0., 1.), a); }',
      ),
      {},
    );
    gl.deleteFramebuffer(f);
    return t;
  }
  ring(n) {
    const gl = this.g.gl,
      r = {
        n,
        vao: gl.createVertexArray(),
        buf: gl.createBuffer(),
        data: new Float32Array(n * 16),
        at: 0,
        from: 0,
        live: 0,
      };
    gl.bindVertexArray(r.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, r.buf);
    gl.bufferData(gl.ARRAY_BUFFER, r.data, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    return r;
  }
  // Newest go into lower slots, so older puffs, which have risen nearer the eye, are drawn over them.
  add(r, ...v) {
    const k = r.n - 1 - (r.at % r.n);
    r.data.set(v, k * 16);
    r.at++;
    r.live = Math.min(r.n, r.live + 1);
  }
  send(r) {
    if (r.at === r.from) return;
    const gl = this.g.gl,
      k = Math.min(r.n, r.at - r.from),
      a = r.n - 1 - ((r.at - 1) % r.n),
      m = Math.min(k, r.n - a);
    gl.bindBuffer(gl.ARRAY_BUFFER, r.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, a * 64, r.data, a * 16, m * 16);
    if (k > m) gl.bufferSubData(gl.ARRAY_BUFFER, 0, r.data, 0, (k - m) * 16);
    r.from = r.at;
  }
  paint(r, p, U, plain) {
    const g = this.g,
      gl = g.gl;
    while (r.live) {
      const i = (r.n - 1 - ((r.at - r.live) % r.n)) * 16;
      if (r.data[i + 3] + r.data[i + 7] > this.time) break;
      r.live--;
    }
    if (!r.live) return;
    g.use(p, U);
    if (plain) gl.bindSampler(p.u[plain].unit, this.plain);
    gl.bindVertexArray(r.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, r.buf);
    const a = r.n - 1 - ((r.at - 1) % r.n),
      first = Math.min(r.live, r.n - a);
    for (const [from, n] of [
      [a, first],
      [0, r.live - first],
    ]) {
      if (!n) continue;
      for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, from * 64 + i * 16);
      for (let q = 0; q < this.many; q++) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    if (plain) gl.bindSampler(p.u[plain].unit, null);
  }
  // At the end of the next frame: remember the screen without its smoke and flames, make the change, then blend from
  // the old look to the new. same: only where the same surface is still there.
  turn(seconds, same, change) {
    this.want = { seconds, same, change };
  }
  keep(T, { seconds, same }) {
    const g = this.g,
      gl = g.gl,
      { w, h } = T.t,
      K = (this.old = g.scratch('old' + w + 'x' + h, () => {
        const t = g.tex(w, h, gl.RGBA16F),
          z = g.tex(w, h, gl.DEPTH_COMPONENT24);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.NONE);
        return { t, z, f: g.fbo([t], z) };
      }));
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, K.f);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    this.fade = 1;
    this.fadeFor = seconds;
    this.same = same ? 1 : 0;
    this.oldAt = this.seen;
  }
  // Keep light evaluation bounded per pixel. Share the budget round-robin,
  // retaining the strongest source on each building first.
  lightFires(fires) {
    if (fires.length === 1) {
      this.lamps = fires[0].lamps;
      return;
    }
    this.lamps = [];
    for (let i = 0; i < LIGHTS; i++) {
      const before = this.lamps.length;
      for (const f of fires)
        if (f.lamps[i]) {
          this.lamps.push(f.lamps[i]);
          if (this.lamps.length === LIGHTS) return;
        }
      if (before === this.lamps.length) break;
    }
  }
  drop(m, pic, o) {
    this.falls.push({ m, pic, t: 0, live: m.n, ...o });
  }
  releaseFall(f) {
    if (f.pic) this.g.giveBack(f.pic.s);
    if (f.plan?.parts) {
      const gl = this.g.gl;
      gl.bindVertexArray(f.m.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, f.m.full);
      for (const p of f.plan.parts) if (p.elements) gl.deleteBuffer(p.elements);
    }
  }
  clearFalls() {
    for (const f of this.falls) this.releaseFall(f);
    this.falls.length = 0;
  }
  step(dt) {
    this.time += dt;
    if (this.fade) this.fade = Math.max(0, this.fade - dt / this.fadeFor);
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i];
      f.t += dt;
      if (f.t > f.lasts) {
        this.releaseFall(f);
        this.falls.splice(i, 1);
      }
    }
  }
  deadlines(pending) {
    const { g } = this,
      gl = g.gl;
    const n = pending.reduce((sum, f) => sum + f.m.pieces, 0);
    const rows = Math.ceil(n / 256);
    const { fbo, data } = g.scratch('expiry' + rows, () => ({
      fbo: g.fbo([g.tex(256, rows, gl.RGBA32F)]),
      data: new Float32Array(256 * rows * 4),
    }));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, 256, rows);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    let start = 0;
    for (const f of pending) {
      g.use(this.expiryP, { grid: [256, rows], time: 1000, frame: f.frame, how: f.how, start });
      gl.bindVertexArray(f.m.sites);
      gl.drawArrays(gl.POINTS, 0, f.m.pieces);
      start += f.m.pieces;
    }
    gl.readPixels(0, 0, 256, rows, gl.RGBA, gl.FLOAT, data);
    start = 0;
    for (const f of pending) {
      scheduleDebris(f, data, start);
      start += f.m.pieces;
    }
  }
  drawFall(f, many = 1, full = false) {
    if (!full && !f.live) return;
    const gl = this.g.gl;
    gl.bindVertexArray(f.m.vao);
    for (let i = 0; i < many; i++) {
      if (full || !f.plan?.parts) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, f.m.full);
        gl.drawElements(gl.TRIANGLES, f.m.n, gl.UNSIGNED_INT, 0);
      } else
        for (const p of f.plan.parts)
          if (p.live) {
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.elements || f.m.full);
            gl.drawElements(gl.TRIANGLES, p.live, gl.UNSIGNED_INT, p.elements ? 0 : p.first * 4);
          }
    }
  }
  poses() {
    const { g, falls } = this,
      gl = g.gl;
    if (this.retire) {
      const pending = falls.filter(f => f.m.source && !f.plan);
      if (pending.length) this.deadlines(pending);
      this.indices = updateDebris(falls, this.indices, (f, part, a) => {
        gl.bindVertexArray(f.m.vao);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, (part.elements ||= gl.createBuffer()));
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STREAM_DRAW, 0, part.live);
      });
    }
    const count = falls.reduce((n, f) => n + f.m.pieces, 0);
    const rows = 2 ** Math.ceil(Math.log2(Math.max(32, count / 256)));
    const { fbo, fields } = g.scratch('poses' + rows, () => {
      const [ax, ay, az, centre] = Array.from({ length: 4 }, () => g.tex(256, rows, gl.RGBA32F));
      return { fbo: g.fbo([ax, ay, az, centre]), fields: { ax, ay, az, centre } };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, 256, rows);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    let start = 0;
    for (const f of falls) {
      g.use(this.poseP, { grid: [256, rows], time: f.t, frame: f.frame, how: f.how, start });
      gl.bindVertexArray(f.m.sites);
      if (f.live || this.checkPoses) gl.drawArrays(gl.POINTS, 0, f.m.pieces);
      f.U = { start, base: f.base, ...fields };
      start += f.m.pieces;
    }
    this.checkPoses?.(gl, falls, rows);
  }
  // All falling meshes share one moving shadow, including on each other.
  shadows() {
    const { g, falls } = this,
      gl = g.gl;
    if (!falls.length) return this.off;
    this.pass?.('poses');
    this.poses();
    this.pass?.('shadows');
    const mid = falls[0].mid.slice();
    let R = falls[0].R,
      size = 1024;
    if (falls.length > 1) {
      for (let i = 0; i < 3; i++) {
        let lo = Infinity,
          hi = -Infinity;
        for (const f of falls) {
          lo = Math.min(lo, f.mid[i] - f.R);
          hi = Math.max(hi, f.mid[i] + f.R);
        }
        mid[i] = (lo + hi) / 2;
      }
      R = Math.max(...falls.map(f => f.R + Math.hypot(...mid.map((v, i) => v - f.mid[i]))));
      size = 2048;
    }
    const S = g.sunMap([], this.sun, mid, R, size, true, R, 'fall');
    gl.bindFramebuffer(
      gl.FRAMEBUFFER,
      g.scratch('fallcast' + size, () => g.fbo([], S.sunT)),
    );
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, size, size);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for (const f of falls) {
      g.use(this.castP, { ...f.U, M: S.sunM });
      this.drawFall(f, this.many);
      f.S = S;
    }
    return S;
  }
  // One frame: the pictures, then everything live, then the usual finish.
  draw(x, y, w, h, midT, L, pictures) {
    const { cam, org } = this,
      k = cam.ppm,
      v = { u0: org.u + x / k, v1: org.v + (y + h) / k, w, h },
      M = viewMat(
        cam,
        v,
        cam.fwd.map(a => a * midT),
        4000,
      ),
      at = [v.u0, org.v + y / k, k, 0],
      eye = { right: cam.right, vup: cam.up, fwd: cam.fwd, midT };
    const S = this.shadows();
    const slip = this.oldAt ? [x - this.oldAt[0], y - this.oldAt[1]] : [0, 0],
      n = Math.min(LIGHTS, this.lamps.length),
      lamp = this.lamp;
    for (let i = 0; i < n; i++) lamp.set(this.lamps[i], i * 4);
    this.seen = [x, y];
    this.glow = { lamps: n, lamp };
    this.pass?.('town');
    const O = this.atlas.draw(x, y, w, h, midT, L, {
      P: this.show,
      U: {
        ...S,
        ...eye,
        org: at,
        casting: this.falls.length ? 1 : 0,
        fade: this.fade * this.fade * (3 - 2 * this.fade),
        same: this.same || 0,
        old: this.fade ? this.old.t : this.off.none,
        oldZ: this.fade ? this.old.z : this.off.none,
        slip,
        lamps: n,
        lamp,
      },
      over: T => {
        const W = this.want;
        if (W) this.keep(T, W);
        if (!pictures) this.over(T, w, h, L, M, at, eye);
      },
    });
    if (this.want) {
      const f = this.want.change;
      this.want = null;
      f();
    }
    this.pass?.();
    return O;
  }
  over(T, w, h, L, M, at, eye) {
    const { g, cam } = this,
      gl = g.gl,
      k = cam.ppm;
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const B = M.slice();
    B[14] -= 0.25 / 4000;
    if (!this.crowded && this.falls.length) {
      // The rubble has overlapping floors and double-sided interiors. Settle
      // visibility first so only the front surface runs the material shader.
      this.pass?.('depth');
      gl.colorMask(false, false, false, false);
      for (const f of this.falls) {
        g.use(this.castP, { ...f.U, M: B });
        this.drawFall(f);
      }
      gl.colorMask(true, true, true, true);
    }
    this.pass?.('debris');
    for (const C of this.falls) {
      const { m, pic } = C;
      g.use(this.fallP, {
        ...C.S,
        ...C.U,
        ...this.glow,
        ...g.light(L),
        ...eye,
        M: B,
        mats: m.mats,
        burn: C.burn,
        pic: pic.s,
        org: [this.org.u, this.org.v, k, 0],
        box: [pic.x, pic.y, pic.s.w, pic.s.h],
        zr: pic.zr,
      });
      this.drawFall(C, this.many);
    }
    this.particles(T, w, h, L, M, eye);
  }
  // Both the atlas and the live geometry pass supply a colour and depth target.
  particles(T, w, h, L, M, eye) {
    const { g, cam } = this,
      gl = g.gl,
      k = cam.ppm;
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST);
    this.pass?.('flames');
    this.send(this.smoke);
    this.send(this.fire);
    const U = {
      M,
      ...eye,
      ...g.light(L),
      wind: this.wind,
      time: this.time,
      ppm: k,
      view: [w, h],
      puff: this.puff,
      sun: this.sun,
      glow: this.ok.glow,
    };
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    if (this.fire.at && !this.bare) this.paint(this.fire, this.flameP, U);
    this.pass?.('smoke');
    if (this.smoke.at && !this.bare) {
      const s = this.crowded ? 3 : 2,
        W = Math.ceil(w / s),
        H = Math.ceil(h / s),
        Q = g.scratch(`half${W}x${H}`, () => {
          const t = g.tex(W, H, gl.RGBA16F, 0, true);
          return { t, f: g.fbo([t]) };
        });
      gl.bindFramebuffer(gl.FRAMEBUFFER, Q.f);
      gl.viewport(0, 0, W, H);
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.paint(
        this.smoke,
        this.smokeP,
        { ...U, zed: T.z, ember: this.ember || [1, 22], scale: s, ash: this.ash, soil: this.dirt },
        'zed',
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
      gl.viewport(0, 0, w, h);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      g.quad(this.overP, { t: Q.t, px: [1 / w, 1 / h] });
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    this.pass?.('post');
  }
}
