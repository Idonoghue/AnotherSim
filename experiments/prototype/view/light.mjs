// Stored light for a square of a place: a sun shadow map and sky light in a coarse 3D grid. Further down, Land: the
// stored ground, which follows the camera on its own.
// The camera slides about freely, so two of these are kept: one of the whole place, rough, that never moves, and a fine
// one round the camera. When the camera nears the edge of the fine one, the next is
// built in slices and swapped in. Nothing may change on screen when that happens, so every map sits on a grid fixed to
// the land: shadow and sky texels are snapped along each light direction,
// sky cells to whole multiples. Where two sets overlap they hold the same numbers. A change to one building redoes only
// its box, by the same code and on the same grid, and so changes nothing else.
//
// CHANGES TO MERGE (from sunlight(), reliefMap() and bakeVolume() in buildings/orbit-gl.mjs and gpu.mjs)
//  1  All three are generators that yield the triangles or texels they are about to spend, so the caller can spread
//  them over frames.
//  2  Light matrices are snapped as above. Sky directions are drawn four at a time, not sixteen, with a 16-bit depth
//  map: 8 MB of working space in place of 64.
//  3  Each can redo part of itself. Sky patches are made to one side and copied in together with the change that caused
//  them.
//  4  One still sun. The moving pair and the burning buildings' own map are gone.
import { ALL, meets, spanOf } from './town.mjs';
import { sowRows, changed, reaches } from './fields.mjs';
import { dot } from '../../buildings/camera.mjs';
const V = '#version 300 es\nprecision highp float; precision highp int;\n',
  FS = V + 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }',
  F = V + 'precision highp sampler2DArrayShadow; precision highp sampler3D;\n';
const DIRS = 64,
  BATCH = 4,
  DIR = Array.from({ length: DIRS }, (_, i) => {
    const z = (i + 0.5) / DIRS,
      q = Math.sqrt(1 - z * z),
      a = i * 2.399963;
    return [Math.cos(a) * q, Math.sin(a) * q, z];
  }); // as HEMI in gpu.mjs
const unit = a => {
    const l = Math.hypot(...a);
    return a.map(v => v / l);
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Looking from direction d over a square of half width R, moved so that its texels fall on the same spots of the land
// wherever the square is.
function lightMat(d, c, R, Z, size) {
  const r = unit(Math.abs(d[2]) < 0.95 ? cross([0, 0, 1], d) : cross([0, 1, 0], d)),
    u = cross(d, r),
    t = (2 * R) / size,
    a = Math.round(dot(r, c) / t) * t,
    b = Math.round(dot(u, c) / t) * t,
    q = (2 * Z) / 65535,
    e = Math.round(dot(d, c) / q) * q;
  /* and its depths, which have 16 bits, or the stripes of a low sun would lie elsewhere in the next map */ const M = [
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
    -a / R,
    -b / R,
    e / Z,
    1,
  ];
  M.grain = [a, b].map(v => Math.round(v / t) - size / 2);
  return M;
}

export const programs = g =>
  g.scratch('light programs', () => ({
    add: g.prog(
      FS,
      F +
        `uniform sampler2DArrayShadow sky; uniform mat4 LM[${BATCH}]; uniform vec3 LD[${BATCH}], lo; uniform float cell, slice; out vec4 o;
    void main() { vec3 p = lo + (vec3(gl_FragCoord.xy - .5, slice) + .5) * cell; o = vec4(0.); for (int i = 0; i < ${BATCH}; i++) { vec3 q = (LM[i] * vec4(p, 1.)).xyz * .5 + .5; float v = texture(sky, vec4(q.xy, float(i), q.z)); o += vec4(LD[i] * 2., 1.) * v * .5 / ${DIRS}.; } }`,
    ),
    // Near the rim of a patch, ease from what was there before to what has been worked out.
    ease: g.prog(
      FS,
      F +
        `uniform sampler3D now, was; uniform vec3 at, n; uniform int z; uniform vec4 keep; layout(location=0) out vec4 o; layout(location=1) out vec4 k;
    void main() { ivec3 c = ivec3(gl_FragCoord.xy, z); vec4 a = texelFetch(now, c, 0), b = texelFetch(was, c + ivec3(at), 0); vec4 e = vec4(gl_FragCoord.xy, n.xy - gl_FragCoord.xy) / 3.; e = mix(e, vec4(1.), keep); float t = clamp(min(min(e.x, e.y), min(e.z, e.w)), 0., 1.); bool A = a.w > .004, B = b.w > .004; o = A && B ? mix(b, a, t) : a; k = vec4(o.w > .004 ? 1. : 0.); }`,
    ),
    open: g.prog(
      FS,
      F +
        'uniform sampler3D t; uniform int z; out vec4 o; void main() { o = vec4(texelFetch(t, ivec3(gl_FragCoord.xy, z), 0).w > .004 ? 1. : 0.); }',
    ),
  }));

// The first drawing with a program costs up to 70 ms by itself. Do it before anybody is watching, not at the first
// building change.
export function warmLight(g) {
  const gl = g.gl,
    P = programs(g),
    t = g.tex(4, 4, gl.RGBA16F, 2, true),
    a = g.tex(4, 4, gl.RGBA16F),
    b = g.tex(4, 4, gl.R8),
    f = g.fbo([a, b]);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.viewport(0, 0, 4, 4);
  g.quad(P.ease, { now: t, was: t, at: [0, 0, 0], n: [4, 4, 2], z: 0, keep: [1, 1, 1, 1] });
  for (const [q, d] of [
    [0, gl.RGBA16F],
    [1, gl.R8],
  ]) {
    const to = g.tex(4, 4, d, 2, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.readBuffer(gl.COLOR_ATTACHMENT0 + q);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, to.tex);
    gl.copyTexSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 0, 0, 4, 4);
    g.free(to);
  }
  g.free(f, a, b, t);
}

// Under a low sun level ground lies nearly along the light, and a shadow map would stripe it. Push it back by its own
// slope.
const lean = (gl, sun) => {
  if (sun[2] > 0.62) return;
  gl.enable(gl.POLYGON_OFFSET_FILL);
  gl.polygonOffset(0.8 + 2.2 * (0.62 - sun[2]), 2);
};
// One rough shadow map of what the camera sees, drawn in a single go, for while the hour is being moved by hand.
export class Quick {
  constructor(g, size = 2048) {
    this.g = g;
    this.size = size;
    this.sunT = g.tex(size, size, g.gl.DEPTH_COMPONENT16, 0, true);
    this.sunF = g.fbo([], this.sunT);
  }
  draw(town, sun, at, R) {
    const gl = this.g.gl,
      S = this.size,
      Z = R * 1.3 + 200;
    this.sunM = lightMat(sun, at, R, Z, S);
    this.sunBias = Math.max(0.15, (2.4 * R) / S) / (2 * Z);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sunF);
    gl.viewport(0, 0, S, S);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    lean(gl, sun);
    town.draw(this.sunM, ALL, 'block', { around: [at[0], at[1], R + 60] });
    gl.disable(gl.POLYGON_OFFSET_FILL);
    return this;
  }
  // The same in strips, for a map that is meant to stay: shadows for the widest views, which run far past any place's
  // own light. kind: how much of a tree throws its shadow, see weigh() in town.mjs.
  *build(town, sun, at, R, rows = 8, name = 'broad', kind = 'far') {
    const gl = this.g.gl,
      S = this.size,
      Z = R * 1.25 + 200;
    Object.assign(this, {
      at: [...at],
      R,
      sun,
      leafy: this.g.leafy,
      sunM: lightMat(sun, at, R, Z, S),
      sunBias: (1.5 * R) / S / Z,
    });
    for (let q = 0; q < rows; q++) {
      yield name;
      const y0 = Math.floor((S * q) / rows),
        y1 = Math.floor((S * (q + 1)) / rows);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sunF);
      gl.viewport(0, 0, S, S);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, y0, S, y1 - y0);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      lean(gl, sun);
      town.draw(this.sunM, [-1, (y0 / S) * 2 - 1, 1, (y1 / S) * 2 - 1], kind, { around: [at[0], at[1], R + 60] });
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    return this;
  }
  // Its sunT, sunM and sunBias stand in for those of a light set: see lights() in index.mjs.
  get parts() {
    return [this.sunF, this.sunT];
  }
  dispose() {
    this.g.free(...this.parts);
  }
}

export class Light {
  // p: programs(), from orbit-shaders. at: the middle, in the place's frame. R: half the width that has to be right.
  // kind: which building meshes cast the sun's shadow.
  constructor(g, p, town, sun, at, { R, cell, step, sunSize, skySize = 1024, kind }) {
    Object.assign(this, { g, p, town, sun, R, cell, step, sunSize, skySize, kind, at: [...at] });
    const gl = g.gl;
    let low = town.low,
      top = town.top() + 4,
      z = town.mid[2];
    if (town.country && kind === 'near') {
      const [a, b, c, d] = town.countryBox;
      if (at[0] - R < a || at[1] - R < b || at[0] + R > c || at[1] + R > d) {
        z = town.height(...at);
        low = z;
        top = z;
        for (let x = -R; x <= R; x += 32)
          for (let y = -R; y <= R; y += 32) {
            const h = town.height(at[0] + x, at[1] + y);
            low = Math.min(low, h);
            top = Math.max(top, h);
          }
        low -= 5;
        top += 26;
        cell = this.cell = Math.max(cell, Math.ceil((top - low) / 48));
      }
    }
    this.leafy = g.leafy;
    this.bare = g.bare;
    const mid = (this.mid = [at[0], at[1], z]);
    this.around = [at[0], at[1], R + 100];
    this.sunR = R * 1.12;
    const Z = this.deep(sun);
    this.sunM = lightMat(sun, mid, this.sunR, Z, sunSize);
    this.sunT = g.tex(sunSize, sunSize, gl.DEPTH_COMPONENT16, 0, true);
    this.sunF = g.fbo([], this.sunT);
    this.sunBias = this.slack(Z);
    this.skyR = R * 1.45 + 12;
    this.LM = DIR.map(d => lightMat(d, mid, this.skyR, this.skyR + 160, skySize));
    const o = [0, 1].map(k => Math.floor((at[k] - R) / cell) - 1),
      n = [0, 1].map(k => Math.ceil((at[k] + R) / cell) + 1 - o[k]);
    o.push(Math.floor((low - 2) / cell) - 1);
    n.push(Math.ceil(top / cell) + 1 - o[2]);
    this.n = n;
    this.lo = o.map(v => v * cell);
    this.sz = n.map(v => v * cell);
    this.t = g.tex(n[0], n[1], gl.RGBA16F, n[2], true);
    this.k = g.tex(n[0], n[1], gl.R8, n[2], true);
    this.bytes = sunSize ** 2 * 2 + n[0] * n[1] * n[2] * 9;
  }
  // How far the sun's map reaches towards the sun and away from it. Under a low sun shadows are long, and whatever
  // throws one into this light has to be in the map: or each new light round the camera would bring some shadows and
  // drop others. Above 8 degrees it is what it always was.
  deep(sun) {
    return this.sunR * 1.15 + Math.max(160, Math.min(420, (22 * Math.hypot(sun[0], sun[1])) / Math.max(0.02, sun[2])));
  }
  slack(Z) {
    return Math.max(0.08, (2.4 * this.sunR) / this.sunSize) / (2 * Z);
  }
  *build() {
    yield* this.sunlight(ALL);
    this.whole = yield* this.sky([0, 0, 0], this.n, null, this);
    return this;
  }

  // Which boxes of a change matter here at all?
  covers(box) {
    return (
      box[0] < this.at[0] + this.R &&
      box[2] > this.at[0] - this.R &&
      box[1] < this.at[1] + this.R &&
      box[3] > this.at[1] - this.R
    );
  }

  // The sun: only the part of the map a change can touch is cleared and drawn again.
  *sunlight(rect, swap, to = this) {
    const g = this.g,
      gl = g.gl,
      S = this.sunSize,
      r = rect.map((v, i) => (i < 2 ? Math.max(-1, v) : Math.min(1, v)));
    if (r[0] >= r[2] || r[1] >= r[3]) return;
    const px = [
      Math.max(0, Math.floor((r[0] * 0.5 + 0.5) * S) - 1),
      Math.max(0, Math.floor((r[1] * 0.5 + 0.5) * S) - 1),
      Math.min(S, Math.ceil((r[2] * 0.5 + 0.5) * S) + 1),
      Math.min(S, Math.ceil((r[3] * 0.5 + 0.5) * S) + 1),
    ];
    // In strips, so that a whole map can be spread over frames.
    const rows = rect === ALL ? 6 : 1;
    for (let q = 0; q < rows; q++) {
      const y0 = px[1] + Math.floor(((px[3] - px[1]) * q) / rows),
        y1 = px[1] + Math.floor(((px[3] - px[1]) * (q + 1)) / rows);
      if (rect === ALL) yield 'sun';
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.sunF);
      gl.viewport(0, 0, S, S);
      gl.enable(gl.SCISSOR_TEST);
      lean(gl, to.sun);
      gl.scissor(px[0], y0, px[2] - px[0], y1 - y0);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.town.draw(
        to.sunM,
        [(px[0] / S) * 2 - 1, (y0 / S) * 2 - 1, (px[2] / S) * 2 - 1, (y1 / S) * 2 - 1],
        this.kind,
        { swap, around: [this.around[0], this.around[1], this.around[2] + this.deep(to.sun) - this.sunR * 1.15 - 160] },
      );
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
  }
  // Turn the whole set to another sun. Beside the old map if that is on show, so nothing changes until the new one is
  // whole; over it if something else is standing in.
  *turn(sun, over) {
    const { g } = this,
      was = { sunT: this.sunT, sunF: this.sunF },
      Z = this.deep(sun),
      M = lightMat(sun, this.mid, this.sunR, Z, this.sunSize),
      t = over ? this : { sunT: null };
    let done = false;
    if (over) {
      this.sun = null;
      this.sunM = M;
      this.sunBias = this.slack(Z);
    } else {
      t.sunM = M;
      t.sunBias = this.slack(Z);
      t.sunT = g.tex(this.sunSize, this.sunSize, g.gl.DEPTH_COMPONENT16, 0, true);
      t.sunF = g.fbo([], t.sunT);
    }
    try {
      yield* this.sunlight(ALL, null, { sun, ...(over ? { sunM: M, sunF: this.sunF } : t) });
      done = true;
    } finally {
      if (!done && !over) g.free(t.sunF, t.sunT);
    }
    this.sun = sun;
    this.leafy = g.leafy;
    if (!over) {
      Object.assign(this, t);
      g.toss(was.sunF, was.sunT);
    }
  }
  // All the sky light again, beside the old: when the woods have come into leaf, or lost it.
  *resky() {
    const g = this.g,
      bare = g.bare,
      r = yield* this.sky([0, 0, 0], this.n, null);
    g.toss(this.t, this.k);
    this.t = r.t;
    this.k = r.k;
    this.bare = bare;
  }
  resun(boxes) {
    if (!this.sun) return;
    /* being turned under the hand: the map is drawn again anyway, and index.mjs asks once more when it is done */
    const r = spanOf(boxes, this.sunM);
    for (const x of this.sunlight(r));
  }

  // Sky light for a box of cells: from `at`, `n` of them. into: { t, k } to fill, or none to make new ones.
  *sky(at, n, swap, into) {
    const g = this.g,
      gl = g.gl,
      P = programs(g),
      S = this.skySize,
      c = this.cell,
      depth = g.scratch('sky depth' + S, () => {
        const t = g.tex(S, S, gl.DEPTH_COMPONENT16, BATCH, true);
        return { t, f: Array.from({ length: BATCH }, (_, i) => g.fbo([], t, i)) };
      }),
      t = into?.t || g.tex(n[0], n[1], gl.RGBA16F, n[2], true),
      k = into?.k || g.tex(n[0], n[1], gl.R8, n[2], true),
      layers = Array.from({ length: n[2] }, (_, z) => g.fbo([t], null, z)),
      lo = this.lo.map((v, i) => v + at[i] * c),
      box = [{ lo, hi: lo.map((v, i) => v + n[i] * c) }],
      whole = n === this.n,
      none = new Float32Array(4);
    let done = false;
    try {
      for (const f of layers) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.clearBufferfv(gl.COLOR, 0, none);
      }
      for (let b = 0; b < DIRS; b += BATCH) {
        for (let i = 0; i < BATCH; i++) {
          yield whole ? 'sky' : 'skypatch';
          const M = this.LM[b + i],
            r = whole ? ALL : spanOf(box, M).map((v, q) => (q < 2 ? Math.max(-1, v - 6 / S) : Math.min(1, v + 6 / S))),
            px = [0, 1].map(q => Math.floor((r[q] * 0.5 + 0.5) * S)),
            to = [2, 3].map(q => Math.ceil((r[q] * 0.5 + 0.5) * S));
          gl.bindFramebuffer(gl.FRAMEBUFFER, depth.f[i]);
          gl.viewport(0, 0, S, S);
          gl.disable(gl.BLEND);
          gl.enable(gl.DEPTH_TEST);
          gl.depthMask(true);
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(px[0], px[1], Math.max(0, to[0] - px[0]), Math.max(0, to[1] - px[1]));
          gl.clear(gl.DEPTH_BUFFER_BIT);
          this.town.draw(M, r, 'block', { swap, around: this.around });
          gl.disable(gl.SCISSOR_TEST);
        }
        if (whole) yield 'add';
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.viewport(0, 0, n[0], n[1]);
        gl.bindVertexArray(g.empty);
        g.use(P.add, {
          sky: depth.t,
          LM: this.LM.slice(b, b + BATCH).flat(),
          LD: DIR.slice(b, b + BATCH).flat(),
          lo,
          cell: c,
          slice: 0,
        });
        for (let z = 0; z < n[2]; z++) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, layers[z]);
          gl.uniform1f(P.add.u.slice.l, z);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.disable(gl.BLEND);
        gl.flush(); // without a flush here Adreno's driver draws the next frame with a stale map, as in gpu.mjs
      }
      if (whole) {
        yield 'add';
        gl.disable(gl.DEPTH_TEST);
        for (let z = 0; z < n[2]; z++) {
          const f = g.fbo([k], null, z);
          gl.viewport(0, 0, n[0], n[1]);
          g.quad(P.open, { t, z });
          gl.deleteFramebuffer(f);
        }
      }
      done = true;
    } finally {
      g.free(layers);
      if (!done && !into) g.free(t, k); /* called off half way */
    }
    return { t, k, at, n };
  }
  // The cells a change can be seen in: its own box and a skirt that grows with its height.
  cells(boxes) {
    const c = this.cell,
      h = Math.max(...boxes.map(b => b.hi[2] - b.lo[2])),
      pad = Math.max(3 * c, Math.min(46, h * 2.2)),
      at = [],
      n = [];
    for (const k of [0, 1]) {
      const a = Math.max(0, Math.floor((Math.min(...boxes.map(b => b.lo[k])) - pad - this.lo[k]) / c)),
        z = Math.min(this.n[k], Math.ceil((Math.max(...boxes.map(b => b.hi[k])) + pad - this.lo[k]) / c));
      if (z - a < 1) return null;
      at[k] = a;
      n[k] = z - a;
    }
    at[2] = 0;
    n[2] = this.n[2];
    return [at, n];
  }
  setSky({ t, k, at, n }) {
    // ease a finished patch into the volume
    const g = this.g,
      gl = g.gl,
      P = programs(g),
      a = g.tex(n[0], n[1], gl.RGBA16F),
      b = g.tex(n[0], n[1], gl.R8),
      f = g.fbo([a, b]),
      edge = [at[0] <= 0, at[1] <= 0, at[0] + n[0] >= this.n[0], at[1] + n[1] >= this.n[1]].map(Number);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    for (let z = 0; z < n[2]; z++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.viewport(0, 0, n[0], n[1]);
      g.quad(P.ease, { now: t, was: this.t, at, n, z, keep: edge });
      gl.activeTexture(gl.TEXTURE0);
      for (const [q, into] of [
        [0, this.t],
        [1, this.k],
      ]) {
        gl.readBuffer(gl.COLOR_ATTACHMENT0 + q);
        gl.bindTexture(gl.TEXTURE_3D, into.tex);
        gl.copyTexSubImage3D(gl.TEXTURE_3D, 0, at[0], at[1], z + at[2], 0, 0, n[0], n[1]);
      }
    }
    g.free(f, a, b, t, k);
  }

  // The ground changed inside a box. Both light sets are told; one is enough.
  reground(box) {
    if (this.kind !== 'near') this.g.land?.touch(this.town, box);
  }

  uniforms() {
    return {
      sunT: this.sunT,
      sunM: this.sunM,
      sunBias: this.sunBias,
      sk: this.t,
      ok: this.k,
      lo: this.lo,
      sz: this.sz,
      cell: this.cell,
    };
  }
  get parts() {
    return [this.sunF, this.sunT, this.t, this.k];
  }
  dispose() {
    this.g.free(...this.parts);
  }
}

// The stored ground: how high grass, brush and rock stand, the height and slope of the land under them, and its colour.
// One ring of square tiles follows the camera over the whole region. A tile's place in the textures is its number
// modulo
// the size of the ring, so a pan paints only the tiles that come into view, over the ones left behind. It belongs to
// the
// graphics card, not to a place, so walking from one place to the next repaints only their own land. When the zoom asks
// for
// another grain, a second ring is filled beside the first and takes over once all of the view is in it. Until a tile is
// there, a rough map of the whole region (FAR metres a step) stands in.
const T = 128,
  RIM = 8,
  FAR = 8; // texels of relief across a tile, and the rim that TAPER needs
// Half width in metres, and metres in a step. A quarter of a metre wherever the close light sets had it. Colour is
// finer: see grain().
const RINGS = [
  [75, 0.25],
  [110, 0.25],
  [165, 0.25],
  [250, 0.25],
  [375, 0.5],
  [620, 0.5],
  [1050, 0.75],
  [1600, 1.25],
  [2600, 2],
];
const mod = (a, n) => ((a % n) + n) % n;

export class Land {
  constructor(g, p) {
    Object.assign(this, {
      g,
      p,
      town: null,
      country: null,
      ring: null,
      next: null,
      rested: 0,
      last: 0,
      slow: 16,
      news: [],
      other: false,
    });
    g.land = this;
  }

  make(k, across) {
    // across: pixels from the middle of the picture to its corner, so across / R is pixels a metre at the ring's widest
    // use
    const { g } = this,
      gl = g.gl,
      [R, step] = RINGS[k],
      N = Math.ceil((2 * R) / (T * step)) + 2,
      side = N * T,
      most = Math.min(5120, gl.getParameter(gl.MAX_TEXTURE_SIZE)); // 105 MB of colour at the very most
    let f = Math.max(1, Math.min(5, Math.round(((2.2 * across) / R) * step)));
    while (f > 1 && side * f > most) f--;
    const tex = (n, fmt) => {
      const t = g.tex(n, n, fmt, 0, true);
      for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.REPEAT);
      return t;
    };
    const r = {
      k,
      R,
      step,
      N,
      f,
      side,
      span: T * step,
      slots: Array(N * N).fill(null),
      old: new Set(),
      cover: tex(side, gl.RGBA8),
      height: tex(side, gl.R32F),
      tilt: tex(side, gl.RG16F),
      bloom: tex(side, gl.R8),
      sort: tex(side, gl.R8),
      colour: tex(side * f, gl.RGBA8),
      ready: tex(N, gl.R8),
    };
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    r.fine = f > 1 ? g.fbo([r.colour]) : null;
    return r;
  }
  drop(r) {
    if (r) this.g.free(r.cover, r.height, r.tilt, r.bloom, r.sort, r.colour, r.ready, r.fine);
  }
  dispose() {
    this.drop(this.ring);
    this.drop(this.next);
    this.drop(this.far);
    this.ring = this.next = this.far = this.town = null;
    if (this.g.land === this) this.g.land = null;
  }

  // Forget the tiles that touch a box (in the shared frame), or paint them again without taking them away first.
  forget(box, gently) {
    for (const r of [this.ring, this.next])
      if (r)
        r.slots.forEach((q, i) => {
          if (!q) return;
          const x = q[0] * r.span,
            y = q[1] * r.span,
            m = 9 * r.step;
          if (x - m > box[2] || y - m > box[3] || x + r.span + m < box[0] || y + r.span + m < box[1]) return;
          if (gently) r.old.add(i);
          else {
            r.slots[i] = null;
            r.old.delete(i);
          }
        });
  }
  // Another month's work in the fields: their rows and stubble are painted again, tile by tile, over the ones that are
  // there. Colours have already changed.
  sow(month) {
    let n = 0;
    for (const [maps, at] of [
      [this.town?.maps, this.at],
      [this.country?.maps, [0, 0]],
    ]) {
      const was = maps?.sown ?? 5;
      if (!maps?.fields || was === month) continue;
      maps.sown = month;
      sowRows(this.g, maps, month);
      n++;
      for (const f of changed(maps, was, month)) this.resow(maps, f, at);
    }
    if (n) this.rested = 0;
    return n > 0;
  }
  // Only the tiles a field lies on, with the rim a tile is painted with.
  resow(maps, f, at) {
    for (const r of [this.ring, this.next])
      if (r) {
        const m = 9 * r.step,
          [a, b, c, d] = f.box.map((v, i) => Math.floor((v + at[i % 2] + (i < 2 ? -m : m)) / r.span));
        if (c - a > 4 * r.N || d - b > 4 * r.N) continue;
        for (let j = b; j <= d; j++)
          for (let i = a; i <= c; i++) {
            const slot = mod(j, r.N) * r.N + mod(i, r.N),
              q = r.slots[slot];
            if (!q || q[0] !== i || q[1] !== j || r.old.has(slot)) continue;
            const x = i * r.span - at[0],
              y = j * r.span - at[1];
            if (reaches(maps, f, x - m, y - m, x + r.span + m, y + r.span + m)) r.old.add(slot);
          }
      }
  }
  touch(town, box) {
    if (town === this.town)
      this.forget(
        box.map((v, i) => v + this.at[i % 2]),
        true,
      );
  }
  // Another place, or the country has arrived: only land drawn from another source changes.
  enter(town) {
    for (const maps of [town.maps, town.country?.maps])
      if (maps?.fields && this.g.sowing != null && maps.sown === undefined) {
        maps.sown = this.g.sowing;
        if (maps.sown !== 5) sowRows(this.g, maps, maps.sown);
      } // new maps: this month's fields before a tile of them is painted

    const at = town.origin || [0, 0],
      shift = b => b.map((v, i) => v + at[i % 2]),
      was = this.box,
      box = shift(town.countryBox || town.outer);
    if (!this.town || !town.origin || !this.region) this.forget([-1e9, -1e9, 1e9, 1e9]);
    else if (this.town !== town) {
      this.forget(was, true);
      this.forget(box, true);
    } // what is there will do until it is painted again
    else if (this.country)
      this.forget([-1e9, -1e9, 1e9, 1e9], true); // drawn again, with a road or a field changed
    else {
      const [a, b, c, d] = box,
        e = [-1e9, -1e9, 1e9, 1e9];
      for (const q of [
        [e[0], e[1], a, e[3]],
        [c, e[1], e[2], e[3]],
        [e[0], e[1], e[2], b],
        [e[0], d, e[2], e[3]],
      ])
        this.forget(q, true);
    } // what is there will do for a moment
    this.other = true;
    Object.assign(this, { town, at, box, region: !!town.origin, country: town.country || null });
  }

  // Paint relief, slope and colour for a piece of land into whatever is bound. mapAt: the corner in the shared frame,
  // and metres a texel.
  paint(prog, x0, y0, pace, [x, y, w, h]) {
    const { g, p, town, at, country } = this,
      gl = g.gl,
      run = (maps, X, Y) =>
        g.quad(prog, { ...maps, sown: maps.sown ?? 5, noiseTex: p.noiseTex, mapAt: [X, Y, 1, pace] });
    if (!country) return run(town.maps, x0 - at[0], y0 - at[1]);
    // The part beyond the place's own drawing first, then the drawing over it. Both have the same texel centres.
    const [a, b, c, d] = this.box.map((v, i) => {
      const k = i % 2,
        q = Math.ceil((v - (k ? y0 : x0)) / pace - 0.5);
      return k ? Math.max(y, Math.min(y + h, q)) : Math.max(x, Math.min(x + w, q));
    });
    if (c <= a || d <= b || c - a < w || d - b < h) run(country.maps, x0, y0);
    if (c > a && d > b) {
      gl.scissor(a, b, c - a, d - b);
      run(town.maps, x0 - at[0], y0 - at[1]);
      // Streets laid out since, past the square the place was drawn for: strips along them come from the country's map,
      // which has them.
      for (const q of town.strips || []) {
        const [i, j, k, l] = q.map((v, n) => {
          const o = n % 2,
            t = Math.round((v + at[o] - (o ? y0 : x0)) / pace);
          return Math.max(o ? b : a, Math.min(o ? d : c, t));
        });
        if (k > i && l > j) {
          gl.scissor(i, j, k - i, l - j);
          run(country.maps, x0, y0);
        }
      }
      gl.scissor(x, y, w, h);
    }
  }
  // news: the boxes of the tiles painted, in the place's frame. other: the whole ring is another one, or drawn from
  // other maps. stage.mjs reads both and wipes them.
  told(r, i, j) {
    if (r !== this.ring || !this.town) return;
    const m = 2 * r.step,
      S = r.span,
      lo = [i * S - this.at[0] - m, j * S - this.at[1] - m],
      hi = [lo[0] + S + 2 * m, lo[1] + S + 2 * m];
    let a = 1e9,
      b = -1e9;
    for (let u = 0; u <= 4; u++)
      for (let v = 0; v <= 4; v++) {
        const z = this.town.height(lo[0] + ((hi[0] - lo[0]) * u) / 4, lo[1] + ((hi[1] - lo[1]) * v) / 4);
        a = Math.min(a, z);
        b = Math.max(b, z);
      }
    const e = 1 + (b - a) * 0.15;
    this.news.push([
      [...lo, a - e],
      [...hi, b + e + 1.5],
    ]);
  }
  tile(r, i, j) {
    const { g, p } = this,
      gl = g.gl,
      W = T + 2 * RIM,
      X = mod(i, r.N) * T,
      Y = mod(j, r.N) * T,
      slot = mod(j, r.N) * r.N + mod(i, r.N);
    const s = g.scratch('relief block', () => {
      const tex = f => g.tex(W, W, f, 0, true),
        c = tex(gl.RGBA8),
        h = tex(gl.R32F),
        tilt = tex(gl.RG16F),
        colour = tex(gl.RGBA8),
        bloom = tex(gl.R8),
        sort = tex(gl.R8),
        t = tex(gl.RGBA8);
      const whole = g.tex(W, W, gl.RGBA32UI);
      return {
        c,
        h,
        tilt,
        colour,
        bloom,
        sort,
        t,
        whole,
        f: g.fbo([c, h, tilt, colour, bloom, sort]),
        fw: g.fbo([whole]),
        fh: g.fbo([h]),
        fs: g.fbo([c, null, tilt, colour, bloom, sort]),
        fc: g.fbo([c]),
        ft: g.fbo([t]),
      };
    });
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, W, W);
    gl.scissor(0, 0, W, W);
    for (const [prog, f] of [
      [p.map, s.fw],
      [p.mapHeight, s.fh],
    ]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      this.paint(prog, i * r.span - RIM * r.step, j * r.span - RIM * r.step, r.step, [0, 0, W, W]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fs);
    g.quad(p.split, { whole: s.whole });
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.ft);
    g.quad(p.taper, { coverT: s.c, along: [1, 0], pace: r.step });
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fc);
    g.quad(p.taper, { coverT: s.t, along: [0, 1], pace: r.step });
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
    gl.activeTexture(gl.TEXTURE0);
    [r.cover, r.height, r.tilt, r.f === 1 && r.colour, r.bloom, r.sort].forEach((t, k) => {
      if (!t) return;
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + k);
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, X, Y, RIM, RIM, T, T);
    });
    if (r.fine) {
      const n = T * r.f,
        pace = r.step / r.f,
        x = X * r.f,
        y = Y * r.f;
      gl.bindFramebuffer(gl.FRAMEBUFFER, r.fine);
      gl.viewport(x, y, n, n);
      gl.scissor(x, y, n, n);
      this.paint(p.mapColour, i * r.span - x * pace, j * r.span - y * pace, pace, [x, y, n, n]);
    }
    gl.disable(gl.SCISSOR_TEST);
    r.slots[slot] = [i, j];
    r.old.delete(slot);
    this.rested = 0;
    this.did++;
    this.told(r, i, j);
  }
  // Paint the tiles missing from lo to hi, nearest first, until the allowance of texels is spent. Says how many are
  // still missing.
  fill(r, [x0, y0, x1, y1], [mx, my], most) {
    const want = [];
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const slot = mod(j, r.N) * r.N + mod(i, r.N),
          q = r.slots[slot],
          here = q && q[0] === i && q[1] === j;
        if (!here || r.old.has(slot))
          want.push([(here ? 1e6 : 0) + Math.hypot(i + 0.5 - mx, j + 0.5 - my), i, j, here]);
      } // what is missing first; what only wants painting again after it, and evenly
    want.sort((a, b) => a[0] - b[0]);
    const cost = (T + 2 * RIM) ** 2 + (r.f > 1 ? (T * r.f) ** 2 : 0);
    let n = 0;
    for (; n < want.length && this.left > 0 && most > 0 && (!want[n][3] || this.again-- > 0); n++) {
      this.tile(r, want[n][1], want[n][2]);
      this.left -= cost;
      most -= cost;
    }
    return want.slice(n).filter(q => !q[3]).length;
  }

  // The rough map of the region, once, in strips. A town by itself has none, and paints all its view at once instead.
  rough() {
    const { g, p, country } = this,
      gl = g.gl;
    if (!country) return false;
    if (country.rough === true) return true;
    if (!country.rough) {
      const [w, h] = [2, 3].map(i => Math.ceil(country.bounds[i] / FAR)),
        tex = f => g.tex(w, h, f, 0, true),
        t = { coverFar: tex(gl.RGBA8), heightFar: tex(gl.R32F), colourFar: tex(gl.RGBA8), sortFar: tex(gl.R8) };
      country.far = t;
      /* the same targets as a tile's, two of them thrown away: for any other set the card makes itself a new version
       * of the shader */
      const spare = [tex(gl.RG16F), tex(gl.R8), g.tex(w, h, gl.RGBA32UI)];
      country.rough = {
        y: 0,
        w,
        h,
        spare,
        fw: g.fbo([spare[2]]),
        fh: g.fbo([t.heightFar]),
        f: g.fbo([t.coverFar, null, spare[0], t.colourFar, spare[1], t.sortFar]),
      };
      country.bytes += w * h * 13;
    }
    const q = country.rough;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, q.w, q.h);
    gl.enable(gl.SCISSOR_TEST);
    const rows = this.ring ? 72 : q.h;
    gl.scissor(0, q.y, q.w, rows);
    for (const [prog, f] of [
      [p.map, q.fw],
      [p.mapHeight, q.fh],
    ]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      g.quad(prog, { ...country.maps, sown: country.maps.sown ?? 5, noiseTex: p.noiseTex, mapAt: [0, 0, 1, FAR] });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, q.f);
    g.quad(p.split, { whole: q.spare[2] });
    gl.disable(gl.SCISSOR_TEST);
    if ((q.y += rows) >= q.h) {
      g.free(q.f, q.fw, q.fh, q.spare);
      country.rough = true;
    }
    this.rested = 0;
    return country.rough === true;
  }

  // Once a frame, before anything is drawn: what the camera needs, and the uniforms that find it.
  // opening: nobody is watching yet, so more at a time; index.mjs asks again until nothing is missing.
  // beyond: how many pixels past the window will be drawn as well, left, below, right and above. It doesn't count for
  // the size of the ring, or the ground would look different while the camera pans.
  update(town, { right, up, fwd, ppm, mid }, w, h, opening, beyond = [0, 0, 0, 0]) {
    const { g } = this,
      gl = g.gl,
      now = performance.now();
    if (now - this.last < 300) this.slow += (now - this.last - this.slow) * 0.1;
    this.last = now;
    this.rested++;
    this.did = 0;
    if (town !== this.town || (town.country || null) !== this.country) this.enter(town);
    // The land in view: the picture's corners run down the line of sight to the ground, and a little more for hills.
    const lean = [0, 1].map(k => up[k] - (fwd[k] * up[2]) / fwd[2]),
      across = Math.hypot(w, h / fwd[2]) / 2,
      r = across / ppm,
      pad = 5 + r * 0.06,
      m = [mid[0] + this.at[0], mid[1] + this.at[1]],
      [l, b, r_, a] = beyond,
      half = [0, 1].map(k => (Math.abs(right[k]) * (w + l + r_) + Math.abs(lean[k]) * (h + a + b)) / 2 / ppm + pad),
      c = [0, 1].map(k => m[k] + (right[k] * (r_ - l) + lean[k] * (a - b)) / 2 / ppm);
    const seen = q => [c[0] - half[0], c[1] - half[1], c[0] + half[0], c[1] + half[1]].map(v => Math.floor(v / q.span)),
      need = r + pad,
      last = RINGS.length - 1;
    const pick = () => {
        const k = RINGS.findIndex(q => q[0] >= need * 1.02);
        return k < 0 ? last : k;
      },
      fits = q => q && (q.R >= need || q.k === last) && (q.k === 0 || need > RINGS[q.k - 1][0] * 0.8);
    // An allowance of texels: more when something shows without its tile, less when the card is falling behind.
    const had = this.country?.rough === true,
      rough = this.rough(),
      ease = Math.max(0.35, Math.min(1, 24 / this.slow)),
      alone = !town.origin;
    /* not: the country hasn't come yet. That painted a whole new ring in one frame. */ this.left = alone
      ? 1e9
      : (g.late ? 3e4 : 4.2e5) * ease;
    this.again = this.even
      ? this.hush
        ? 0
        : g.late
          ? 1
          : Math.max(1, Math.round(3 / (0.6 + 0.15 * (this.next || this.ring || { f: 1 }).f ** 2)))
      : 1e9;
    /* tiles to paint over in this frame: 3 ms of them */ let q = this.ring,
      gaps = 0;
    if (rough && !had) this.other = true;
    if (!q) {
      this.other = true;
      q = this.ring = this.make(pick(), across);
      this.left = opening ? 1.6e6 : 1e9;
    } else if (opening) this.left = 1.6e6;
    if (fits(q)) {
      if (this.next) {
        this.drop(this.next);
        this.next = null;
      }
    } else {
      if (!fits(this.next)) {
        this.drop(this.next);
        this.next = this.make(pick(), across);
      }
      const n = this.next,
        step = (n.begun = (n.begun || 0) + 1);
      /* the card wipes a new texture when it is first used: one or two of them a frame */ const wipe = L => {
        for (const t of L) {
          const f = g.fbo([t]);
          gl.bindFramebuffer(gl.FRAMEBUFFER, f);
          gl.disable(gl.SCISSOR_TEST);
          gl.clearBufferfv(gl.COLOR, 0, new Float32Array(4));
          gl.deleteFramebuffer(f);
        }
      };
      if (!opening && step < 4) {
        gaps = 1;
        if (step === 2) wipe([n.colour]);
        if (step === 3) wipe([n.cover, n.height, n.tilt, n.bloom, n.sort]);
      } else if (
        !this.fill(
          n,
          seen(n),
          m.map(v => v / n.span),
          1e9,
        )
      ) {
        this.drop(q);
        q = this.ring = n;
        this.next = null;
        this.other = true;
      }
    }
    let box = seen(q);
    gaps = 0;
    const whole = box[2] - box[0] < q.N && box[3] - box[1] < q.N,
      mids = m.map(v => v / q.span);
    if (!whole) {
      const o = mids.map(v => Math.floor(v - q.N / 2 + 0.5));
      box = [o[0], o[1], o[0] + q.N - 1, o[1] + q.N - 1];
    }
    if (!this.next) {
      gaps = this.fill(q, box, mids, 1e9); // then a row ahead on each side, a little at a time
      if (!gaps && whole) {
        const a = [...box];
        for (const k of [0, 1]) {
          const spare = q.N - 1 - (a[k + 2] - a[k]);
          if (spare > 1) {
            a[k]--;
            a[k + 2]++;
          } else if (spare === 1) mids[k] - Math.floor(mids[k]) > 0.5 ? a[k + 2]++ : a[k]--;
        }
        this.left = Math.min(this.left, (g.late ? 0 : 2.2e5) * ease);
        this.ahead = this.fill(q, a, mids, 2.2e5 * ease);
      }
    } else
      for (let j = box[1]; j <= box[3]; j++)
        for (let i = box[0]; i <= box[2]; i++) {
          const v = q.slots[mod(j, q.N) * q.N + mod(i, q.N)];
          if (!v || v[0] !== i || v[1] !== j) gaps++;
        }
    this.gaps = gaps;
    const all = whole && !gaps;
    if (!all) {
      const d = new Uint8Array(q.N * q.N);
      for (let j = box[1]; j <= box[3]; j++)
        for (let i = box[0]; i <= box[2]; i++) {
          const k = mod(j, q.N) * q.N + mod(i, q.N),
            v = q.slots[k];
          if (v && v[0] === i && v[1] === j) d[k] = 255;
        }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, q.ready.tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, q.N, q.N, gl.RED, gl.UNSIGNED_BYTE, d);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    }
    // Texture places count from the start of a turn of the ring, near the camera, to keep the numbers small.
    const S = q.N * q.span,
      o = m.map(v => Math.floor((v - S / 2) / S) * S),
      far = rough && this.country.far,
      inRing = [
        box[0] * q.span - o[0],
        box[1] * q.span - o[1],
        (box[2] + 1) * q.span - o[0],
        (box[3] + 1) * q.span - o[1],
      ].map(v => v / S);
    return {
      coverT: q.cover,
      heightT: q.height,
      tiltT: q.tilt,
      bloomT: q.bloom,
      sortT: q.sort,
      colourT: q.colour,
      readyT: q.ready,
      mapAt: [o[0] - this.at[0], o[1] - this.at[1], 1 / S, q.step],
      ringBox: inRing,
      ring: all ? 2 : 1,
      crisp: q.step / q.f <= 0.251 ? 1 : 0,
      ...(far || this.blank()),
      farAt: far ? [...this.at, 1 / (FAR * far.coverFar.w), 1 / (FAR * far.coverFar.h)] : [0, 0, 1, 1],
    };
  }
  blank() {
    const { g } = this,
      gl = g.gl;
    return g.scratch('no country', () => {
      const coverFar = g.tex(1, 1, gl.RGBA8),
        heightFar = g.tex(1, 1, gl.R32F),
        colourFar = g.tex(1, 1, gl.RGBA8),
        sortFar = g.tex(1, 1, gl.R8),
        f = g.fbo([colourFar]),
        f2 = g.fbo([sortFar]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f2);
      gl.clearBufferfv(gl.COLOR, 0, new Float32Array([1 / 255, 0, 0, 0]));
      g.free(f2);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.clearBufferfv(gl.COLOR, 0, new Float32Array([0.42, 0.45, 0.3, 0]));
      g.free(f);
      return { coverFar, heightFar, colourFar, sortFar };
    });
  }
  // Still painting, or only just done: the picture needs more frames to settle.
  get busy() {
    return !!this.next || this.gaps > 0 || this.rested < 14;
  }
}
export { meets };
