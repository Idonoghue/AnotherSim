import {writeFileSync} from 'node:fs';
import {plan} from './plan.mjs';
import {site} from './ground.mjs';
import {paper} from './paper.mjs';
import {audit} from './audit.mjs';
const g=site('north'),reserves=[{center:[330,257],radius:23}];
const draw=protectedRoutes=>plan(g,'amsel','curvilinear',{vector:true,player:{reserves,streetSplines:true,protectedRoutes}});
const old=draw(false),now=draw(true);
audit(old);audit(now);
const crossing=now.net.edges.find(e=>e.bridge);
const box=[270,172,610,406];
function map(P,id) {
  const xy=([x,y])=>[x-box[0],box[3]-y];
  const line=p=>'M'+p.map(xy).join('L');
  const layer=(d,c,w,more='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" '+more+'/>';
  const pond='<circle cx="60" cy="149" r="23" fill="#499360" fill-opacity=".21" stroke="#246344" stroke-width="1.5" stroke-dasharray="4 2"/>';
  let over=pond+layer(line(g.brook),'#3581a5',3.3);
  if(P===now) {
    const d=line(crossing.pts);
    over+=layer(d,'#743419',crossing.row+3)+layer(d,'#eb9943',crossing.row);
  }
  return paper(g,P,{box,id,label:id}).replace('</g></svg>',over+'</g></svg>');
}
writeFileSync('out/routes.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{margin:0;font:14px/1.45 var(--font-sans,system-ui);color:var(--foreground,#222)}
header{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:9px}
div{display:flex;gap:4px}button{cursor:pointer;border:1px solid var(--border,#aaa);font:inherit;color:inherit;background:transparent;border-radius:6px;padding:4px 10px}
button[aria-pressed=true]{color:var(--primary-foreground,white);background:var(--primary,#165544)}
svg{display:block;width:100%;border-radius:6px}
p{margin:7px 0 0}small{color:var(--muted-foreground,#666)}[hidden]{display:none}
@media(max-width:500px){header{flex-wrap:wrap}}
</style></head><body><header><strong>North · Amsel’s street plan</strong><div><button aria-pressed="false">Before</button><button aria-pressed="true">Protected</button></div></header>
<section hidden>${map(old,'original')}<p>The green outline marks the reserved land. The street layout takes priority over it and the creek.</p></section>
<section>${map(now,'protected')}<p>The green circle stays clear. The orange crossing spans ${crossing.len.toFixed(1)} m between approaches.</p></section>
<small>Same 340 m stretch of ground · ${now.net.routing.bankHa.map(n=>n.toFixed(1)).join(' ha and ')} ha of usable land on the two banks across the full plan</small>
<script>const buttons=[...document.querySelectorAll('button')],views=[...document.querySelectorAll('section')];buttons.forEach((b,i)=>b.onclick=()=>buttons.forEach((k,j)=>{k.setAttribute('aria-pressed',String(i===j));views[j].hidden=i!==j}));</script></body></html>`);
console.log(crossing.pts,now.net.routing);
