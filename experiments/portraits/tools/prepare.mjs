// Cuts head and shoulders out of a photograph, all to one measure: 960 x 1200, the eyes at 470 from the top, 270 from
// eyes to chin.   node prepare.mjs <source dir> <work dir> <out dir> key=id[:dx,dy,scale,turn] ...
// Writes <out>/<key>/photo.png, matte.png, marks.json, and grid.png to draw the areas by.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { open, OUT } from './page.mjs';
const [src, work, out, ...who] = process.argv.slice(2);
const p = await open();
for (const w of who) {
  const [key, id, tune = ''] = w.split(/[=:]/),
    [dx = 0, dy = 0, k = 1, turn = 0] = tune.split(',').filter(Boolean).map(Number),
    face = JSON.parse(await readFile(path.join(OUT, work, `${id}.json`), 'utf8')).faces[0];
  await p.run(
    async (key, id, face, src, work, out, dx, dy, k, turn) => {
      const W = 960,
        H = 1200,
        mid = (a) => a.reduce((s, q) => [s[0] + q[0] / a.length, s[1] + q[1] / a.length], [0, 0]),
        l = mid(face.leftEye),
        r = mid(face.rightEye),
        e = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2],
        chin = Math.max(...face.contour.map((q) => q[1])),
        s = (270 / (chin - e[1])) * k,
        C = Math.cos(turn),
        S = Math.sin(turn),
        to = ([x, y]) => {
          const a = (x - e[0]) * s,
            b = (y - e[1]) * s;
          return [480 + dx + a * C - b * S, 470 + dy + a * S + b * C];
        },
        put = (i) => {
          const c = document.createElement('canvas');
          c.width = W;
          c.height = H;
          const x = c.getContext('2d');
          x.imageSmoothingQuality = 'high';
          x.setTransform(C * s, S * s, -S * s, C * s, ...to([0, 0]));
          x.drawImage(i, 0, 0);
          return c;
        },
        photo = put(await load(`${src}/full/${id}.jpg`)),
        matte = put(await load(`${work}/${id}-matte.png`));
      await save(`${out}/${key}/photo.png`, photo);
      await save(`${out}/${key}/matte.png`, matte);
      const marks = { source: id, scale: s };
      for (const [n, v] of Object.entries(face))
        if (Array.isArray(v) && Array.isArray(v[0])) marks[n] = v.map((q) => to(q).map((z) => Math.round(z * 10) / 10));
      await save(`${out}/${key}/marks.json`, JSON.stringify(marks));
      const g = document.createElement('canvas');
      g.width = W;
      g.height = H;
      const x = g.getContext('2d');
      x.drawImage(photo, 0, 0);
      x.font = '15px sans-serif';
      for (let i = 0; i <= H; i += 50) {
        x.strokeStyle = i % 100 ? '#0af5' : '#f00a';
        x.beginPath();
        if (i <= W) (x.moveTo(i, 0), x.lineTo(i, H));
        x.moveTo(0, i);
        x.lineTo(W, i);
        x.stroke();
        if (i % 100 === 0) ((x.fillStyle = '#f00'), x.fillText(i, i + 2, 14), x.fillText(i, 2, i - 2));
      }
      x.fillStyle = '#0f0';
      for (const v of Object.values(marks)) if (Array.isArray(v)) for (const q of v) x.fillRect(q[0] - 2, q[1] - 2, 4, 4);
      await save(`${out}/${key}/grid.png`, g);
    },
    key,
    id,
    face,
    src,
    work,
    out,
    dx,
    dy,
    k,
    turn,
  );
  console.log(key, id);
}
await p.close();
