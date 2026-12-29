// Which triangles of a model can be seen at all. The camera always looks down at
// the same angle and only turns, so most of a building never shows from where it
// stands: far walls, undersides, rooms behind walls, leaves inside a crown.
// Draws the model alone from all around, with a number for each triangle, and
// notes which numbers show. What other buildings hide is not considered.
export const SIDES = 8;    // directions with a list of triangles each
const VIEWS = 4;           // looked at from each
const SIZE = 2048;

export function sideOf(fwd, turned = 0) {
  const t = (Math.atan2(-fwd[1], -fwd[0]) - turned) / (2 * Math.PI);
  return Math.min(SIDES - 1, Math.floor((t - Math.floor(t)) * SIDES));
}

// down: the camera's fwd[2].
export function watcher(g, down) {
  const gl = g.gl, id = g.tex(SIZE, SIZE, gl.R32UI), z = g.tex(SIZE, SIZE, gl.DEPTH_COMPONENT24), f = g.fbo([id], z);
  const P = g.prog(`#version 300 es
    precision highp float; precision highp int;
    layout(location=0) in vec3 pos;
    uniform vec4 right, vup, fwd, box;
    flat out uint t;
    void main() {
      t = uint(gl_VertexID / 3) + 1u;
      gl_Position = vec4(vec2(dot(pos, right.xyz) + right.w, dot(pos, vup.xyz) + vup.w) * box.zw + box.xy, dot(pos, fwd.xyz) + fwd.w, 1.);
    }`, `#version 300 es
    precision highp int;
    flat in uint t;
    layout(location=0) out uint o;
    void main() { o = t; }`);
  const pixels = new Uint32Array(SIZE * SIZE), views = SIDES * VIEWS, flat = Math.sqrt(1 - down * down);

  // m: an uploaded mesh of loose triangles. Returns their numbers, side after
  // side, and where each side's list starts. ppm: pixels a metre to look with, finer
  // than the screen's, so that a triangle showing in part of a pixel counts.
  function look(m, ppm) {
    const n = m.n / 3, mask = new Uint8Array(n), mid = m.lo.map((a, i) => (a + m.hi[i]) / 2);
    const R = Math.hypot(...m.lo.map((a, i) => m.hi[i] - a)) / 2 + .1, side = Math.min(SIZE, Math.ceil(2 * R * ppm) + 2), across = Math.floor(SIZE / side);
    const plane = (a, s = 1) => [...a.map(v => v * s), -s * a.reduce((t, v, i) => t + v * mid[i], 0)];
    for (let k = 0; k < views;) {
      const from = k, count = Math.min(views - k, across * across), rows = Math.ceil(count / across) * side;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.viewport(0, 0, SIZE, SIZE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clearBufferuiv(gl.COLOR, 0, new Uint32Array(4));
      gl.clearBufferfv(gl.DEPTH, 0, new Float32Array([1]));
      gl.useProgram(P);
      gl.bindVertexArray(m.vao);
      gl.enable(gl.SCISSOR_TEST);
      for (; k < from + count; k++) {
        const j = k - from, x = j % across, y = Math.floor(j / across), a = (k + .5) / views * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), one = Math.min(1 / R, 2 * ppm / side) * side / SIZE;
        gl.uniform4fv(P.u.right.l, plane([-s, c, 0]));
        gl.uniform4fv(P.u.vup.l, plane([down * c, down * s, flat]));
        gl.uniform4fv(P.u.fwd.l, plane([-flat * c, -flat * s, down], 1 / R));
        gl.uniform4f(P.u.box.l, (x + .5) * side / SIZE * 2 - 1, (y + .5) * side / SIZE * 2 - 1, one, one);
        gl.scissor(x * side, y * side, side, side);
        gl.drawArrays(gl.TRIANGLES, 0, m.n);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.readPixels(0, 0, SIZE, rows, gl.RED_INTEGER, gl.UNSIGNED_INT, pixels);
      for (let j = 0; j < count; j++) {
        // Views next to another side count for that side too.
        const v = from + j, at = Math.floor(v / VIEWS), r = v % VIEWS;
        const bits = 1 << at | (r === 0 ? 1 << (at + SIDES - 1) % SIDES : r === VIEWS - 1 ? 1 << (at + 1) % SIDES : 0);
        const x0 = j % across * side, y0 = Math.floor(j / across) * side;
        for (let y = y0; y < y0 + side; y++) for (let i = y * SIZE + x0, end = i + side; i < end; i++) if (pixels[i]) mask[pixels[i] - 1] |= bits;
      }
    }
    const starts = [0], list = [];
    for (let s = 0; s < SIDES; s++) {
      for (let t = 0; t < n; t++) if (mask[t] >> s & 1) list.push(t);
      starts.push(list.length);
    }
    return { list, starts };
  }
  // The same as numbers of corners, on the card. m.sides: [first byte, corners] for each side.
  function trim(m, ppm) {
    const { list, starts } = look(m, ppm), short = m.n < 65536, index = new (short ? Uint16Array : Uint32Array)(list.length * 3);
    list.forEach((t, i) => { index[i * 3] = t * 3; index[i * 3 + 1] = t * 3 + 1; index[i * 3 + 2] = t * 3 + 2; });
    const elements = gl.createBuffer();
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    return { elements, bytes: index.byteLength, type: short ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,
      sides: Array.from({ length: SIDES }, (_, s) => [starts[s] * index.BYTES_PER_ELEMENT * 3, (starts[s + 1] - starts[s]) * 3]) };
  }
  function done() { gl.deleteFramebuffer(f); g.free(id, z); gl.deleteProgram(P); }
  return { look, trim, done };
}
