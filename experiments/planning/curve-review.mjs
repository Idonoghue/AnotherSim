// node curve-review.mjs   Two streets in Low Meadow. Draw from the signed
// survey references, including inner rings and native SVG arc commands.
import {writeFileSync} from 'node:fs';
import {site} from './ground.mjs';
import {plan} from './plan.mjs';
import {audit} from './audit.mjs';
import {paper} from './paper.mjs';
import {svgPath,span,point,length} from './arcs.mjs';
import {dist} from './geo.mjs';

const g=site('meadow');
const reserves=[{center:[450,350],radius:22},{polygon:[[545,248],[578,248],[578,263],[554,278],[545,272]]}];
const works=wholeBlock=>plan(g,'kettering','curvilinear',{vector:true,
  player:{curves:true,industrial:true,wholeBlock,block:175,sep:118,reserves}});
const whole=works(true),split=works(false);
const homes=plan(g,'kettering','dendritic',{vector:true,player:{curves:true,squareFronts:true}});
for(const P of [whole,split,homes]) audit(P);
const number=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const area=P=>P.lots.filter(l=>l.holes.length).map(l=>number(l.area)+' m²').join(' + ');
const project=box=>([x,y])=>[(x-box[0]).toFixed(5),(box[3]-y).toFixed(5)];
function view(P,box,ink,id) {
  const base=paper(g,P,{box,id,label:id});
  return base.replace('</g></svg>',ink+'</g></svg>');
}
function yard(P,id) {
  const box=[380,134,699,425],xy=project(box);
  const fills=['#e29d64','#d3b968'];
  const ink=P.lots.filter(l=>l.holes.length).map((l,i)=>{
    const face=P.map.faces[l.face];
    const d=svgPath(P.map,face,xy);
    return '<path d="'+d+'" stroke="#824221" stroke-width="1.25" fill="'+fills[i]+'" fill-opacity=".7" fill-rule="evenodd"/>'+
      face.rings.slice(1).map(r=>'<path d="'+svgPath(P.map,{rings:[r]},xy)+'" stroke="#215948" stroke-width="1.3" fill="#96bd97"/>').join('');
  }).join('');
  return view(P,box,ink,id);
}
const [o]=homes.net.turns.find(([p])=>dist(p,[578,186])<3);
const box=[o[0]-29,o[1]-22,o[0]+29,o[1]+22], xy=project(box);
const frontage=[];
for(const l of homes.lots) for(const f of l.frontage) {
  const h=span(homes.map,f.ref);
  if(h.arc && dist(h.arc,o)<1e-6) frontage.push({l,h,ref:f.ref});
}
const pick=frontage.reduce((a,b)=>length(a.h)>length(b.h)?a:b);
const p=point(pick.h,.5),[x,y]=xy(p);
const ink='<path d="'+svgPath(homes.map,homes.map.faces[pick.l.face],xy)+'" fill="#76b9a7" fill-opacity=".65" stroke="#185846" stroke-width=".25"/>'+
  frontage.map(({h,ref})=>{
    const [ax,ay]=xy(h.a),[bx,by]=xy(h.b);
    return '<path d="M'+ax+','+ay+'A10 10 0 0 1 '+bx+','+by+'" stroke="'+(ref===pick.ref?'#a5481e':'#1a5b48')+'" fill="none" stroke-width=".51"/>';
  }).join('')+
  '<path d="M29 22L'+x+' '+y+'" stroke="#833618" stroke-width=".25" stroke-dasharray=".55 .35"/>'+
  [pick.h.a,pick.h.b,o].map(v=>'<circle cx="'+xy(v)[0]+'" cy="'+xy(v)[1]+'" r=".48" fill="#a5481e" stroke="#fff6dc" stroke-width=".16"/>').join('');
const detail=view(homes,box,ink,'Turning circle');
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Low Meadow · Curves and holes</title>
<style>
body{margin:0;color:var(--foreground,#252621);font:14px/1.45 var(--font-sans,Arial,sans-serif)}
header{display:flex;align-items:baseline;justify-content:space-between;gap:4px;flex-wrap:wrap;margin-bottom:7px}
small,p{color:var(--muted-foreground,#716b5e);font-size:13px}p{margin:5px 0 0}
section{display:grid;grid-template-columns:1fr 1fr;gap:12px}
svg{display:block;width:100%;border-radius:6px}figure{margin:0}
figcaption{margin:6px 0 0;font-weight:600;font-variant-numeric:tabular-nums}
.detail{display:grid;grid-template-columns:1.4fr 1fr;gap:18px;align-items:center;border-bottom:1px solid var(--border,#ccc);padding-bottom:16px;margin-bottom:16px}
.detail b{display:block;margin-top:10px;font-size:18px}
@media(max-width:500px){.detail{display:block}.detail b{font-size:15px}section{gap:6px}figcaption{font-size:12px}}
</style></head><body>
<header><strong>Residential · Turning circle</strong><small>58 m across</small></header>
<div class="detail">${detail}<div><strong>${new Set(frontage.map(x=>x.l.id)).size} lots share the bend</strong>
<p>The orange arc and the street use one boundary. The dashed line runs from the centre to the arc.</p>
<b>10 m radius</b><small>${length(pick.h).toFixed(2)} m of frontage between the dots</small></div></div>
<header><strong>Industrial · Two protected areas</strong><small>319 m across</small></header>
<section><figure>${yard(whole,'One title')}<figcaption>One title · ${area(whole)}</figcaption></figure>
<figure>${yard(split,'Two titles')}<figcaption>Two titles · ${area(split)}</figcaption></figure></section>
<p>The green reserves stay outside the titles. The two parcels add up to the same net area as the original.</p>
</body></html>`;
writeFileSync('out/curves.html',html);
