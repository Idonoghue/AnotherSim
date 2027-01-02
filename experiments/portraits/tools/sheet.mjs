// For each style a sheet with all five at three sizes, and a picture of them on the folders and a proposal.
//   node sheet.mjs <style> ...           writes sheets/<style>.png, place/<style>.png and pics/<style>/*.png
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUT } from './page.mjs';
const styles = process.argv.slice(2);
const gpu = styles.some((s) => ['model', 'medal', 'made'].includes(s));
const p = await open({ gpu });
await p.ask('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
for (const id of styles) {
  const t = Date.now();
  await p.run(async (id) => {
    const F = '/experiments/prototype/page/fonts/';
    window.fonts ??= Promise.all(
      [['OS', 'OldStandard-Regular.ttf'], ['OSB', 'OldStandard-Bold.ttf'], ['OSI', 'OldStandard-Italic.ttf'], ['Petit', 'PetitFormalScript-Regular.ttf']].map(async ([n, f]) => document.fonts.add(await new FontFace(n, `url(${F}${f})`).load())),
    );
    await window.fonts;
    const { STYLES } = await import('/experiments/portraits/styles/index.mjs'),
      { sitter, ORDER, PEOPLE } = await import('/experiments/portraits/sitter.mjs'),
      { paint, clouds, noise, hex } = await import('/experiments/portraits/image.mjs');
    const st = STYLES[id],
      c = document.createElement('canvas'),
      W = 1400,
      H = 1010;
    c.width = W;
    c.height = H;
    const x = c.getContext('2d'),
      base = hex('#d8c9a5');
    x.drawImage(paint(W, H, (X, Y) => { const n = (clouds(X / 120, Y / 90, 3) - 0.5) * 0.14 + (noise(X / 1.3, Y / 1.3, 4) - 0.5) * 0.04; return base.map((v) => v + n); }), 0, 0);
    x.fillStyle = '#2b2318';
    x.font = '34px OSB';
    x.fillText(st.title, 40, 52);
    const shade = (f) => { x.save(); x.shadowColor = 'rgba(20,10,0,.5)'; x.shadowBlur = 6; x.shadowOffsetY = 2.5; f(); x.restore(); };
    const put = async (key, w, h, X, Y, save1) => {
      const s = st.own ? { key, ...PEOPLE[key] } : await sitter(key),
        g = await st.draw(s, w, h, 1);
      shade(() => x.drawImage(g, X, Y, w, h));
      if (save1) await save(`pics/${id}/${key}-${w}x${h}.png`, g);
      return g;
    };
    let k = 0;
    for (const key of ORDER) {
      await put(key, 240, 300, 40 + k * 268, 78, 1);
      x.fillStyle = '#2b2318';
      x.font = '19px OSI';
      x.fillText(`${PEOPLE[key].post}, ${PEOPLE[key].age}`, 42 + k * 268, 402);
      await put(key, 110, 140, 40 + k * 140, 440, 1);
      await put(key, 62, 76, 40 + k * 84, 612, 1);
      k++;
    }
    // Enlarged, to see how it is made
    const big = async (key, X, Y, w, h) => { const s = st.own ? { key, ...PEOPLE[key] } : await sitter(key); const g = await st.draw(s, 240, 300, 2); shade(() => x.drawImage(g, 0, 0, g.width, g.height, X, Y, w, h)); await save(`pics/${id}/${key}-240x300@2.png`, g); };
    await big('finance', 760, 440, 432, 540);
    x.font = '17px OSI';
    x.fillStyle = '#2b2318';
    x.textAlign = 'right';
    x.fillText('Drawn at 240 × 300, 110 × 140 and 62 × 76, as they are', 1352, 52);
    x.textAlign = 'left';
    x.fillText('110 × 140', 40, 600);
    x.fillText('62 × 76', 40, 708);
    x.fillText('240 × 300, seen', 1206, 950);
    x.fillText('close', 1206, 970);
    // The smallest size again, twice enlarged
    k = 0;
    for (const key of ORDER) {
      const s = st.own ? { key, ...PEOPLE[key] } : await sitter(key),
        g = await st.draw(s, 62, 76, 1);
      shade(() => x.drawImage(g, 40 + k++ * 136, 760, 124, 152));
    }
    x.fillText('62 × 76, twice enlarged', 40, 936);
    await save(`sheets/${id}.png`, c);
    for (const [key, w, h] of [['staff', 112, 140], ['finance', 112, 140], ['works', 112, 155], ['planning', 112, 140], ['planning', 138, 172], ['finance', 82, 102], ['finance', 118, 148], ['planning', 62, 76], ['works', 62, 76], ['finance', 62, 76]]) {
      const s = st.own ? { key, ...PEOPLE[key] } : await sitter(key);
      await save(`pics/${id}/${key}-${w}x${h}.png`, await st.draw(s, w, h, 1));
    }
  }, id);
  console.log(id, 'drawn', Date.now() - t, 'ms');
}
// In place: a copy of the sketches with the pictures put in
const MOCK = path.join(OUT, '..', 'mock-portraits'),
  FROM = path.join(OUT, '..', 'mock-from') // mock.html and cabinet-map-1920.png, copied there
mkdirSync(MOCK, { recursive: true });
let html = readFileSync(path.join(FROM, 'mock.html'), 'utf8');
copyFileSync(path.join(FROM, 'cabinet-map-1920.png'), path.join(MOCK, 'cabinet-map-1920.png'));
html = html
  .replace('</style>', `.photo{background:none!important;border:0!important;overflow:visible!important;box-shadow:none!important}.photo img{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 2px 2.5px rgba(0,0,0,.5))}</style>`)
  .replace("document.querySelector('main').innerHTML=", "const ST=new URLSearchParams(location.search).get('style');document.querySelector('main').innerHTML=")
  .replace(
    "document.querySelector('#'+(location.hash.slice(1)||'b1')).classList.add('on');",
    `document.querySelector('#'+(location.hash.slice(1)||'b1')).classList.add('on');
for(const e of document.querySelectorAll('.board.on .photo')){const w=e.offsetWidth,h=e.offsetHeight,k=e.dataset.k;e.innerHTML='<img src="../portraits/pics/'+ST+'/'+k+'-'+w+'x'+h+'.png">'}`,
  )
  .replace(/(<div class="photo"[^>]*)>\$\{sil\((k|'(\w+)')\)\}/g, (_, a, k, n) => `${a} data-k="${n ?? '${k}'}">`);
writeFileSync(path.join(MOCK, 'mock.html'), html);
for (const id of styles) {
  const shots = [];
  for (const b of ['b6', 'b7', 'b8', 'b3']) {
    await p.ask('Page.navigate', { url: `${p.url}/experiments/prototype/out/mock-portraits/mock.html?style=${id}#${b}` });
    await p.nap(300);
    await p.run(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
    await p.nap(250);
    const { data } = await p.ask('Page.captureScreenshot', { format: 'png' });
    mkdirSync(path.join(OUT, 'place'), { recursive: true });
    writeFileSync(path.join(OUT, 'work', `${id}-${b}.png`), Buffer.from(data, 'base64'));
    await p.ask('Page.navigate', { url: 'about:blank' });
  }
  await p.ask('Page.navigate', { url: p.url + '/blank' });
  await p.nap(200);
  await p.run(async (id) => {
    const load = async (n) => { const i = new Image(); i.src = `/experiments/prototype/out/portraits/${n}`; await i.decode(); return i; };
    const [a, b, e, d] = await Promise.all(['b6', 'b7', 'b8', 'b3'].map((q) => load(`work/${id}-${q}.png`)));
    const c = document.createElement('canvas');
    c.width = 1330 + 10 + 930;
    c.height = 830;
    const x = c.getContext('2d');
    x.drawImage(a, 0, 110, 1330, 830, 0, 0, 1330, 830);
    x.drawImage(b, 0, 0, 930, 420, 1340, 0, 930, 420);
    x.drawImage(e, 1160, 85, 480, 400, 1340, 430, 480, 400);
    x.drawImage(d, 1440, 34, 440, 400, 1830, 430, 440, 400);
    const body = await new Promise((f) => c.toBlob(f));
    await fetch(`/save/place/${id}.png`, { method: 'POST', body });
  }, id);
  console.log(id, 'in place');
}
await p.close();
