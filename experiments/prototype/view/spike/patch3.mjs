import fs from 'node:fs'; let t=fs.readFileSync('orbit-gl.mjs','utf8'); const r=(a,b)=>{if(t.split(a).length!==2)throw Error(a);t=t.replace(a,()=>b);};
r("    Object.assign(cam, orbit(turnAt(t)));\n    const { right","    Object.assign(cam, orbit(turnAt(t))); if (free.ppm) cam.ppm = free.ppm;\n    const { right");
r("const view = { u0: dot(right, mid) - w / 2 / ppm, v1: dot(vup, mid) + h / 2 / ppm, w, h };","const view = { u0: free.x + dot(right, mid) - w / 2 / ppm, v1: free.y + dot(vup, mid) + h / 2 / ppm, w, h };");
r("const org = [(jx - w / 2) / ppm, (jy - h / 2) / ppm, ppm];","const org = [free.x + (jx - w / 2) / ppm, free.y + (jy - h / 2) / ppm, ppm];");
r("  let step, frame, lastM, compare;","  let step, frame, lastM, compare; const free = { x: 0, y: 0 };"); r("sky: before, shadows,","sky: before, free, shadows,"); fs.writeFileSync('orbit-gl.mjs',t);
