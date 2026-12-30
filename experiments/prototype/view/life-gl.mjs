// Draws many small moving models over the finished picture. It knows nothing of who they are: life/ says that, every frame.
//   const m = new Movers(g, fill);  stage.movers = m;   fill({ stage, town, curr, cam, sun }, m) calls m.add(kind, ...) for everybody in view.
// How: everything goes into a small picture of its own, 2 samples a pixel, which is then laid over F.rgb. Nothing here is averaged over frames, so without the samples small figures would crawl and flicker.
// One draw for each kind, twice: first the model pressed flat on the ground along the sun, which is its shadow, then the model. The shadows are written, not blended, so two that cross are no darker than one.
// Light is the picture's own: the same sun map, sky volume and colours as LIGHTING in buildings/orbit-shaders.mjs. A mover is hidden where depthT says that something stands nearer.
import { LIGHT } from '../../buildings/light.mjs'; import { dull } from '../kits/land-lines.mjs'; import { make, KINDS, BYTES, LIMBS } from '../life/models.mjs';
const V = '#version 300 es\nprecision highp float; precision highp int;\n', F = V + 'precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler3D;\n', STEP = 12; // STEP: numbers in an instance
const NEAR = 5.2; // pixels a metre from which the full models are drawn, not the light ones

const VERTEX = V + `
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 col; layout(location=3) in uint limb;
layout(location=4) in vec4 at;    // x, y, z, which way
layout(location=5) in vec4 move;  // metres walked, how much of a walk 0..1, slope, pose
layout(location=6) in vec4 tintA; layout(location=7) in vec4 tintB; layout(location=8) in vec4 tintC; layout(location=9) in float size;
uniform mat4 M; uniform vec4 limbs[${LIMBS * 2}]; uniform vec3 step_, sun, fwd, eye; uniform float time; uniform int flat_;
out vec3 P, N, C; out float dep, foot;
vec2 turned(vec2 p, vec2 o, float a) { float c = cos(a), s = sin(a); p -= o; return vec2(p.x * c - p.y * s, p.y * c + p.x * s) + o; }
void main() {
  vec4 A = limbs[int(limb) * 2], B = limbs[int(limb) * 2 + 1]; int kind = int(B.x);
  float slot = floor(col.w * 255. + .5), walk = move.y, pose = move.w, own = fract(at.x * .173 + at.y * .311 + tintA.x * 3.7) * 6.283;
  if (slot > 2.5 && tintC.w < .5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = pos, n = nor; float t1 = 0., t2 = 0., p0 = move.x / step_.x, D = step_.y, down = max(0., -pose), f = fract(p0 + B.y);
  float work = pose >= 1. ? 1. : 0., beat = work > 0. ? sin(move.x * 6.283) : 0.;
  if (kind == 1 || kind == 2) {
    // On the ground a foot goes back exactly as fast as the body goes on, so it stays where it was put. Then it is lifted and swung forward.
    bool set = f < D; float g = (f - D) / (1. - D), x = set ? 1. - 2. * f / D : -1. + 2. * smoothstep(0., 1., g), a = atan(B.z * x) * walk;
    if (set) p.z = A.y + (p.z - A.y) * mix(1., 1. / cos(a), walk);
    t1 = a + down * 1.25; t2 = (set ? 0. : -sin(g * 3.1416) * .85 * walk) - down * 2.3; if (kind == 1) t2 = 0.;
  } else if (kind == 3) { t2 = B.z * cos(6.283 * f) * walk + work * (.55 + .4 * beat); t1 = work * (-.32 + .2 * beat); if (pose < 1. && pose > .5) t2 += 1.15; }
  else if (kind == 9) t1 = work * (-.32 + .2 * beat);
  else if (kind == 4 || kind == 5) { t1 = -B.z * clamp(pose, 0., 1.) + .05 * sin(p0 * 12.566) * walk; if (kind == 5) { t1 = -limbs[int(limb) * 2 - 1].z * clamp(pose, 0., 1.) + .05 * sin(p0 * 12.566) * walk; t2 = B.z * clamp(pose, 0., 1.) + (pose > .5 ? .06 * sin(time * 5. + own) : 0.); } }
  else if (kind == 6) t1 = -move.x * B.z;
  else if (kind == 10) p.z *= move.x;
  else if (kind == 11) { float w = p.z; p.x *= move.x; p.z *= move.y; p.y += (1. - w) * move.y * (.16 + .16 * sin(time * 1.9 + own + p.x * 1.4) + .08 * sin(time * 4.3 + own * 2. + p.x * 3.)); n.x += .25 * cos(time * 1.9 + own + p.x * 1.4); }
  else if (kind == 12) p.z += abs(p.y) * (.15 + .75 * sin(time * (7. + own * .25) + own)) * step(-.35, sin(time * .8 + own * 3.));
  else if (kind == 7) p.x += (A.y - p.z) * B.z * sin(p0 * 12.566) * walk;
  else if (kind == 8) p.y += (A.y - p.z) * B.z * sin(time * 1.7 + own) * step(0., sin(time * .23 + own));
  if (t2 != 0.) { p.xz = turned(p.xz, A.zw, t2); n.xz = turned(n.xz, vec2(0.), t2); }
  if (t1 != 0.) { p.xz = turned(p.xz, A.xy, t1); n.xz = turned(n.xz, vec2(0.), t1); }
  p.z -= down * step_.z; if (kind != 1 && kind != 2 && kind != 6 && kind != 0 && kind < 10) p.z += .018 * cos(12.566 * (p0 - .3)) * walk;
  p.z = max(p.z, kind == 0 || kind == 12 ? -1. : 0.);
  p *= size; float pc = 1. / sqrt(1. + move.z * move.z); p.xz = vec2(p.x * pc - p.z * move.z * pc, p.z * pc + p.x * move.z * pc); n.xz = vec2(n.x * pc - n.z * move.z * pc, n.z * pc + n.x * move.z * pc);
  float c = cos(at.w), s = sin(at.w); P = vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z) + at.xyz; N = vec3(c * n.x - s * n.y, s * n.x + c * n.y, n.z);
  foot = P.z - at.z; if (flat_ == 1) { vec2 g = move.z * vec2(c, s); vec3 l = vec3(sun.xy, max(sun.z, .16)); P -= l * max(0., P.z - at.z - dot(g, P.xy - at.xy)) / max(.1, l.z - dot(g, l.xy)); P.z += .02; N = vec3(0., 0., 1.); }
  vec3 k = col.rgb * col.rgb; if (slot > .5) { vec3 t = slot < 1.5 ? tintA.rgb : slot < 2.5 ? tintB.rgb : tintC.rgb; k *= t * t; } C = k;
  dep = dot(P - eye, fwd); gl_Position = M * vec4(P, 1.);
}`;
const FRAGMENT = F + `
in vec3 P, N, C; in float dep, foot; out vec4 o;
uniform vec3 fwd, sun, Lsun, Lsky, BLK, GND, lo, sz, lo2, sz2; uniform float cell, cell2, sunBias, sunBias2, close, slack; uniform mat4 sunM, sunM2; uniform sampler2DShadow sunT, sunT2; uniform sampler3D sk, ok, sk2, ok2; uniform sampler2D depthT, lampT; uniform vec4 lampAt, Lx; uniform int flat_;
// As lamplight() in buildings/orbit-shaders.mjs: the street lamps round about, in one picture seen from above.
vec3 lamps(vec3 p, vec3 n) { vec2 q = (p.xy - lampAt.xy) * lampAt.z; if (Lx.y <= 0. || any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.)))) return vec3(0.); vec4 l = textureLod(lampT, q, 0.); if (l.x < .002) return vec3(0.); vec3 to = vec3(l.yz / l.x + lampAt.xy, l.w / l.x) - p; return Lx.y * l.x * vec3(1.9, 1.12, .5) * (.22 + .78 * max(0., dot(n, normalize(to)))) * smoothstep(-5., 1., to.z); }
float seen(sampler2DShadow t, mat4 m, vec3 p, float bias) { vec3 q = (m * vec4(p, 1.)).xyz * .5 + .5; if (any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.)))) return 1.; return texture(t, vec3(q.xy, q.z - bias)); }
float sky(sampler3D t, sampler3D k, vec3 lo, vec3 sz, vec3 p, vec3 n) { vec3 q = (p - lo) / sz, e = .5 / vec3(textureSize(t, 0)); q = clamp(q, e, 1. - e); vec4 s = texture(t, q) / max(texture(k, q).r, .08); return clamp(s.w + dot(s.xyz, n), 0., 1.); }
void main() {
  float z = texelFetch(depthT, ivec2(gl_FragCoord.xy), 0).r, d = (z - .5) * 8000.;
  if (z > 0. && (dep > d + slack || flat_ == 1 && dep < d - slack - .9)) discard;
  vec3 n = flat_ == 1 ? vec3(0., 0., 1.) : normalize(N); if (flat_ == 0 && dot(n, fwd) > 0.) n = -n;
  float a = 0., b = 1., k = 0., s = 1., up = (1. + n.z) * .5; if (close > 0.) { vec2 e = abs((sunM * vec4(P, 1.)).xy); k = 1. - smoothstep(.9, .97, max(e.x, e.y)); }
  if (k > 0.) a = seen(sunT, sunM, P + n * .06, sunBias); if (k < 1.) b = seen(sunT2, sunM2, P + n * .3, sunBias2);
  float direct = max(0., dot(n, sun)) * mix(b, a, k); vec3 p = P + vec3(0., 0., .5);
  k = 0.; if (close > 0.) { vec2 e = abs((p.xy - lo.xy) / sz.xy - .5); k = 1. - smoothstep(.43, .48, max(e.x, e.y)); }
  a = k > 0. ? sky(sk, ok, lo, sz, p + n * cell * .6, n) : 0.; vec2 e = abs((p.xy - lo2.xy) / sz2.xy - .5); b = k < 1. ? mix(sky(sk2, ok2, lo2, sz2, p + n * cell2 * .6, n), 1., smoothstep(.47, .5, max(e.x, e.y))) : 0.;
  s = min(up, mix(b, a, k)); vec3 S = (s * vec3(.62, .72, 1.) + (up - s) * BLK + (1. - up) * GND) * Lsky, D = direct * Lsun; const vec3 W = vec3(.3, .59, .11);
  if (flat_ == 1) { float q = dot(D, W); o = vec4(0., 0., 0., max(.94 * q / (q + dot(S, W) + 1e-4), .42 * smoothstep(.9, 0., foot))); if (o.a < .02) discard; return; } // where the sun doesn't reach, whatever is near the ground still keeps some of the sky from it
  o = vec4(sqrt(min(vec3(1.), C * (D + S + lamps(P, n)) * .5)), 1.);
}`;
const OVER = [V + 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }', F + 'uniform sampler2D t; out vec4 o; void main() { vec4 c = texelFetch(t, ivec2(gl_FragCoord.xy), 0); if (c.a <= 0.) discard; vec3 k = c.rgb / c.a; o = vec4(k * k * 2. * c.a, c.a); }'];

const packed = new Map(); // a colour as four bytes, stored as its square root like the models' own
export const tint = (hex, a = 1) => { const k = hex * 2 + a; let v = packed.get(k); if (v === undefined) { const b = dull(hex).map(x => Math.round(Math.sqrt(Math.min(1, x)) * 255)); packed.set(k, v = (b[0] | b[1] << 8 | b[2] << 16 | (a ? 255 : 0) << 24) >>> 0); } return v; };
export const tone = c => { const b = c.map(x => Math.round(Math.sqrt(Math.min(1, x)) * 255)); return (b[0] | b[1] << 8 | b[2] << 16 | 255 << 24) >>> 0; }; // the same from a material's own colour
const NONE = tint(0xffffff, 0), CLEAR = new Float32Array(4), FAR = new Float32Array([1]);

export class Movers {
  // fill(seen, movers): called every drawn frame. samples: 2 looks the same as 4 at every zoom; 0 for a card that can't afford them.
  constructor(g, fill, { samples = 2 } = {}) {
    this.g = g; this.fill = fill; this.samples = samples; this.active = true; this.lists = new Map(); this.meshes = new Map(); this.stats = { drawn: 0, tris: 0, draws: 0, script: 0 }; this.at = g.gl.createBuffer(); this.room = 0; this.all = new Float32Array(0);
    this.p = g.prog(VERTEX, FRAGMENT); this.overP = g.prog(...OVER);
  }
  // Has the browser finished with the shaders? Asking them anything before that would hold up the page.
  ready() { if (this.warm) return true; const { g } = this, ext = g.side ??= g.gl.getExtension('KHR_parallel_shader_compile') || false; if (ext) for (const p of [this.p, this.overP]) if (!g.gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) return false; return this.warm = true; }
  add(kind, x, y, z, a, dist = 0, walk = 0, slope = 0, pose = 0, A = 0xffffffff, B = 0xffffffff, C = NONE, size = 1) {
    const M = this.M, u = M[0] * x + M[4] * y + M[8] * z + M[12], v = M[1] * x + M[5] * y + M[9] * z + M[13], b = this.box; if (u < b[0]) b[0] = u; if (u > b[2]) b[2] = u; if (v < b[1]) b[1] = v; if (v > b[3]) b[3] = v;
    let l = this.lists.get(kind); if (!l) this.lists.set(kind, l = { n: 0, f: new Float32Array(16 * STEP), u: null }); if (!l.u) l.u = new Uint32Array(l.f.buffer); let o = l.n * STEP; if (o + STEP > l.f.length) { const f = new Float32Array(l.f.length * 2); f.set(l.f); l.f = f; l.u = new Uint32Array(f.buffer); }
    const f = l.f; f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = a; f[o + 4] = dist; f[o + 5] = walk; f[o + 6] = slope; f[o + 7] = pose; l.u[o + 8] = A; l.u[o + 9] = B; l.u[o + 10] = C; f[o + 11] = size; l.n++;
  }
  mesh(kind, light) {
    const key = kind + (light ? '-' : ''), was = this.meshes.get(key); if (was) return was; const { gl } = this.g, m = make(kind, light), vbo = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, m.buf, gl.STATIC_DRAW);
    for (const [i, n, t, norm, off] of [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, BYTES, off); } gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_BYTE, BYTES, 20); for (let i = 4; i < 10; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    this.g.geometry(m.buf.byteLength); const o = { ...m, buf: null, bytes: m.buf.byteLength, vbo, vao }; this.meshes.set(key, o); return o;
  }
  target(w, h) {
    if (this.w === w && this.h === h) return this.T; this.let(); const { g } = this, gl = g.gl, t = g.tex(w, h, gl.RGBA8), into = g.fbo([t]), n = Math.min(this.samples, gl.getParameter(gl.MAX_SAMPLES)), T = { t, into, n }; this.w = w; this.h = h;
    // The samples live in renderbuffers. Counted by hand, so the budget knows of them.
    const buf = (fmt, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); n ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; }; T.bytes = w * h * 8 * Math.max(1, n); g.geometry(T.bytes);
    T.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); T.r = [buf(gl.RGBA8, gl.COLOR_ATTACHMENT0), buf(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT)]; return this.T = T;
  }
  let() { const { T, g } = this; if (!T) return; g.free(T.t, T.into, T.f); for (const r of T.r) g.gl.deleteRenderbuffer(r); g.geometry(-T.bytes); this.T = null; this.w = 0; }
  dispose() { this.let(); const { gl } = this.g; for (const m of this.meshes.values()) { gl.deleteBuffer(m.vbo); gl.deleteVertexArray(m.vao); this.g.geometry(-m.bytes); } this.meshes.clear(); gl.deleteBuffer(this.at); gl.deleteProgram(this.p); gl.deleteProgram(this.overP); this.active = false; }

  // What the picture was lit with: from the stage if it says, or from the two light sets.
  maps(seen) { if (seen.maps) return seen.maps; const L = this.lights?.() || {}, near = seen.cam.ppm >= 1.7 && L.near, whole = L.whole; return whole && { ...(near || whole).uniforms(), ...whole.uniforms('2'), close: near ? 1 : 0 }; }
  // A fault here must not take the picture with it: it is told once, and the movers stay away from then on.
  draw(seen) { if (this.active) try { this.paint(seen); } catch (e) { this.active = false; this.fault = e; this.onfault?.(); console.warn('Life has stopped: ' + (e.stack || e)); const gl = this.g.gl; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); } }
  paint(seen) {
    if (!this.ready()) return; const { g } = this, gl = g.gl, { stage, curr, cam, sun } = seen, t0 = performance.now(), { w, h } = stage; for (const l of this.lists.values()) l.n = 0; this.M = curr; this.box = [1, 1, -1, -1]; this.fill(seen, this); let n = 0; for (const l of this.lists.values()) n += l.n; const S = this.stats; S.script = performance.now() - t0; S.drawn = n; S.tris = S.draws = 0; const maps = n && this.maps(seen); if (!maps) return;
    if (this.all.length < n * STEP) this.all = new Float32Array(Math.ceil(n * 1.5) * STEP); const kinds = []; let o = 0; for (const [k, l] of this.lists) if (l.n) { this.all.set(l.f.subarray(0, l.n * STEP), o * STEP); kinds.push([k, o, l.n]); o += l.n; }
    // Only the part of the picture where anything moves is cleared, copied and laid over: 9 m round everybody, for shadows and long carts.
    const pad = 9 * cam.ppm, B = this.box, x0 = Math.max(0, Math.floor((B[0] * .5 + .5) * w - pad)), y0 = Math.max(0, Math.floor((B[1] * .5 + .5) * h - pad)), x1 = Math.min(w, Math.ceil((B[2] * .5 + .5) * w + pad)), y1 = Math.min(h, Math.ceil((B[3] * .5 + .5) * h + pad)); if (x1 <= x0 || y1 <= y0) return;
    const T = this.target(w, h), light = cam.ppm < NEAR; gl.bindBuffer(gl.ARRAY_BUFFER, this.at); gl.bufferData(gl.ARRAY_BUFFER, this.all.subarray(0, n * STEP), gl.STREAM_DRAW);
    for (const [k, from] of kinds) { const m = this.mesh(k, light); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.at); const b = from * STEP * 4, s = STEP * 4; gl.vertexAttribPointer(4, 4, gl.FLOAT, false, s, b); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, s, b + 16); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(6 + i, 4, gl.UNSIGNED_BYTE, true, s, b + 32 + i * 4); gl.vertexAttribPointer(9, 1, gl.FLOAT, false, s, b + 44); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0); gl.depthMask(true); gl.clearBufferfv(gl.COLOR, 0, CLEAR); gl.clearBufferfv(gl.DEPTH, 0, FAR);
    const u = this.p.u; g.use(this.p, { M: curr, limbs: ZERO, step_: [1, .6, 0], sun, fwd: cam.fwd, eye: cam.mid, time: stage.now % 4096, flat_: 1, slack: .1 + .6 / cam.ppm, depthT: stage.depthT, lampT: this.dark ??= g.tex(1, 1, gl.RGBA8), lampAt: NOLAMP, ...g.light(LIGHT.day), ...seen.light, ...maps });
    for (const flat of [1, 0]) { gl.uniform1i(u.flat_.l, flat); if (flat) gl.disable(gl.DEPTH_TEST); else { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); } for (const [k, , many] of kinds) { const m = this.mesh(k, light); gl.uniform4fv(u.limbs.l, m.limbs); gl.uniform3f(u.step_.l, m.stride, m.duty, m.belly); gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, many); S.tris += m.tris * many; S.draws++; } }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.into); gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, stage.F.rgb); gl.viewport(0, 0, w, h); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); g.quad(this.overP, { t: T.t }); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); S.all = performance.now() - t0;
  }
}
const ZERO = new Float32Array(LIMBS * 8), NOLAMP = [0, 0, 0, 0]; export { KINDS };
