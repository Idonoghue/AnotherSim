// The shader the game draws trees with (`fixed` for cards of leaves, `bare` for what is solid), put into WGSL by hand from PLACED and visibility() in buildings/orbit-shaders.mjs
// and CORNER and CUT in buildings/cluster.mjs. The same ten numbers go from a corner to the pixels. y is turned over, so that rows lie in memory as WebGL's do.
import { SIZES } from '../../../buildings/leaf.mjs';
export const COMMON = `
diagnostic(off, derivative_uniformity);
struct All { show: array<vec4f, 3>, look: vec3f, still: f32, midst: vec3f, pad: f32 };
struct One { M: mat4x4f, first: u32 };
@group(0) @binding(0) var<uniform> all: All;
const SIZES = array<f32, 8>(${SIZES.join(', ')});
fn shown(sort: i32) -> f32 { return all.show[sort >> 2][sort & 3]; }
fn broadleaf(sort: i32) -> bool { return sort == 0 || sort == 6 || sort == 7; }
fn gone(s: f32) -> bool {
  if (s >= 0.) { return false; }
  let c = floor(-s); let f = fract(-s); let i = i32(c); let sort = (i >> 12) & 15; var out_ = shown(sort);
  if (out_ >= 1.) { return false; } if (out_ <= 0.) { return true; }
  if (broadleaf(sort)) { if ((i & 65536) != 0 && f < .24) { out_ = clamp((out_ - .62) * 2.9, 0., 1.); } else { out_ = min(1., 1.25 * sqrt(out_)); } }
  return fract(c * .61803 + f * SALTA) >= out_;
}
fn sized(a: f32) -> f32 { return SIZES[clamp(i32(a * .15915494 + .0002), 0, 7)]; }
fn turned(a: f32) -> vec2f { if (a == 0.) { return vec2f(1., 0.); } return vec2f(cos(a), sin(a)); }
fn tilt(c: i32, turn: f32) -> vec3f {
  let r = turned(turn); let h = vec2f(f32((c >> 6) & 63), f32(c & 63)) / 63. * 2. - 1.;
  var n = vec3f(h, 1. - abs(h.x) - abs(h.y));
  if (n.z < 0.) { n = vec3f((1. - abs(h.yx)) * (step(vec2f(0.), h) * 2. - 1.), n.z); }
  return normalize(vec3f(r.x * n.x - r.y * n.y, r.y * n.x + r.x * n.y, n.z));
}
fn cardOf(s: f32, corner: u32) -> vec3f {
  var CORNERS = array<vec2f, 3>(vec2f(0., 2.), vec2f(-1.7320508, -1.), vec2f(1.7320508, -1.));
  let c = i32(-s); let sort = (c >> 12) & 15; var pick = floor(fract(-s * 57.31 + f32(c & 4095) * .37) * 4.);
  if (broadleaf(sort)) { pick += .001 + .49 * (1. - shown(sort)); }
  var row = 0.; if (sort == 2) { row = 1.; } else if (sort == 10) { row = 2.; } else if (sort == 9 || sort == 1 || sort == 3 || sort == 4 || sort == 5) { row = 3.; }
  return vec3f(CORNERS[corner], select(pick + 4. * row, -1., (c & 65536) != 0 || sort == 11));
}
struct Out { @builtin(position) at: vec4f, @location(0) P: vec3f, @location(1) card: vec3f, @location(2) @interpolate(flat, first) leaf: vec4u };
fn placed(M: mat4x4f, corner: u32, pos: vec3f, seed: f32, mat: u32, at: vec4f, id: u32) -> Out {
  var o: Out; let r = turned(at.w); let q = pos * sized(at.w); o.card = vec3f(0.); o.leaf = vec4u(bitcast<u32>(seed), mat, id, bitcast<u32>(at.w));
  if (seed < 0.) {
    if (gone(seed)) { o.at = vec4f(2., 2., 2., 1.); return o; }
    let c = i32(-seed); o.card = cardOf(seed, corner); let sort = (c >> 12) & 15;
    if (sort != 2) { let n = tilt(c, at.w); if (sort == 11) { o.card = n; } else if (dot(n, all.look) > .08) { o.at = vec4f(2., 2., 2., 1.); return o; } }
  }
  o.P = vec3f(r.x * q.x - r.y * q.y, r.y * q.x + r.x * q.y, q.z); let g = M * vec4f(o.P + at.xyz, 1.);
  o.at = vec4f(g.x, -g.y, (g.z + g.w) * .5, g.w); o.P += at.xyz - all.midst; return o;
}
`;
export const VERTEX = `
@group(1) @binding(0) var<uniform> one: One;
@vertex fn vs(@builtin(vertex_index) i: u32, @location(0) pos: vec3f, @location(1) seed: f32, @location(2) mat: u32, @location(3) at: vec4f, @location(4) id: u32) -> Out { return placed(one.M, i % 3u, pos, seed, mat + one.first, at, id); }
@vertex fn land(@location(0) pos: vec3f) -> Out { return placed(one.M, 0u, pos, 0., one.first, vec4f(0.), 0u); }
`; // the number of the first material is added here, not at the pixel: the same sum, and nothing more is handed on
export const FRAGMENT = `
@group(0) @binding(1) var clusterT: texture_2d<f32>;
@group(0) @binding(2) var smooth_: sampler;
fn shaded(light: f32, turn: f32) -> f32 { return (floor(light * 63.) + select(.06 + .88 * fract(turn * 41.7), .5, turn == 0.)) / 64.; }
fn cluster(card: vec3f, chance: f32) -> vec4f {
  let cell = vec2f(floor(card.z) - 4. * floor(floor(card.z) / 4.), floor(card.z / 4.)); let wide = fwidth(card.xy);
  var t = textureSample(clusterT, smooth_, (cell + clamp(card.xy / 2.08 + .5, vec2f(.01), vec2f(.99))) * .25);
  let dx = dpdx(card.xy); let dy = dpdy(card.xy); let facing = 2. * abs(dx.x * dy.y - dx.y * dy.x) / max(dot(dx, dx) + dot(dy, dy), 1e-12);
  if (dot(card.xy, card.xy) > 1. || smoothstep(.22, .62, facing) <= fract(chance * SALTB + .31)) { return vec4f(-1.); }
  let span = max(wide.x, wide.y); let far = clamp(log2(span * 128.) * .4, 0., 1.); var there: f32;
  if (card.z >= 4.) { there = (t.a * mix(1., select(select(1.16, 1.45, card.z < 11.5), 2.15, card.z < 7.5), far) - .5) * mix(4., 1., far) + .5; }
  else {
    there = (t.a * mix(1., 1.27, far) - .5) * mix(4., 1.15, far) + .5; let gone_ = fract(card.z) * 2.;
    if (gone_ > .02 && smoothstep(-.16, .16, t.b - .16 - .62 * gone_) <= fract(chance * 3.71 + .17)) { there = -1.; }
    t = vec4f(mix(t.rgb, vec3f(.5, .5, .6), .5 * (1. - smoothstep(3., 9., 1. / max(span, 1e-6)))), t.a);
  }
  if (clamp(there, 0., 1.) <= chance) { return vec4f(-1.); }
  return t;
}
fn packed(z: f32, n_: vec3f, light: f32, id: u32, surface: u32) -> vec4u {
  let n = n_ / max(dot(abs(n_), vec3f(1.)), 1e-12); var h = n.xy; if (n.z < 0.) { h = (1. - abs(n.yx)) * (step(vec2f(0.), n.xy) * 2. - 1.); }
  let b = vec2u(vec2i(round(clamp(h, vec2f(-1.), vec2f(1.)) * 32767.))) & vec2u(65535u);
  return vec4u(bitcast<u32>(z), b.x | (b.y << 16), pack2x16float(vec2f(light, 0.)) | (id << 16), surface);
}
@fragment fn bare(v: Out) -> @location(0) vec4u {
  var n = cross(dpdx(v.P), dpdy(v.P)); let s = bitcast<f32>(v.leaf.x); var light = s; var surface = v.leaf.y; let c = i32(-s); let sort = (c >> 12) & 15;
  if (s < 0.) {
    light = fract(-s);
    if (sort == 11) { let m = normalize(v.card + vec3f(0., 0., 1e-6)); n = select(m, -m, dot(m, all.look) > .35); }
    else { surface |= 0x1000000u; if ((c & 65536) != 0) { let turn = bitcast<f32>(v.leaf.w); n = tilt(c, turn); if (broadleaf(sort)) { light = shaded(light, turn); } } }
  }
  return packed(v.at.z, n, light, v.leaf.z, surface);
}
@fragment fn cards(v: Out) -> @location(0) vec4u {
  let px = dpdx(v.P); let py = dpdy(v.P); var n = cross(px, py); let s = bitcast<f32>(v.leaf.x); var light = s; var surface = v.leaf.y; let c = i32(-s); let sort = (c >> 12) & 15; let turn = bitcast<f32>(v.leaf.w);
  if (s < 0.) {
    light = fract(-s);
    if (sort == 11) { let m = normalize(v.card + vec3f(0., 0., 1e-6)); n = select(m, -m, dot(m, all.look) > .35); }
    else if ((c & 65536) != 0) { surface |= 0x1000000u; n = tilt(c, turn); if (broadleaf(sort)) { light = shaded(light, turn); } }
    else {
      surface |= 0x1000000u; let S = light; let ux = dpdx(v.card.xy); let uy = dpdy(v.card.xy);
      let t = cluster(v.card, fract(fract(52.9829189 * fract(dot(v.at.xy, vec2f(.06711056, .00583715)))) + all.still * .618034));
      if (t.a < 0.) { discard; return vec4u(0u); }
      let T = normalize(px * uy.y - py * ux.y + 1e-9); let B = normalize(py * ux.x - px * uy.x + 1e-9); var tip: vec2f; let broad = v.card.z < 4.;
      if (broad) { tip = (t.xy - .5) * mix(1.25, .4, 1. - smoothstep(3.2, 9., 1. / max(max(abs(ux.x) + abs(uy.x), abs(ux.y) + abs(uy.y)), 1e-6))) + v.card.xy * .07; } else { tip = (t.xy - .5) * 1.5 + v.card.xy * .4; }
      n = tilt(c, turn) + (T * tip.x + B * tip.y) * sign(ux.x * uy.y - ux.y * uy.x) * .55;
      light = clamp(S * mix(.42, 1.42, t.b), 0., .99); if (broad) { light = shaded(light, turn); }
    }
  }
  return packed(v.at.z, n, light, v.leaf.z, surface);
}
`;
// The one thing tried that WebGL2 can't do. A compute pass looks at every triangle of every tree and lists those that can show; the list is drawn indirectly, its corners read from storage.
// Left out: leaves that are off the tree, face away, lie beyond the edge, stand edge-on (their pixels would all be thrown away) or miss the middle of every pixel. So the picture is the same.
const PULL = `
struct Lot { M: mat4x4f, first: u32, corner: u32, triangles: u32, copies: u32, base: u32, list: u32, arg: u32, pad: u32 };
@group(1) @binding(0) var<uniform> lot: Lot;
@group(1) @binding(1) var<storage, read> model: array<u32>;
@group(1) @binding(2) var<storage, read> spots: array<vec4f>;
@group(1) @binding(3) var<storage, read> nos: array<u32>;
fn posOf(k: u32) -> vec3f { return vec3f(bitcast<f32>(model[k]), bitcast<f32>(model[k + 1u]), bitcast<f32>(model[k + 2u])); }
`;
export const SIEVE = COMMON + PULL + `
@group(1) @binding(4) var<storage, read_write> list: array<u32>;
@group(1) @binding(5) var<storage, read_write> args: array<atomic<u32>>;
var<workgroup> some: atomic<u32>; var<workgroup> kept: array<u32, 64>; var<workgroup> from_: u32;
fn shows(copy: u32, tri: u32) -> bool {
  let k = (lot.corner + tri * 3u) * 5u; let seed = bitcast<f32>(model[k + 3u]); let at = spots[lot.base + copy]; var card = false;
  if (seed < 0.) {
    if (gone(seed)) { return false; }
    let c = i32(-seed); let sort = (c >> 12) & 15; if (sort != 2 && sort != 11 && dot(tilt(c, at.w), all.look) > .08) { return false; }
    card = sort != 11 && (c & 65536) == 0;
  }
  let r = turned(at.w); let s = sized(at.w); var p: array<vec2f, 3>;
  for (var i = 0u; i < 3u; i++) { let q = posOf(k + i * 5u) * s; let g = lot.M * vec4f(vec3f(r.x * q.x - r.y * q.y, r.y * q.x + r.x * q.y, q.z) + at.xyz, 1.); p[i] = (vec2f(g.x, -g.y) * vec2f(.5, -.5) + .5) * vec2f(1920., 1080.); }
  var lo = min(p[0], min(p[1], p[2])); var hi = max(p[0], max(p[1], p[2]));
  if (card) { // only the disc inside the triangle can show
    let m = (p[0] + p[1] + p[2]) / 3.; let v = (p[0] - m) * .5; let u = (p[2] - p[1]) / 3.4641016; let e = sqrt(u * u + v * v);
    if (2. * abs(u.x * v.y - u.y * v.x) < .218 * (dot(u, u) + dot(v, v))) { return false; }
    lo = m - e; hi = m + e;
  }
  lo -= .01; hi += .01; if (hi.x < 0. || hi.y < 0. || lo.x > 1920. || lo.y > 1080.) { return false; }
  return all_(ceil(lo - .5) <= floor(hi - .5));
}
fn all_(b: vec2<bool>) -> bool { return b.x && b.y; }
@compute @workgroup_size(64) fn sieve(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) here: u32) {
  if (id.x < lot.triangles * lot.copies) { let copy = id.x / lot.triangles; let tri = id.x % lot.triangles; if (shows(copy, tri)) { kept[atomicAdd(&some, 1u)] = (copy << 16u) | tri; } }
  workgroupBarrier(); let n = atomicLoad(&some);
  if (here == 0u && n > 0u) { from_ = atomicAdd(&args[lot.arg], n * 3u) / 3u; }
  let start = workgroupUniformLoad(&from_); if (here < n) { list[lot.list + start + here] = kept[here]; }
}
`;
export const PULLED = PULL + `
@group(1) @binding(4) var<storage, read> list: array<u32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> Out { let w = list[lot.list + i / 3u]; let copy = w >> 16u; let k = (lot.corner + (w & 65535u) * 3u + i % 3u) * 5u; return placed(lot.M, i % 3u, posOf(k), bitcast<f32>(model[k + 3u]), model[k + 4u] + lot.first, spots[lot.base + copy], nos[lot.base + copy]); }
`;
export const salted = (t, k) => t.replace('SALTA', (91.7 + k * 1e-5).toFixed(6)).replace('SALTB', (7.13 + k * 1e-6).toFixed(7)); // a number nobody can see, so that no driver has this shader in store
export const saltedGL = (t, k) => t.replace('f * 91.7)', `f * ${(91.7 + k * 1e-5).toFixed(6)})`).replace('chance * 7.13 ', `chance * ${(7.13 + k * 1e-6).toFixed(7)} `);
