// node spline-review.mjs
import {writeFileSync} from 'node:fs';
import {example,north} from './spline-example.mjs';
import {span,length,svgPath} from './arcs.mjs';
import {audit} from './audit.mjs';
const homes=example(),clear=example(0,true),crossed=example(-27,true);
const xy=([x,y])=>[x,92-y];
const path=(d,style)=>'<path d="'+d+'" '+style+'/>';
const control=h=>'M'+xy(h.a)+' C'+xy(h.bezier[0])+' '+xy(h.bezier[1])+' '+xy(h.b);
const dot=(p,r,fill)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" fill="'+fill+'" stroke="#fbf8ea" stroke-width=".35"/>';
const green=P=>P.map.faces.filter(f=>f.kind==='green').reduce((s,f)=>s+f.area,0);
function draw(P,detail) {
  audit(P);
  const map=P.map;
  const shape=face=>svgPath(map,face,xy);
  const road=shape(map.faces.find(f=>f.kind==='street'));
  let ink='';
  for(const f of map.faces) {
    const colour={street:'#dfdbcb',lot:'#eaddba',green:'#88b9a0',open:'#eaddba'}[f.kind];
    ink+=path(shape(f),'fill-rule="evenodd" fill="'+colour+'" stroke="#625845" stroke-width=".36"');
  }
  // Each side of the demonstration road is the same cubic translated 14 m.
  const centre=control({...north,a:[0,45],b:[180,45],bezier:[[56,80],[113,10]]});
  ink+=path(centre,'fill="none" stroke="#a49f94" stroke-width="8"');
  ink+=path(centre,'fill="none" stroke="#fff8df" stroke-width=".42" stroke-dasharray="3.5 3"');
  if(detail) {
    const refs=P.lots.flatMap(l=>l.frontage.map(f=>span(map,f.ref)));
    ink+=path(control(north),'fill="none" stroke="#12685f" stroke-width="1.15"');
    for(const h of refs) if(h.a[0]<h.b[0] && h.b[0]<180) ink+=dot(xy(h.b),.97,'#12685f');
    ink+='<g id="handles">'+path('M'+xy(north.a)+' L'+north.bezier.map(xy).join(' ')+' '+xy(north.b),
      'fill="none" stroke="#a3411d" stroke-width=".54" stroke-dasharray="2 1.4"')+
      north.bezier.map(p=>dot(xy(p),1.48,'#a3411d')).join('')+'</g>';
    ink+='<rect x="3" y="78" width="24" height="10" rx="1" fill="#fff6e0"/><path d="M5 85h20m-20-1.3v2.6m20-2.6v2.6" stroke="#564b3c" stroke-width=".42"/><text x="15" y="82.8" text-anchor="middle" font-size="3.1" fill="#443c30">20 m</text>';
  } else {
    const d='M'+xy(P.spline[0])+' C'+P.spline.slice(1).map(xy).join(' ')+'Z';
    ink+='<clipPath id="r'+(P===clear?1:2)+'">'+path(road,'')+'</clipPath>'+
      path(d,'clip-path="url(#r'+(P===clear?1:2)+')" fill="#d96936" fill-opacity=".9"')+
      path(d,'fill="none" stroke="#214e41" stroke-width=".65" stroke-dasharray="1.6 1"');
  }
  return '<svg role="img" aria-label="'+(detail?'Residential frontage along a surveyed S-bend':'Street and protected ground')+
    '" viewBox="'+(detail?'0 0 180 92':'85 4 95 68')+'">'+ink+'</svg>';
}
const area=P=>green(P).toFixed(1);
writeFileSync('out/splines.html',`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Surveyed spline boundaries</title>
<style>
body{margin:0;font:14px/1.45 var(--font-sans,system-ui);color:var(--foreground,#252620)}
svg{display:block;width:100%;border-radius:6px}header,section{display:flex;align-items:center;justify-content:space-between;gap:12px}
header{margin-bottom:8px}button{font:inherit;font-size:12px;cursor:pointer;border:1px solid var(--border,#aaa);color:inherit;background:var(--secondary,transparent);border-radius:6px;padding:5px 9px}
p{margin:6px 0 0;color:var(--muted-foreground,#615846)}section{align-items:start}
figure{flex:1;margin:0;min-width:0}figcaption{margin-top:5px;font-weight:600;font-variant-numeric:tabular-nums}
h3{font-size:15px;margin:17px 0 8px;padding-top:13px;border-top:1px solid var(--border,#ddd)}
@media(max-width:480px){body{font-size:13px}section{gap:6px}button{font-size:11px}figcaption{font-size:12px}}
</style></head><body>
<header><strong>One S-bend · ${homes.lots.length} residential lots</strong><button aria-pressed="true">Hide control points</button></header>
${draw(homes,true)}
<p>The green frontage measures ${length(north).toFixed(2)} m. Each dot marks a lot line. The two orange handles set the shape of the entire curve.</p>
<h3>What happens when a reserve overlaps a street?</h3>
<section>
<figure>${draw(clear,false)}<figcaption>Clear of the road · ${area(clear)} m² protected</figcaption></figure>
<figure>${draw(crossed,false)}<figcaption>On the road · ${area(crossed)} m² protected</figcaption></figure>
</section>
<p>The dashed outline marks the same reserve moved 27 m south. The survey gives the orange ${(green(clear)-green(crossed)).toFixed(1)} m² to the street. The road stays put.</p>
<script>
const button=document.querySelector('button');
button.onclick=()=>{
  const visible=button.getAttribute('aria-pressed')!=='true';
  document.querySelector('#handles').style.display=visible?'':'none';
  button.setAttribute('aria-pressed',String(visible));
  button.textContent=(visible?'Hide':'Show')+' control points';
};
</script></body></html>`);
