// The page compare.mjs writes: two pictures under one slider, and the numbers.
import { CLASSES } from './compare-metrics.mjs';

export const ROWS = {
  baked: ['Baked', 'What the town looks like now'],
  live: ['Live', 'As it ships, camera at rest'],
  turning: ['Live, turning', 'The same view, reached mid-turn at 11.6° a second'],
  flat: ['Painted ground', 'Leave out the grass, brush and rock. The tracer has none, and the rows below leave them out too'],
  noise: ['Exact noise', 'Work the noise out instead of looking it up'],
  seeds: ['Exact seeds', 'Keep all 32 bits of each surface’s random number'],
  edges: ['Averaged edges', '64 still frames averaged, no history rejected'],
  shadows: ['Finer shadows', 'A shadow map with twice the resolution each way'],
  sky: ['Finer sky light', 'A sample every metre instead of every 2 (zoom 5) or 3.5 (zoom 4)'],
  all: ['All five', 'Everything above at once'],
};
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const pictures = { tracer: 'Tracer', ...Object.fromEntries(Object.entries(ROWS).map(([k, v]) => [k, v[0]])),
  'baked-diff': 'Baked, difference × 4', 'live-diff': 'Live, difference × 4', 'all-diff': 'All five, difference × 4' };

function scene(r) {
  const rows = Object.entries(ROWS).filter(([k]) => r.images[k]).map(([k, [name, what]]) => {
    const m = r.images[k];
    return `<tr${k === 'flat' ? ' class=first' : ''}><th>${name}<small>${what}</small></th><td>${m.mean.toFixed(1)}</td><td>${(m.off * 100).toFixed(1)}%</td><td>${m.ssim.toFixed(3)}</td><td>${Math.round(m.detail * 100)}%</td><td>${r.cost.frame[k].toFixed(1)}</td></tr>`;
  });
  const parts = CLASSES.map(c => `<tr><th>${c[0].toUpperCase() + c.slice(1)}</th><td>${Math.round(r.images.live.parts[c].share * 100)}%</td>${['baked', 'live', 'all'].filter(k => r.images[k]).map(k => `<td>${r.images[k].parts[c].mean.toFixed(1)}</td>`).join('')}<td>${r.direct.parts[c].mean.toFixed(1)}</td></tr>`);
  const c = r.cost;
  return `<section id="${esc(r.name)}" data-w=${r.w} data-h=${r.h}>
<h2>${esc(r.name[0].toUpperCase() + r.name.slice(1))}</h2>
<p>Zoom ${r.zoom}, camera turn ${r.turn}, ${r.w} × ${r.h}. ${r.town.buildings} buildings, ${r.town.plants.toLocaleString('en')} plants, cars and fences.</p>
<div class=pick><label>Left ${select('left', 'baked', r)}</label><label>Right ${select('right', 'live', r)}</label><label>Size <select class=size><option value=fit>Fit<option value=1>1:1<option value=3>3×</select></label></div>
<div class=view tabindex=0><div class=stage><img class=b alt=""><img class=a alt=""><i></i></div></div>
<div class=scroll><table><thead><tr><th>Against the tracer<th>Difference<th>Visibly off<th>Similarity<th>Fine contrast<th>ms a frame</thead><tbody>${rows.join('')}</tbody></table></div>
<div class=scroll><table><thead><tr><th>Difference by surface<th>Of picture<th>Baked<th>Live${r.images.all ? '<th>All five' : ''}<th>Live against baked</thead><tbody>${parts.join('')}</tbody></table></div>
<p>A new view, camera turn or sun angle costs the baker ${Math.round(c.baked.bakeMs.median).toLocaleString('en')} ms, and replacing the tallest building ${Math.round(c.baked.changeMs)} ms. Live takes ${c.live.median} ms a frame while both the camera and the sun move, ${c.live.max} ms at worst, with ${(c.triangles / 1e6).toFixed(1)} million triangles. With everything still, its picture still changes by ${r.restless.live.toFixed(1)} a frame. Views line up within ${Math.max(...['baked', 'live', 'all'].filter(k => r.images[k]).flatMap(k => r.images[k].offset.map(Math.abs))).toFixed(2)} pixels.</p>
</section>`;
}
const select = (side, value, r) => `<select class=${side}>${Object.entries(pictures).filter(([k]) => k === 'tracer' || r.images[k.replace('-diff', '')]).map(([k, v]) => `<option value="${k}"${k === value ? ' selected' : ''}>${v}`).join('')}</select>`;

export const page = results => `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Baked against live</title>
<style>
:root{color-scheme:light dark;--line:light-dark(#d5d8d2,#3a3f39);--soft:light-dark(#5d645b,#a0a79d)}
body{font:15px/1.5 system-ui,sans-serif;max-width:1240px;margin:0 auto;padding:24px 16px 80px;background:light-dark(#fbfbf9,#191b18);color:light-dark(#20231f,#e8eae5)}
h1{font-size:26px;margin:0 0 8px}h2{font-size:20px;margin:48px 0 4px}p{max-width:78ch;margin:4px 0 14px}
.pick{display:flex;gap:16px;flex-wrap:wrap;margin:8px 0}select{font:inherit;padding:3px 6px}
.view{overflow:auto;max-height:80vh;border:1px solid var(--line);border-radius:6px;background:#000}
.stage{position:relative;cursor:ew-resize;user-select:none;touch-action:pan-y}
.stage img{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.stage i{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:#fff;box-shadow:0 0 3px #000;pointer-events:none}
.scroll{overflow-x:auto}table{border-collapse:collapse;margin:16px 0;min-width:620px;width:100%}
th,td{padding:6px 10px;border-bottom:1px solid var(--line);text-align:right;font-variant-numeric:tabular-nums}
th:first-child{text-align:left}thead th{font-weight:600;color:var(--soft)}tbody th{font-weight:500}small{display:block;color:var(--soft);font-weight:400}
tr.first>*{border-top:2px solid var(--soft)}
</style>
<h1>Baked against live</h1>
<p>The same planned town, view and sun through both renderers. The referee is the slow tracer the baker was built to match, so a renderer can lose points for being different without looking worse. Drag across a picture to compare. Below the line, each row undoes one of the live renderer’s shortcuts.</p>
<p>Difference is the average per colour channel, 0 to 255. Visibly off counts pixels where some channel is out by more than 24. Similarity is SSIM: 1 is identical. Fine contrast is how much neighbouring pixels differ, as a share of the tracer’s: below 100% is softer.</p>
${results.map(scene).join('\n')}
<script>
for (const s of document.querySelectorAll('section')) {
  const $ = q => s.querySelector(q), stage = $('.stage'), w = +s.dataset.w, h = +s.dataset.h;
  let at = .5;
  const wipe = () => { $('.a').style.clipPath = 'inset(0 ' + (1 - at) * 100 + '% 0 0)'; $('i').style.left = at * 100 + '%'; };
  const show = () => { $('.a').src = 'compare-' + s.id + '-' + $('.left').value + '.webp'; $('.b').src = 'compare-' + s.id + '-' + $('.right').value + '.webp'; };
  const size = () => { const v = $('.size').value; stage.style.width = v === 'fit' ? '100%' : w * v + 'px'; stage.style.aspectRatio = w + '/' + h; for (const i of s.querySelectorAll('img')) i.style.imageRendering = v > 1 ? 'pixelated' : 'auto'; };
  const move = e => { if (e.type === 'pointermove' && !e.buttons) return; const b = stage.getBoundingClientRect(); at = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); wipe(); };
  stage.addEventListener('pointerdown', move); stage.addEventListener('pointermove', move);
  $('.view').addEventListener('keydown', e => { const d = { ArrowLeft: -.02, ArrowRight: .02 }[e.key]; if (d) { at = Math.max(0, Math.min(1, at + d)); wipe(); e.preventDefault(); } });
  $('.left').onchange = $('.right').onchange = show; $('.size').onchange = size;
  show(); size(); wipe();
}
</script></html>`;
