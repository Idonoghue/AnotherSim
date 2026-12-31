// SimCity 4 camera and sun, shared by the CPU tracer and the browser.
const D = Math.PI / 180;
// BAT4Blender: yaw -67.5° + 90° per rotation; pitch from vertical 45° at zooms 4 to 6; 146 px across a 16 m cell at
// zoom 5.
export const ZOOM_PX = [8, 16, 32, 73, 146],
  ZOOM_PITCH = [60, 55, 50, 45, 45];
export function camera(rot = 0, zoom = 5) {
  const y = (-67.5 + 90 * rot) * D,
    p = ZOOM_PITCH[zoom - 1] * D,
    sy = Math.sin(y),
    cy = Math.cos(y),
    sp = Math.sin(p),
    cp = Math.cos(p);
  return {
    fwd: [-sp * cy, -sp * sy, -cp],
    right: [-sy, cy, 0],
    up: [-cp * cy, -cp * sy, sp],
    ppm: ZOOM_PX[zoom - 1] / (16 * (Math.cos(22.5 * D) + Math.sin(22.5 * D))),
    rot,
  };
}
export function sunDir(rot = 0) {
  let v = [-474, -352, 575];
  const l = Math.hypot(...v);
  v = v.map(x => x / l);
  for (let i = 0; i < rot; i++) v = [-v[1], v[0], v[2]];
  return v;
}
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function fit(points, cam, margin = 6) {
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9;
  for (const p of points) {
    const u = dot(p, cam.right),
      v = dot(p, cam.up);
    a = Math.min(a, u);
    b = Math.max(b, u);
    c = Math.min(c, v);
    d = Math.max(d, v);
  }
  const m = margin / cam.ppm;
  return { u0: a - m, v1: d + m, w: Math.ceil((b - a + 2 * m) * cam.ppm), h: Math.ceil((d - c + 2 * m) * cam.ppm) };
}
export function bounds(s) {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < s.n * 9; i++) {
    const a = i % 3,
      v = s.pos[i];
    if (v < lo[a]) lo[a] = v;
    if (v > hi[a]) hi[a] = v;
  }
  const out = [];
  for (let i = 0; i < 8; i++) out.push([i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]);
  return out;
}
