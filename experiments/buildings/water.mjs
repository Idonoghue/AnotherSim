// Rivers, ponds and white water. A mesh of type 'water' carries in its seed which way it runs, 0 for a pond, and in its
// colour how much of it is foam.
// The averaged picture holds what stands still: dark water over its bed, the bank's trees and houses upside down in it,
// the sky, the shade. waves() in
// view/stage.mjs then draws the movement over that picture, from the game's clock.
// the seed for water running in direction a
export const runs = a => 0.02 + 0.96 * ((((a / (2 * Math.PI)) % 1) + 1) % 1);
const LIE = `
// Across the water as it runs: x along the stream, y across. A pond has no direction.
vec2 stream(vec2 p, float seed, out bool still) { still = seed < .01; float a = 6.2831853 * (seed - .02) / .96; vec2 d = vec2(cos(a), sin(a)); return still ? p : vec2(dot(p, d), d.x * p.y - d.y * p.x); }
float froth(vec3 c) { return clamp((dot(c, vec3(.3333)) - .085) * 2.7, 0., 1.); }
// Foam is drawn out along the stream and full of holes. much: how much of it there is.
float lace(vec2 l, float much, float t) { float n = .55 * fbm((l.x - t) * .55, l.y * 1.9, 21.) + .45 * fbm((l.x - t * 1.35) * 1.7 + 5., l.y * 4.6, 23.); return smoothstep(-.16, .16, n - (.86 - .72 * much)); }
`;
export const WATER =
  LIE +
  `
uniform sampler2D past;    // the last finished picture, to find reflections in
uniform mat4 lastM;
uniform float hasPast;
vec3 water(vec3 p, uvec4 id) {
  vec3 c0 = mt(int(id.w & 0xffffffu) * 3).rgb, up = vec3(0., 0., 1.);
  bool still;
  vec2 l = stream(p.xy, unpackHalf2x16(id.z).x, still);
  float n1 = fbm(l.x * .3, l.y * .8, 3.), n2 = fbm(l.x * 1.1 + 9., l.y * 2.2, 7.), n3 = fbm(l.x * .05, l.y * .16, 13.), foam = froth(c0);
  vec2 tilt = (vec2(n1, n2) - .5) * (still ? .05 : .16);
  float open = skyAt(p, up), sunny = sunlight(p, up, 0) / max(.05, bright(sun.z));
  // Shallow water shows its bed; the river darkens within a stride or two of the bank.
  float deep = still ? 1. : max(0., p.z - base(p.xy)) + .12 * (n2 - .5), murk = 1. - exp(-deep * 2.6);
  // A pond is brown and thick from hooves and leaves, thinnest where they stir it least.
  vec3 thick = mix(vec3(.034, .027, .014), vec3(.019, .022, .010), smoothstep(.3, .7, fbm(p.x * .22, p.y * .22, 31.)));
  vec3 light = sunny * sun.z * Lsun + open * SKY * Lsky, c = mix(vec3(.052, .04, .024), still ? thick : mix(vec3(.0095, .0165, .0135), vec3(.014, .021, .013), n3), murk) * light;
  // The mirror. Looking down on level water, a thing h metres above it shows h metres below it: that far down the picture. So look up the picture for the
  // first thing at least as high above the water as it is far.
  float slant = 1. + fwd.z, F = .4 + .6 * slant * slant, unit = 2. * vup.z * org.z, jig = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + turn);
  vec3 above = Lsky * mix(vec3(.07, .13, .205), vec3(.12, .18, .24), n3) * (.45 + .6 * open) * (still ? .5 : 1.), seen = above;
  if (hasPast > 0.) {
    ivec2 last = textureSize(depthT, 0) - 1;
    for (int i = 0; i < 18; i++) {
      float h = 24. * pow((float(i) + jig) / 18., 1.7) + .15;
      vec2 q = gl_FragCoord.xy + vec2(tilt.x * h * 1.6 * org.z, h * unit * (1. + tilt.y));
      if (q.y > float(last.y)) break;
      float z = texelFetch(depthT, clamp(ivec2(q), ivec2(0), last), 0).r;
      if (z == 0.) continue;
      vec2 uv = org.xy + q / org.z;
      vec3 P = eye + right * uv.x + vup * uv.y + fwd * ((z - .5) * 8000.);
      float rise = P.z - p.z;
      if (rise < h * .9 || rise < .25) continue;
      vec2 at = (lastM * vec4(P, 1.)).xy * .5 + .5;
      if (all(greaterThan(at, vec2(0.))) && all(lessThan(at, vec2(1.)))) seen = mix(textureLod(past, at, 0.).rgb * mix(.95, .5, sat((rise - h) / 9.)), above, smoothstep(15., 24., h) * .8 + .08);
      break;
    }
  }
  c = mix(c, seen, F * mix(.75, 1., murk));
  // Sun on the ripples.
  vec3 w = normalize(vec3(tilt * 2.2, 1.));
  c += pow(max(0., dot(w, normalize(sun - fwd))), 300.) * .3 * sunny * Lsun;
  if (foam > 0.) c = mix(c, vec3(.55, .6, .59) * light, lace(l, foam, 0.) * (.35 + .6 * foam));
  if (Lx.y > 0.) c += vec3(.12) * lamplight(p, up);
  return c;
}`;
// Drawn over the finished picture, for pixels of water alone: the reflections waver, light and dark drift down the
// stream, foam runs.
export const WAVES =
  LIE +
  `
uniform usampler2D ident;
uniform sampler2D t, mats;
uniform vec3 eye, right, vup, fwd, org;
uniform vec2 size;
uniform float time;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  uvec4 id = texelFetch(ident, c, 0);
  int i = int(id.w & 0xffffffu) * 3;
  vec2 uv = org.xy + gl_FragCoord.xy / org.z;
  vec3 p = eye + right * uv.x + vup * uv.y + fwd * ((uintBitsToFloat(id.x) - .5) * 8000.);
  bool still;
  vec2 l = stream(p.xy, unpackHalf2x16(id.z).x, still);
  float foam = froth(texelFetch(mats, ivec2(i % 1020, i / 1020), 0).rgb), go = time * (still ? .04 : .42 + 1.9 * foam), near = smoothstep(1., 5., org.z);
  float a = fbm((l.x - go) * .7, l.y * 1.5 + time * .05, 31.), b = fbm((l.x - go * .8) * 1.9 + 3., l.y * 3.1 - time * .07, 33.), wide = fbm((l.x - go * .6) * .13, l.y * .34, 35.);
  vec2 off = (vec2(a, b) - .5) * min(9., org.z * (still ? .35 : 1.1));
  vec4 here = texelFetch(t, c, 0), there = texture(t, (gl_FragCoord.xy + off) / size);
  // Only from water to water: the same level lies that much deeper further up the picture.
  float want = here.a + off.y / org.z * sqrt(max(0., 1. - fwd.z * fwd.z)) / max(.1, -fwd.z);
  vec3 k = abs(there.a - want) < .45 ? there.rgb : here.rgb;
  k *= 1. + (still ? .1 : .34) * ((a + b - 1.) * near + (wide - .5) * 1.1);
  if (foam > 0.) k *= mix(1., .45 + 1.15 * lace(l, foam, go), foam);
  o = vec4(k, 1.);
}`;
