// Outside the timed loop, verify the retirement predicate against all nine
// entries of the actual GPU transforms, including those we no longer draw.
// Compare final RGB within one frame so both versions see the same state.
export function verify(scene, tick, hz, seconds) {
  let data, poses = 0, checked = 0;
  function checkPoses(gl, falls, rows) {
    const size = 256 * rows * 4;
    if (!data || data.length !== size) data = new Float32Array(size);
    for (let axis = 0; axis < 3; axis++) {
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + axis);
      gl.readPixels(0, 0, 256, rows, gl.RGBA, gl.FLOAT, data);
      for (const f of falls) {
        if (!axis) poses += f.m.pieces;
        for (let j = 0; j < f.m.pieces; j++) {
          if (f.plan.until[j] > f.t) continue;
          const k = (j + f.U.start) * 4;
          if (data[k] !== 0 || data[k + 1] !== 0 || data[k + 2] !== 0)
            throw Error('Early retirement for piece ' + j + ' at ' + f.t);
          if (!axis) checked++;
        }
      }
    }
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
  }
  const frames = [];
  let sum = 0, max = 0, values = 0;
  function compare(t, a, b) {
    let total = 0, largest = 0, changed = 0;
    for (let j = 0; j < a.length; j += 4) {
      let d = 0;
      for (let k = j; k < j + 3; k++) {
        const delta = Math.abs(a[k] - b[k]);
        total += delta;
        d = Math.max(d, delta);
      }
      largest = Math.max(largest, d);
      if (d) changed++;
    }
    sum += total;
    max = Math.max(largest, max);
    values += a.length / 4 * 3;
    frames.push({ t, changed, largest, mean: total / (a.length / 4 * 3) });
  }
  scene.reset({ retire: true, checkPoses, compare });
  for (let i = 0; i < seconds * hz; i++) tick(i);
  if (!checked || !values) throw Error('No expired transforms or images checked');
  if (max !== 0) {
    const first = frames.find(f => f.changed);
    throw Error('RGB mismatch at ' + first.t + ' s, maximum channel difference ' + max);
  }
  return { poses, checked, max, mean: sum / values, frames };
}
