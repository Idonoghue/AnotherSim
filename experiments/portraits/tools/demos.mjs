// The pictures that compare: node demos.mjs <people|older|anybody|places|overview> ...   writes sheets/_<name>.png
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUT } from './page.mjs';
const what = process.argv.slice(2);
const p = await open({ gpu: what.some((w) => ['older', 'anybody'].includes(w)) });
await p.ask('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
for (const w of what.filter((v) => v !== 'places')) {
  await p.run(async (w) => {
    const F = '/experiments/prototype/page/fonts/';
    await Promise.all([['OS', 'OldStandard-Regular.ttf'], ['OSB', 'OldStandard-Bold.ttf'], ['OSI', 'OldStandard-Italic.ttf'], ['Petit', 'PetitFormalScript-Regular.ttf']].map(async ([n, f]) => document.fonts.add(await new FontFace(n, `url(${F}${f})`).load())));
    const { STYLES } = await import('/experiments/portraits/styles/index.mjs'),
      { sitter, rough, ORDER, PEOPLE } = await import('/experiments/portraits/sitter.mjs'),
      { donor, composed, older } = await import('/experiments/portraits/compose.mjs'),
      { paint, clouds, noise, hex } = await import('/experiments/portraits/image.mjs');
    const sheet = (W, H, title, note = '') => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const x = c.getContext('2d'),
        b = hex('#d8c9a5');
      x.drawImage(paint(W, H, (X, Y) => { const n = (clouds(X / 120, Y / 90, 3) - 0.5) * 0.14 + (noise(X / 1.3, Y / 1.3, 4) - 0.5) * 0.04; return b.map((v) => v + n); }), 0, 0);
      x.fillStyle = '#2b2318';
      x.font = '34px OSB';
      x.fillText(title, 40, 52);
      x.font = '18px OSI';
      x.textAlign = 'right';
      x.fillText(note, W - 40, 50);
      x.textAlign = 'left';
      const put = (g, X, Y, W1, H1) => { x.save(); x.shadowColor = 'rgba(20,10,0,.5)'; x.shadowBlur = 6; x.shadowOffsetY = 2.5; W1 ? x.drawImage(g, X, Y, W1, H1) : x.drawImage(g, X, Y); x.restore(); };
      const say = (t, X, Y, f = '19px OSI') => ((x.font = f), x.fillText(t, X, Y));
      return { c, x, put, say };
    };
    const A = [110, 140];
    if (w === 'people') {
      const real = ['d326618', 'd333886', 'd326532', 'd329777', 'd326793', 'd327001', 'd329778', 'd329874', 'd333889', 'd654631', 'd326667', 'd691457', 'd691460', 'd330019', 'd760848', 'd329893', 'd334574'];
      const mixes = [['works', 'd326618'], ['works', 'd691460'], ['works', 'd326793'], ['works', 'd329778'], ['planning', 'd326667'], ['planning', 'd691460'], ['finance', 'd691460', 1], ['finance', 'planning', 1], ['finance', 'd329778', 1], ['finance', 'd760848', 1], ['staff', 'd329893'], ['staff', 'd333886'], ['staff', 'd691457'], ['candidate', 'd333886'], ['candidate', 'd329893'], ['candidate', 'd326667']];
      const s = sheet(1420, 1090, 'How many people there can be', 'Photographs 1880 to 1908, nobody’s name known');
      s.say('Seventeen more from the same museum, prepared without a hand: cut, levelled and mounted by themselves', 40, 92);
      for (const [i, k] of real.entries()) s.put(await STYLES.cabinet.draw(await rough(k), ...A, 1), 40 + (i % 11) * 122, 106 + ((i / 11) | 0) * 156);
      s.say('The same treated as wood engravings, still without a hand', 40 + 6 * 122 + 6, 276 + 4);
      for (const [i, k] of ['d326618', 'd329777', 'd691460', 'd333889', 'd691457'].entries()) s.put(await STYLES.engraving.draw(await rough(k), ...A, 1), 40 + (i + 6) * 122, 294);
      s.say('People who never lived: the head, hair and dress of one, the eyes, nose and mouth of another', 40, 480);
      for (const [i, [b, d, up]] of mixes.entries()) s.put(await STYLES.cabinet.draw(composed(await sitter(b), await donor(d), { mouth: !up }), ...A, 1), 40 + (i % 11) * 122, 494 + ((i / 11) | 0) * 156);
      for (const [i, [b, d, up]] of [mixes[0], mixes[1], mixes[11], mixes[12], mixes[13], mixes[4]].entries()) s.put(await STYLES.woodcut.draw(composed(await sitter(b), await donor(d), { mouth: !up }), ...A, 1), 40 + (i + 5) * 122, 650);
      s.say('What fails: a donor lit from the other side or turned the other way', 40, 840);
      for (const [i, [b, d]] of [['planning', 'd326793'], ['planning', 'd330019'], ['staff', 'd329777'], ['candidate', 'd654631']].entries()) s.put(await STYLES.cabinet.draw(composed(await sitter(b), await donor(d)), ...A, 1), 40 + i * 122, 856);
      await save('sheets/_people.png', s.c);
    }
    if (w === 'older') {
      const { CUT } = await import('/experiments/portraits/styles/silhouette.mjs'),
        { MADE } = await import('/experiments/portraits/head.mjs'),
        om = await donor('d691460'),
        ow = await donor('d691457'),
        ow2 = await donor('d329874');
      const s = sheet(1420, 1190, 'The same person, twenty years on', 'Now, in ten years and in twenty');
      const row = ['cabinet', 'engraving', 'woodcut', 'cigarette'];
      for (const [j, [k, a]] of [['planning', om], ['staff', ow], ['candidate', ow2]].entries())
        for (const [n, y] of [0, 10, 20].entries()) {
          const b = await sitter(k),
            o = y ? older(b, a, y) : b,
            X = 40 + j * 452 + n * 142;
          if (!j || true) s.say(y ? `${PEOPLE[k].age + y}` : `${PEOPLE[k].name.split(' ')[0]}, ${PEOPLE[k].age}`, X, 92);
          for (const [r, st] of row.entries()) s.put(await STYLES[st].draw(o, 132, 168, 1), X, 104 + r * 182);
        }
      s.say('From numbers alone: silhouette, and the made-up head cut in wood', 40, 862);
      for (const [j, k] of ['planning', 'staff', 'candidate'].entries())
        for (const [n, y] of [0, 10, 20].entries()) {
          const X = 40 + j * 452 + n * 142,
            c = CUT[k],
            m = MADE[k],
            t = y / 20;
          s.put(STYLES.silhouette.draw({ key: k, cut: { ...c, age: c.age + y, nose: c.nose + 0.25 * t, fat: c.fat + 0.35 * t, stoop: (c.stoop ?? 0) + 0.6 * t, hair: k === 'planning' && y === 20 ? 'thin' : c.hair, moustache: k === 'planning' && y ? 1 : 0 } }, 132, 148, 1), X, 874);
          s.put(await STYLES.made.draw({ key: k, name: '', made: { ...m, age: m.age + y * 1.3, grey: Math.min(0.9, m.grey ?? 0 + 0.45 * t + (y ? 0.25 : 0)), recede: (m.recede ?? 0.2) + (m.woman ? 0 : 0.35 * t), fat: (m.fat ?? 0.3) + 0.3 * t, lid: (m.lid ?? 0.3) + 0.25 * t, nose: (m.nose ?? 1) + 0.06 * t } }, 132, 148, 1), X, 1030);
        }
      await save('sheets/_older.png', s.c);
    }
    if (w === 'anybody') {
      const { anybody } = await import('/experiments/portraits/styles/silhouette.mjs'),
        { PLAIN } = await import('/experiments/portraits/head.mjs'),
        { dice } = await import('/experiments/portraits/image.mjs');
      const s = sheet(1420, 850, 'Anybody, from a number', 'No picture files at all');
      for (let i = 0; i < 22; i++) s.put(STYLES.silhouette.draw({ key: 'n' + i, cut: anybody(i + 1) }, ...A, 1), 40 + (i % 11) * 122, 80 + ((i / 11) | 0) * 156);
      for (let i = 0; i < 22; i++) {
        const r = dice(i * 131 + 7), u = (a, b) => a + r() * (b - a), w1 = r() < 0.45 ? 1 : 0, age = u(23, 70), g = Math.max(0, (age - 38) / 30);
        const key = ORDER[i % 5];
        const m = { turn: u(-0.6, 0.6), nod: u(-0.08, 0.06), age, woman: w1, fat: u(0, 0.9), wide: u(0.93, 1.08), jaw: w1 ? u(0.78, 0.92) : u(0.9, 1.25), chin: u(0.7, 1.3), long: u(0.96, 1.07), cheek: u(0.85, 1.15), brow: w1 ? u(0.8, 1) : u(0.9, 1.4), nose: u(0.88, 1.22), noseWide: u(0.85, 1.3), hook: u(-0.3, 0.8), tip: u(-0.3, 0.6), eye: u(0.9, 1.2), lid: u(0.1, 0.5), mouth: u(0.85, 1.15), lips: w1 ? u(0.8, 1.3) : u(0.6, 1), smile: u(-0.3, 0.5), ear: u(0.9, 1.3), hair: w1 ? (r() < 0.25 ? 3 : 2) : 1, curl: 0, recede: w1 ? 0 : u(0, 0.3) + g * u(0, 0.7), high: u(0, 0.5), part: u(-0.45, 0.45), grey: Math.min(0.9, g * u(0.3, 1.1)), beard: !w1 && r() < 0.15 + g * 0.3 ? 1 : 0, moustache: !w1 && r() < 0.6 ? u(0.7, 1.4) : 0, droop: u(0, 1), length: u(0, 0.7), glasses: r() < 0.2 ? 1 : 0, collar: w1 ? (r() < 0.5 ? 3 : 4) : r() < 0.5 ? 1 : 2, tie: w1 ? 0 : r() < 0.5 ? 1 : 2, hairColour: [[0.14, 0.09, 0.06], [0.26, 0.17, 0.1], [0.42, 0.27, 0.13], [0.35, 0.16, 0.08]][(r() * 4) | 0], seed: i };
        if (m.hair === 3) m.curl = 1;
        s.put(await STYLES.made.draw({ key, name: '', made: m }, ...A, 1), 40 + (i % 11) * 122, 420 + ((i / 11) | 0) * 156);
      }
      await save('sheets/_anybody.png', s.c);
    }
    if (w === 'overview') {
      const L = ['cabinet', 'engraving', 'woodcut', 'cigarette', 'caricature', 'tinted', 'silhouette', 'halftone', 'charcoal', 'miniature', 'oil', 'made', 'wash', 'blueprint', 'medal', 'model'];
      const no = { medal: ', dropped', model: ', dropped' };
      const C = 3, cw = 620, rh = 196;
      const s = sheet(40 + C * cw + 10, 80 + Math.ceil(L.length / C) * rh + 20, 'Five people, sixteen ways', 'Best first, each at 110 × 140');
      for (const [i, id] of L.entries()) {
        const X = 40 + (i % C) * cw, Y = 84 + ((i / C) | 0) * rh;
        s.say(`${i + 1}. ${STYLES[id].title}${no[id] ?? ''}`, X, Y + 10, '20px OSB');
        for (const [k, key] of ORDER.entries()) {
          const g = await load(`pics/${id}/${key}-110x140.png`);
          s.put(g, X + k * 117, Y + 20);
        }
      }
      await save('sheets/_overview.png', s.c);
    }
  }, w);
  console.log(w);
}
if (what.includes('places')) {
  // One person by place: the photograph in the file and on the folder, its cut in the newspaper
  await p.run(async () => {
    const { STYLES } = await import('/experiments/portraits/styles/index.mjs'),
      { engrave } = await import('/experiments/portraits/styles/engraving.mjs'),
      { dots } = await import('/experiments/portraits/styles/photo.mjs'),
      { sitter } = await import('/experiments/portraits/sitter.mjs'),
      { paint } = await import('/experiments/portraits/image.mjs');
    const ink = (g) => paint(g.w, g.h, (x, y, i) => [0.11, 0.1, 0.09, g.d[i] * 0.93]);
    await save('pics/places/works-cut.png', ink(engrave(await sitter('works'), 150, 186, { px: 1, pitch: 2.5, over: 4 })));
    await save('pics/places/staff-dots.png', ink(dots(await sitter('staff'), 130, 160, 1, { pitch: 2.7 })));
    for (const [k, w, h] of [['planning', 62, 76], ['works', 62, 76], ['finance', 62, 76], ['finance', 82, 102], ['finance', 118, 148], ['planning', 138, 172]]) await save(`pics/places/${k}-${w}x${h}.png`, await STYLES.cabinet.draw(await sitter(k), w, h, 1));
  });
  const shot = async (b, name, change = '') => {
    await p.ask('Page.navigate', { url: `${p.url}/experiments/prototype/out/mock-portraits/mock.html?style=places#${b}` });
    await p.nap(500);
    if (change) await p.run(change);
    await p.run(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
    await p.nap(300);
    const { data } = await p.ask('Page.captureScreenshot', { format: 'png' });
    writeFileSync(path.join(OUT, 'sheets', name), Buffer.from(data, 'base64'));
    await p.ask('Page.navigate', { url: 'about:blank' });
  };
  await shot('b8', '_places.png', `(() => {
    const d = [...document.querySelectorAll('#b8 .deck')];
    const six = d.find((e) => e.textContent.includes('SIX NEW HOUSES'));
    const pic = (src, w, h, cap) => '<div style="text-align:center;margin:3px 0 6px"><img src="../portraits/pics/places/' + src + '" width="' + w + '" height="' + h + '" style="mix-blend-mode:multiply"><div style="font-size:15px;font-style:italic;line-height:1.15">' + cap + '</div></div>';
    const road = d.find((e) => e.textContent.includes('Carts over the bridge'));
    road.insertAdjacentHTML('afterend', pic('works-cut.png', 150, 186, 'Mr Attwater, who has the work in hand'));
    let n = six.nextElementSibling; n.remove(); six.nextElementSibling.remove(); six.remove();
    const ed = d.find((e) => e.textContent === 'TO THE EDITOR'); let q = ed.nextElementSibling; q.nextElementSibling.nextElementSibling.remove(); q.nextElementSibling.remove(); q.remove(); ed.remove();
    const brick = [...document.querySelectorAll('#b8 .cols > div:last-child > div')].pop(); brick.remove();
    const off = d.find((e) => e.textContent.includes('FROM THE OFFICES'));
    off.insertAdjacentHTML('afterend', pic('staff-dots.png', 130, 160, 'Miss Rowntree'));
  })()`);
  await shot('b3', '_places-file.png');
  console.log('places');
}
await p.close();
