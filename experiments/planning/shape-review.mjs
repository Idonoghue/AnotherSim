// node shape-review.mjs   Four parcel choices on the same Low Meadow streets.
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {site} from './ground.mjs';
import {plan} from './plan.mjs';
import {paper} from './paper.mjs';
import {audit} from './audit.mjs';
import {corners} from './parcel-shapes.mjs';
import {centre} from './lots.mjs';
import {dist,inPoly} from './geo.mjs';

const g=site('meadow');
const options=[{}, {squareFronts:true}, {industrial:true}, {industrial:true,wholeBlock:true}];
const drawings=options.map(player=>plan(g,'kettering','curvilinear',{
  vector:true,player:{block:175,sep:118,...player}
}));
const stats=drawings.map(P=>{
  assert.deepEqual(P.net.edges,drawings[0].net.edges);
  const a=audit(P);
  const houses=P.lots.filter(l=>l.kit==='house');
  return {square:Math.round(100*a.square/a.hits),houses:houses.length,complex:houses.filter(l=>corners(l).length>=5).length};
});
const nearest=(P,p)=>P.lots.find(l=>inPoly(l.poly,...p)) ||
  P.lots.slice().sort((a,b)=>dist(centre(a.poly),p)-dist(centre(b.poly),p))[0];
const biggest=drawings[3].lots.reduce((a,b)=>a.area>b.area?a:b);
const lot=nearest(drawings[1],[243,400]);
const home=[202,368,284,432], works=[62,38,696,534];
function panel(i,title,box,lots,caption) {
  const P=drawings[i], small=i<2;
  const xy=([x,y])=>[(x-box[0]).toFixed(2),(box[3]-y).toFixed(2)];
  const svg=paper(g,P,{box,id:'shape'+i,label:title});
  const accent=small?'#176557':'#944019';
  const overlay=lots.map(l=>{
    const poly='<polygon points="'+l.poly.map(xy).join(' ')+'" fill="'+(small?'#74bda4':'#dc9062')+'" fill-opacity=".75" stroke="'+accent+'" stroke-linejoin="round" stroke-width="'+(small?.45:2.1)+'"/>';
    if(small) return poly+corners(l).map(({point})=>{
      const [x,y]=xy(point);
      return '<circle cx="'+x+'" cy="'+y+'" r=".78" fill="'+accent+'" stroke="#fffbec" stroke-width=".27"/>';
    }).join('');
    const [x,y]=xy(centre(l.poly));
    return poly+'<text x="'+x+'" y="'+y+'" dy=".35em" font-family="Arial" text-anchor="middle" fill="#372010" stroke="#f6c199" stroke-width="3" paint-order="stroke" font-size="21" font-weight="bold">'+(l.area/1e4).toFixed(2)+' ha</text>';
  }).join('');
  return '<figure><strong>'+title+'</strong>'+svg.replace('</g></svg>',overlay+'</g></svg>')+'<figcaption>'+caption+'</figcaption></figure>';
}
function house(i,l) {
  const s=stats[i];
  return panel(i,i?'Turn to meet the street':'Straight cuts',home,[l],
    '<b>'+Math.round(l.area)+' m² · '+corners(l).length+' turns</b><br>'+s.complex+' of '+s.houses+' house lots have 5+ turns.');
}
const previous=nearest(drawings[0],centre(lot.poly));
const yards=drawings[2].lots.filter(l=>inPoly(biggest.poly,...centre(l.poly)));
assert(Math.abs(yards.reduce((s,l)=>s+l.area,0)-biggest.area)<1e-6);
const html=`<!doctype html><html><head><title>Parcel shapes · Low Meadow</title>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{margin:0;color:var(--foreground,#282a28);font:14px/1.45 var(--font-sans,Arial,sans-serif)}
section{display:grid;grid-template-columns:1fr 1fr;gap:10px}
figure{margin:0;min-width:0}svg{width:100%;height:auto;display:block;border-radius:6px;margin:6px 0}
figcaption,p{font-size:13px;color:var(--muted-foreground,#696254)}
b{color:var(--foreground,#282a28)}p{margin:3px 0 11px}hr{border:0;border-top:1px solid var(--border,#cfc8ba);margin:15px 0}
@media(max-width:480px){section{gap:6px}strong,figcaption,p{font-size:12px}}
</style></head><body>
<p><b>Residential · 82 m across</b> &nbsp; Dots mark changes of direction of at least 3°.</p>
<section>${house(0,previous)}${house(1,lot)}</section>
<p>Across this plan, frontage ends within 10° of square rose from ${stats[0].square}% to ${stats[1].square}%.</p>
<hr>
<p><b>Industrial · 634 m across</b> &nbsp; Same street layout, zoomed out. The highlighted land stays inside one block.</p>
<section>${panel(2,'Target of one hectare',works,yards,drawings[2].lots.length+' industrial parcels on site')}${panel(3,'One owner per usable block',works,[biggest],drawings[3].lots.length+' industrial parcels on site')}</section>
</body></html>`;
writeFileSync('out/parcel-shapes.html',html);
console.log(stats);
