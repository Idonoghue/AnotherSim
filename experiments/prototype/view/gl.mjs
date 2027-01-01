// The Gpu from buildings/gpu.mjs with a sync that really waits, and the shaders from buildings/orbit-shaders.mjs with a
// few lines swapped as they are compiled.
// The planned, quiet shaders have no fire or moving debris. Fail loudly if their source changes.
//
// CHANGES TO MERGE (search for the same letter below)
//  A  sync() clears its 1 x 1 target first. Without that it returns before the card has finished on this Mac.
//  B  The falling-debris and outline-test programs are not compiled: nothing here uses them.
//  C  relief.mjs RELIEF: base() and mapped() read the ring of ground tiles, and a rough map of the region where a tile
//  isn't there yet.
//  D  orbit-shaders.mjs LIGHTING: sunlight() blends two shadow maps. Mostly they are the near one and that of the whole
//  place; while one light takes over from another they are the new and the old: see `One light for another` in
//  index.mjs. The moving-sun pair and the map for burning buildings are gone.
//  E  orbit-shaders.mjs LIGHTING: the sky light does the same with two volumes. Leaves that lie beyond both are a
//  little darker, for no other tree shades them there.
//  I  orbit-shaders.mjs RESOLVE: under a still camera a change of the scene is eased in over many frames: see soften()
//  in stage.mjs.
//  J  RESOLVE and the water's mirror look for the last picture in the part of its targets that held one, which is not
//  all of them while it is kept: see keep.mjs.
//  H  fbm and noise come from a picture each, a byte a texel instead of four: see programs() in orbit-shaders.mjs.
//  G  The depth-only program knows how big a plant is and which of its leaves are out, as the picture does. show: see
//  SORTS in orbit-shaders.mjs.
//  F  PAINT does the same for stored colour and slope. Flowers have a map of their own, so slope takes four bytes, not
//  eight.
import { STREET } from './night.mjs';
import { Gpu } from '../../buildings/gpu.mjs';
import { FALL_VERTEX } from '../../buildings/fx-gl.mjs';
import { GROWN_DEPTH, CUT_DEPTH } from '../../buildings/orbit-shaders.mjs';

const swap = (t, a, b) => {
  const n = t.split(a).length - 1;
  if (n !== 1) throw Error(`view/gl.mjs: a shader line it changes was found ${n} times, not once: ${a.slice(0, 90)}`);
  return t.replace(a, () => b);
};
const between = (t, a, z, b) => {
  const i = t.indexOf(a),
    j = t.indexOf(z, i);
  if (i < 0 || j < 0) throw Error(`view/gl.mjs: a shader part it changes is gone: ${a.slice(0, 90)}`);
  return t.slice(0, i) + b + t.slice(j);
};

const relief = f => {
  // C
  f = swap(
    f,
    'uniform sampler2D coverT, heightT, shapesT;',
    `uniform sampler2D coverT, heightT, shapesT, readyT, coverFar, heightFar;
uniform vec4 farAt, ringBox;
uniform float ring; // 2: all of the view is in the ring. 1: ask tile by tile
bool held(vec2 q) { return ring > 1.5 || (all(greaterThan(q, ringBox.xy)) && all(lessThan(q, ringBox.zw)) && textureLod(readyT, q, 0.).r > .5); }
vec2 farOff(vec2 p) { return (p + farAt.xy) * farAt.zw; }`,
  );
  f = swap(
    f,
    'float base(vec2 p) { return textureLod(heightT, (p - mapAt.xy) * mapAt.z, 0.).r; }',
    `float base(vec2 p) {
  vec2 q = (p - mapAt.xy) * mapAt.z;
  if (held(q)) return textureLod(heightT, q, 0.).r;
  return textureLod(heightFar, farOff(p), 0.).r;
}`,
  );
  if (f.includes('uniform sampler2D colourT, tiltT;')) {
    // F
    f = swap(
      f,
      'uniform sampler2D colourT, tiltT;',
      'uniform sampler2D colourT, tiltT, bloomT, colourFar, sortT, sortFar;\nuniform float crisp, bloomNow;\nuniform vec4 winter;\nuniform float stir;\nuniform vec3 tint[112];\nint sortAt = 0;',
    );
    f = swap(
      f,
      'layout(location=3) out vec4 colour;',
      'layout(location=4) out float bloom;\nlayout(location=3) out vec4 colour;',
    );
    f = swap(
      f,
      '  tilt = vec4(m.xy / m.z, flowering, 0.);',
      '  tilt = vec4(m.xy / m.z, 0., 0.);\n  bloom = flowering;',
    );
    f = between(
      f,
      '  vec4 kept = textureLod(colourT,',
      '  vec3 c = kept.rgb',
      `  vec2 uv = (q.xy - mapAt.xy) * mapAt.z;
  vec4 kept, lie;
  if (held(uv)) {
    kept = textureLod(colourT, uv, 0.);
    // Undo some of the tent filter's softening of brick joints and crop rows
    // at the closest zoom. Leave water coverage and the grass tracer alone.
    vec2 d = 1. / vec2(textureSize(colourT, 0));
    float fine = crisp * smoothstep(.32, .72, org.z * d.x / mapAt.z);
    if (fine > 0.) {
      vec3 around = textureLod(colourT, uv + vec2(d.x, 0.), 0.).rgb + textureLod(colourT, uv - vec2(d.x, 0.), 0.).rgb
                  + textureLod(colourT, uv + vec2(0., d.y), 0.).rgb + textureLod(colourT, uv - vec2(0., d.y), 0.).rgb;
      kept.rgb = clamp(kept.rgb + (.33 * fine) * (kept.rgb - around * .25), 0., 1.);
    }
    lie = vec4(textureLod(tiltT, uv, 0.).xy, textureLod(bloomT, uv, 0.).r, 0.);
    // The sort of ground has cells, and where dark meets pale they'd show as teeth. Read a little to one side, another in every frame, they average to a soft edge.
    ivec2 whole = textureSize(sortT, 0);
    float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + stir * .618034), b = fract(a * 57.31 + stir * .7548777);
    sortAt = min(111, int(texelFetch(sortT, ivec2(mod(floor(uv * vec2(whole) + (vec2(a, b) - .5) * 1.3), vec2(whole))), 0).r * 255. + .5));
  } else {
    vec2 pos = farOff(q.xy), e = 8. * farAt.zw;
    kept = textureLod(colourFar, pos, 0.);
    ivec2 whole = textureSize(sortFar, 0);
    sortAt = min(111, int(texelFetch(sortFar, clamp(ivec2(pos * vec2(whole)), ivec2(0), whole - 1), 0).r * 255. + .5));
    float z = textureLod(heightFar, pos, 0.).r;
    lie = vec4((z - textureLod(heightFar, pos + vec2(e.x, 0.), 0.).r) / 8.,
               (z - textureLod(heightFar, pos + vec2(0., e.y), 0.).r) / 8., 0., 0.);
  }
`,
    );
  }
  return swap(
    f,
    'vec4 mapped(vec2 p) { return textureLod(coverT, (p - mapAt.xy) * mapAt.z, 0.) * vec4(2., 2., 1., 1.); }',
    `vec4 mapped(vec2 p) {
  vec2 q = (p - mapAt.xy) * mapAt.z;
  vec4 c;
  if (held(q)) c = textureLod(coverT, q, 0.); else c = textureLod(coverFar, farOff(p), 0.);
  return c * vec4(2., 2., 1., 1.);
}`,
  );
};
const lighting = f => {
  f = swap(
    f,
    'uniform sampler2DShadow sunT, sunT1, liveT;',
    'uniform sampler2DShadow sunT, sunT2;\n#if ONLY != 4\nuniform sampler2DShadow sunT3;\nuniform mat4 sunM3;\nuniform float sunBias3, back; // back: is there a third, coarse and wide, for what lies beyond both others? Not for water, which reads sixteen pictures already\n#endif\nuniform sampler3D sk2, ok2;',
  );
  f = swap(f, 'uniform mat4 sunM, sunM1, liveM;', 'uniform mat4 sunM, sunM2;');
  f = swap(
    f,
    'uniform float sunBias, liveBias, blend, cell, floorZ;',
    'uniform float sunBias, sunBias2, cell, cell2, floorZ, close, twin; // close: how much of the first light, 0 to 1. twin: both have the same light of the sky, and the second pair of pictures holds that of the whole place, for what lies beyond\nuniform vec2 lift, rims; // for each light: how far off the wall its shadows are looked up, and does it end within reach of the camera?',
  );
  f = swap(
    f,
    'uniform vec3 sun, sun1, eye, right, vup, fwd, org, lo, sz, Lsun, Lsky;',
    'uniform vec3 sun, eye, right, vup, fwd, org, lo, sz, lo2, sz2, Lsun, Lsky;',
  );
  f = between(
    f,
    'float sunlight(vec3 p, vec3 n, int type) {',
    '#ifndef QUIET\n// Keep windows',
    `// Under a low sun the eye opens to what is lit: level ground, which the light only grazes, looks as bright as at noon beside the long blue shade.
float bright(float nl) { return nl <= 0. ? 0. : pow(nl, mix(1., .46, smoothstep(.5, .16, sun.z))); }
// How much of the first light where the first reaches a and the second b, each 0 to 1. While one takes over, what only one of them reaches is lit by that one.
float share(float a, float b) { return close >= 1. ? a : a * close / max(a * close + b * (1. - close), 1e-4); }
float within(vec2 e, float from, float to) { return 1. - smoothstep(from, to, max(e.x, e.y)); }
// How far a shadow map reaches here. It ends in depth as well as sideways: under a low sun the land runs out of it along the light.
float inMap(mat4 m, vec3 p) { vec3 e = abs((m * vec4(p, 1.)).xyz); return 1. - smoothstep(.9, .97, max(max(e.x, e.y), e.z)); }
float sunlight(vec3 p, vec3 n, int type) { // D
  float nl = bright(sunN(type, dot(n, sun))), k = 0.;
  if (nl <= 0.) return 0.;
  float A = rims.x > 0. ? inMap(sunM, p) : 1., B = rims.y > 0. && close < 1. ? inMap(sunM2, p) : 1.;
  if (close > 0.) k = share(A, B);
  float a = k > 0. ? compareDepth(sunT, sunM, p + n * lift.x, sunBias) : 0.;
  float b = k < 1. ? compareDepth(sunT2, sunM2, p + n * lift.y, sunBias2) : 0.;
  a = mix(b, a, k);
#if ONLY != 4
  // Two lights round the camera, one going over into the other, and neither reaches here.
  k = max(A, B);
  if (back > 0. && k < 1.) a = mix(compareDepth(sunT3, sunM3, p + n * .3, sunBias3), a, k);
#endif
  return nl * a;
}
float beyond = 0.;
float skyAt(vec3 p, vec3 n) { // E
  float k = 0.;
  vec2 e = abs((p.xy - lo.xy) / sz.xy - .5), f = abs((p.xy - lo2.xy) / sz2.xy - .5);
  if (close > 0.) k = twin > 0. ? (rims.x > 0. ? within(e, .43, .48) : 1.) : share(rims.x > 0. ? within(e, .43, .48) : 1., rims.y > 0. && close < 1. ? within(f, .43, .48) : 1.);
  float o1 = rims.x > 0. ? 0. : 1. - within(e, .47, .5), o2 = 1. - within(f, .47, .5);
  float a = k > 0. ? mix(volSky(sk, ok, lo, sz, p + n * cell * .6, n), 1., o1) : 0.;
  float b = k < 1. ? mix(volSky(sk2, ok2, lo2, sz2, p + n * cell2 * .6, n), 1., o2) : 0.;
  beyond = mix(o2, o1, k);
  return mix(b, a, k);
}
`,
  );
  f = swap(
    f,
    '  a *= grime(type, type == 15',
    '  if (type == 12) a *= mix(vec3(1.), vec3(.8, .82, .86), beyond);\n  a *= grime(type, type == 15',
  );
  if (f.includes('uniform float hasPast;'))
    f = swap(
      swap(
        swap(
          f,
          'uniform float hasPast;',
          'uniform float hasPast;\nuniform vec4 pastIn;\nuniform float upTo; // the top of the window: what stands beyond it is not mirrored, whether it is still there or not',
        ),
        'if (q.y > float(last.y)) break;',
        'if (q.y > upTo) break;',
      ),
      'if (all(greaterThan(at, vec2(0.))) && all(lessThan(at, vec2(1.)))) seen',
      'if (all(greaterThan(at, pastIn.xy)) && all(lessThan(at, pastIn.zw))) seen',
    ); // J
  return swap(f, 'volSky(sk, ok, lo, sz, p + n * cell * .6, n));', 'skyAt(p, n));');
};

const easing = f => {
  // I
  f = swap(
    f,
    'if (all(greaterThan(at, vec2(0.))) && all(lessThan(at, size))) {',
    'if (all(greaterThan(at, held.xy)) && all(lessThan(at, held.zw))) {',
  ); // J
  f = swap(
    f,
    'uniform float weight;',
    'uniform float weight;\nuniform vec4 held;\nuniform vec2 soften; // how much to keep, and how far from what lies round about the average may be',
  );
  return swap(
    f,
    '      now = mix(now, clamp(past(at)',
    '      if (soften.x > 0. && travel < .02) { keep = max(weight, soften.x); limit = max(limit, soften.y); }\n      now = mix(now, clamp(past(at)',
  );
};

const SAMPLERS = 16;
export class LiveGpu extends Gpu {
  constructor(canvas) {
    super(canvas);
    this.gl.disable(this.gl.DITHER);
    // Asking whether a framebuffer is complete makes this thread wait for the card, 30 to 60 ms in the middle of a
    // change. These are always the same few kinds.
    const whole = this.gl.FRAMEBUFFER_COMPLETE;
    this.gl.checkFramebufferStatus = () => whole;
    const corner = this.gl.getExtension('WEBGL_provoking_vertex');
    if (corner) corner.provokingVertexWEBGL(corner.FIRST_VERTEX_CONVENTION_WEBGL);
  }
  // Account for live WebGL storage, including overlapping sets during
  // recentering and handoffs. This excludes driver padding and the canvas.
  get bytes() {
    return (this.textureBytes || 0) + (this.geometryBytes || 0);
  }
  get available() {
    return 1536 * 1024 * 1024 - this.bytes;
  }
  reserve(bytes) {
    if (bytes > this.available) throw Error('The live view would exceed its 1536 MiB graphics budget');
    this.peakBytes = Math.max(this.peakBytes || 0, this.bytes + bytes);
  }
  tex(w, h, fmt, d = 0, linear, levels = 1) {
    const gl = this.gl;
    const stride =
      fmt === gl.RGBA32F || fmt === gl.RGBA32UI
        ? 16
        : fmt === gl.RGBA16F
          ? 8
          : fmt === gl.R8 || fmt === gl.R8UI
            ? 1
            : fmt === gl.DEPTH_COMPONENT16
              ? 2
              : 4;
    const bytes = Math.round(w * h * (d || 1) * stride * (levels > 1 ? 4 / 3 : 1));
    this.reserve(bytes);
    const t = super.tex(w, h, fmt, d, linear, levels);
    this.textureBytes = (this.textureBytes || 0) + bytes;
    t.storage = bytes;
    return t;
  }
  free(...items) {
    for (const t of items.flat())
      if (t?.storage) {
        this.textureBytes -= t.storage;
        t.storage = 0;
      }
    super.free(...items);
  }
  // How many pictures the card still has in hand. Frames that each take a little too long pile up unseen, until the
  // browser stops for a tenth of a second to
  // let the card catch up; so extra work (new ground, new light) waits while more than two are outstanding.
  fences = [];
  mark() {
    const { gl } = this;
    this.fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
    gl.flush();
    if (this.fences.length > 12) gl.deleteSync(this.fences.shift());
  }
  get behind() {
    const { gl, fences } = this;
    while (fences.length && gl.getSyncParameter(fences[0], gl.SYNC_STATUS) === gl.SIGNALED)
      gl.deleteSync(fences.shift());
    return fences.length > 2;
  }
  show = new Float32Array(12).fill(1);
  leafy = 0;
  bare = false; // leafy: which leaves are out, in steps, so that shadows know when to change
  light(L) {
    return {
      Lsun: L.sun,
      Lsky: L.sky,
      Lx: [L.refl, L.lamp || 0, L.win || 0, L.occ || 0],
      rooms: L.rooms || [0, 0, 0, 0],
      lampHue: STREET.hue,
      hazy: L.low ?? 0,
    };
  }
  // Something the picture may still be using: index.mjs puts it by until it isn't.
  toss(...items) {
    this.free(...items);
  }
  geometry(bytes) {
    if (bytes > 0) this.reserve(bytes);
    this.geometryBytes = (this.geometryBytes || 0) + bytes;
  }
  use(p, U) {
    super.use(p, { grainT: this.grain, tuftT: this.tufts, ...U });
  } // H
  prog(v, f) {
    if (v === FALL_VERTEX || f.includes('edge, id.x == 0u ? 1. : 0., 1.)')) return null; // B
    if (f.endsWith('void main() {}')) {
      v = GROWN_DEPTH;
      f = CUT_DEPTH;
    } // G
    if (f.includes('float base(vec2 p)')) f = relief(f);
    if (f.includes('float sunlight(vec3 p, vec3 n, int type)')) f = lighting(f);
    if (f.includes('uniform sampler2D raw, history;')) f = easing(f);
    if (
      f.includes('uniform sampler2D noiseTex;') &&
      f.includes('return texture(noiseTex, (vec2(x, y) + vec2(17., 39.) * z) / 128.).g; }')
    )
      f = swap(
        swap(
          swap(
            f,
            'return texture(noiseTex, (vec2(x, y) + vec2(17., 39.) * z) / 128.).r; }',
            'return textureLod(noiseTex, (vec2(x, y) + vec2(17., 39.) * z) / 128., 0.).r; }',
          ),
          'return texture(noiseTex, (vec2(x, y) + vec2(17., 39.) * z) / 128.).g; }',
          'return textureLod(grainT, (vec2(x, y) + vec2(17., 39.) * z) / 128., 0.).r; }',
        ),
        'uniform sampler2D noiseTex;',
        'uniform sampler2D noiseTex, grainT;',
      ); // H
    return this.later(v, f);
  }
  get samplers() {
    const { gl } = this;
    return (this.kinds ||= new Set(
      ['', 'INT_', 'UNSIGNED_INT_']
        .flatMap(k => ['2D', '3D', 'CUBE', '2D_ARRAY'].map(d => gl[k + 'SAMPLER_' + d]))
        .concat(gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY_SHADOW, gl.SAMPLER_CUBE_SHADOW),
    ));
  }
  // Compile and link without waiting. Asking how it went is what holds up the page, so that is left until the program
  // is first used. pending(): how many of them, or of a list, the driver still has in hand.
  later(v, f) {
    const { gl } = this,
      p = gl.createProgram(),
      parts = [
        [gl.VERTEX_SHADER, v],
        [gl.FRAGMENT_SHADER, f],
      ].map(([t, s]) => {
        const h = gl.createShader(t);
        gl.shaderSource(h, s);
        gl.compileShader(h);
        gl.attachShader(p, h);
        return [h, s];
      });
    gl.linkProgram(p);
    this.making ||= new Set();
    this.making.add(p);
    const done = () => {
      this.making.delete(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        for (const [h, s] of parts)
          if (!gl.getShaderParameter(h, gl.COMPILE_STATUS))
            throw Error(
              gl.getShaderInfoLog(h) +
                '\n' +
                s
                  .split('\n')
                  .map((l, i) => i + 1 + ' ' + l.slice(0, 160))
                  .slice(0, 60)
                  .join('\n'),
            );
        throw Error(gl.getProgramInfoLog(p));
      }
      const u = {},
        n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const a = gl.getActiveUniform(p, i);
        u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type };
      }
      const uniforms = Object.entries(u);
      // Many Windows cards let a fragment shader read sixteen pictures and no more. The ground's and the water's are
      // full: whatever they need besides must go into a picture they have.
      const reads = [...parts[1][1].matchAll(/uniform\s+(?:\w+\s+)?[iu]?sampler\w+\s+([^;]+);/g)]
        .flatMap(m => m[1].split(',').map(k => k.trim().replace(/\[.*/, '')))
        .filter((k, i, L) => u[k] && L.indexOf(k) === i);
      p.reads = reads.length;
      if (reads.length > SAMPLERS)
        throw Error(
          `a shader reads ${reads.length} pictures, and many Windows cards allow only ${SAMPLERS}: ${reads.join(' ')}`,
        );
      for (const [h] of parts) gl.deleteShader(h);
      Object.defineProperties(p, { u: { value: u, writable: true }, uniforms: { value: uniforms, writable: true } });
    };
    Object.defineProperties(p, {
      u: { configurable: true, get: () => (done(), p.u) },
      uniforms: { configurable: true, get: () => (done(), p.uniforms) },
    });
    return p;
  }
  pending(list = [...(this.making || [])]) {
    this.making ||= new Set();
    const { gl } = this,
      ext = (this.side ??= gl.getExtension('KHR_parallel_shader_compile') || false);
    if (!ext) {
      const wait = list.filter(p => this.making.has(p));
      wait[0]?.u;
      return Math.max(0, wait.length - 1);
    }
    let n = 0;
    for (const p of list) if (this.making.has(p) && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) n++;
    return n;
  }
  // Everything sent so far has been worked through. sync() says so too, but holds up the page until then; this lets it
  // go on. Before asking the card anything (is a program compiled, was there an error), wait for this, or the question
  // waits in the page's stead: up to .7 s on Windows while a place is being set out.
  // Each time it asks, a new mark is sent after the first: Chrome on Windows looks for a passed one only when something
  // new comes, and else is 200 ms late.
  async passed() {
    const { gl } = this,
      mark = () => gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0),
      first = mark();
    for (let next = null; ;) {
      gl.flush();
      await new Promise(yes => setTimeout(yes, 4));
      gl.deleteSync(next);
      if (gl.getSyncParameter(first, gl.SYNC_STATUS) === gl.SIGNALED || gl.isContextLost()) break;
      next = mark();
    }
    gl.deleteSync(first);
  }
  sync() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target('sync', 1, 1).f);
    gl.clearBufferfv(gl.COLOR, 0, new Float32Array(4));
    super.sync();
  } // A
  // Copy a rectangle from one texture (or layer) to another of the same kind.
  blit(from, to, [x, y, w, h], [X, Y, W = w, H = h], z, Z, smooth) {
    const gl = this.gl,
      a = this.fbo([from], null, z),
      b = this.fbo([to], null, Z);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b);
    gl.blitFramebuffer(x, y, x + w, y + h, X, Y, X + W, Y + H, gl.COLOR_BUFFER_BIT, smooth ? gl.LINEAR : gl.NEAREST);
    gl.deleteFramebuffer(a);
    gl.deleteFramebuffer(b);
  }
  draw(m) {
    if (!m.first || !m.count) return super.draw(m);
    const { gl } = this;
    gl.bindVertexArray(m.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, m.first, m.n, m.count);
  }
  forget(...keys) {
    for (const k of keys) {
      const v = this.cache.get(k);
      if (!v) continue;
      this.free(v.f, v.t, v.z);
      this.cache.delete(k);
    }
  }
}
