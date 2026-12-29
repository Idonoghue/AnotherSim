// node world-review.mjs [--render]. One page over the real renderer. Every
// overlay, wall and section is read from the plan that made the pictures.
import {writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {plan} from './plan.mjs';
import {site} from './ground.mjs';
import {paper} from './paper.mjs';
import {grade,build} from './world.mjs';
import {camera,dot} from '../buildings/camera.mjs';
import {png} from '../buildings/image.mjs';
import {render} from './cast.mjs';
import {length,point,span} from './arcs.mjs';
import {resample,dist,cross,nearest,Raster} from './geo.mjs';
import {audit} from './audit.mjs';
import {crossingView} from './crossing-view.mjs';
import {retaining,account} from './retaining.mjs';
import {barriers} from './flood.mjs';
import {TECHNIQUES} from './techniques.mjs';
import {shrink} from './shrink.mjs';

mkdirSync('out/works',{recursive:true});
const again=process.argv.includes('--render'),W=1240,H=720,cam=camera(0,4);
const SITES=[
  {id:'north',hand:'amsel',pattern:'curvilinear',name:'North Slope',by:'Amsel',target:[415,280],box:[255,175,575,361],reserves:[{center:[330,257],radius:23}]},
  {id:'knoll',hand:'falk',pattern:'curvilinear',name:'Quarry Knoll',by:'Falk',target:[370,225],box:[210,120,530,306],reserves:[]}];
const line=pts=>'M'+pts.join('L');
const path=(d,attr)=>'<path d="'+d+'" '+attr+'/>';
const stroke=(d,c,w,extra='')=>path(d,'stroke="'+c+'" fill="none" stroke-width="'+w+'" '+extra);
const HUE={street:'#ffb13d',plot:'#d9a5ff',abutment:'#ff6f61'};

// Ground a bank could not hold, not counting steps that a wall holds.
function loose(Z,N,nx,ny,cuts) {
  let n=0;
  for(let y=1;y<ny-1;y++) for(let x=1;x<nx-1;x++) {
    const k=y*nx+x;let steep=0,was=0;
    for(const [d,q] of [[0,k+1],[2,k+nx]]) {
      if(!cuts?.has(k*8+d)) steep=Math.hypot(steep,Z[q]-Z[k]);
      was=Math.hypot(was,N[q]-N[k]);
    }
    if(steep>.75 && was<.75) n++;
  }
  return n;
}
// Height at any point, using only samples on the same side of every wall.
function reader(S,walls) {
  const {nx,Z}=S,list=walls.map(w=>({w,l:w.line.map(r=>[r.x,r.y])}));
  return (x,y)=>{
    const X=Math.floor(x),Y=Math.floor(y);let s=0,t=0;
    for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]]) {
      const p=[X+a,Y+b],v=Math.max(1e-4,(1-Math.abs(x-p[0]))*(1-Math.abs(y-p[1])));
      if(list.some(({l})=>l.some((q,i)=>i && Math.abs(q[0]-x)<14 && Math.abs(q[1]-y)<14 && cross([x,y],p,l[i-1],q)))) continue;
      s+=v*Z[p[1]*nx+p[0]];t+=v;
    }
    return t?s/t:Z[Math.round(y)*nx+Math.round(x)];
  };
}
async function sheet(s) {
  const g=site(s.id),options=earthworks=>({vector:true,player:{streetSplines:true,protectedRoutes:true,reserves:s.reserves,earthworks}});
  const old=plan(g,s.hand,s.pattern,options(false)),P=plan(g,s.hand,s.pattern,options(true));
  audit(P);
  const target=[...s.target,g.h.at(...s.target)],u0=dot(target,cam.right)-W/2/cam.ppm,v1=dot(target,cam.up)+H/2/cam.ppm,view={u0,v1,w:W,h:H};
  const files={};
  for(const [k,scene] of Object.entries({ground:()=>build(g,null),before:()=>build(g,old,{bare:true}),after:()=>build(g,P,{bare:true}),public:()=>build(g,{...P,lots:[]})})) {
    files[k]=`out/works/${s.id}-${k}.png`;
    if(again || !existsSync(files[k])) png(files[k],await render(scene(),view,cam,{ss:2,threads:6}));
  }
  files.bridge=`out/works/${s.id}-bridge.png`;
  const bridge=P.net.edges.find(e=>e.bridge);
  if(!bridge) delete files.bridge;else if(again || !existsSync(files.bridge)) await crossingView(g,P,files.bridge);

  const F=P.works,{nx,ny}=F,N=F.natural,walls=retaining(P),ground=new Raster(g.W,g.D,1);ground.a.set(F.Z);
  const proj=([x,y,z=ground.at(x,y)])=>((dot([x,y,z],cam.right)-u0)*cam.ppm).toFixed(1)+' '+((v1-dot([x,y,z],cam.up))*cam.ppm).toFixed(1);
  const seen=p=>{const [a,b]=proj(p).split(' ');return a>-60 && a<W+60 && b>-60 && b<H+60;};
  let lots='',roads='',held='';
  for(const f of P.map.faces) {
    if(!['lot','school','green','street'].includes(f.kind)) continue;
    const rings=f.rings.map(r=>r.map(j=>span(P.map,j)));
    if(!rings.some(r=>r.some(e=>seen(e.a)))) continue;
    const d=rings.map(r=>line(r.flatMap(e=>{const n=Math.ceil(length(e)/3);return Array.from({length:n},(_,i)=>proj(point(e,i/n)));}))+'Z').join('');
    if(f.kind==='street') roads+=path(d,'fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1"');
    else lots+=path(d,f.kind==='green'?'fill="#72d19e" fill-opacity=".3" fill-rule="evenodd"':'fill="#f2df9e" fill-opacity=".13" stroke="#fff2c4" stroke-width="1.3" fill-rule="evenodd"');
  }
  for(const l of F.withheld) if(l.poly.some(seen)) held+=path(line(l.poly.map(p=>proj(p)))+'Z','fill="#d6452b" fill-opacity=".2" stroke="#ffb09e" stroke-dasharray="4 3" stroke-width="1.2"')
    .replace('/>','><title>Left unbuilt: '+l.reason+'</title></path>');
  for(const r of s.reserves) roads+=stroke(line(Array.from({length:80},(_,i)=>proj([r.center[0]+r.radius*Math.cos(i*Math.PI/40),r.center[1]+r.radius*Math.sin(i*Math.PI/40)])))+'Z','#b6ffd2',2.6,'stroke-dasharray="8 5"');
  // Each wall is drawn as its own face, foot to top.
  let faces='',labels='';const shown=[],data=[];
  for(const w of walls) if(w.line.some(r=>seen([r.x,r.y]))) {
    const top=w.line.map(r=>proj([r.x,r.y,r.top])),foot=w.line.map(r=>proj([r.x,r.y,r.bottom])),hue=HUE[w.purpose],i=data.length;
    faces+=`<g class="w ${w.purpose}" data-i="${i}" tabindex="0">`+path(line([...top,...foot.reverse()])+'Z','fill="'+hue+'" fill-opacity=".55"')+stroke(line(top),hue,2.6)+stroke(line(top),'transparent',13)+'</g>';
    data.push([w.purpose==='abutment'?'Bridge abutment':w.purpose==='plot'?(w.foundation?'Building foundation':w.source.rear?'Shared garden wall':w.owner.kind==='shared'?'Shared terrace wall':'Plot wall'):'Street wall',w.side==='cut'?'holds back the hill':'holds up the ground',
      w.height.toFixed(1),w.length.toFixed(0),TECHNIQUES[w.type].name||w.type,w.owner.kind==='shared'?w.owner.lots.length+' plots it serves':w.owner.kind==='plot'?'plot owner':'Administration',w.reason,w.over?1:0,w.tier?w.tier.index+1+' of '+w.tier.of:'',Math.round(w.cost.build)]);
    const peak=w.line.reduce((a,b)=>b.top-b.bottom>a.top-a.bottom?b:a),at=proj([peak.x,peak.y,peak.top]).split(' ').map(Number);
    if(w.height>1.6 && at[0]>20 && at[0]<W-50 && at[1]>24 && at[1]<H-10 && shown.every(q=>Math.hypot(q[0]-at[0],q[1]-at[1])>46)) {shown.push(at);labels+=`<text x="${at[0]+6}" y="${at[1]-7}">${w.height.toFixed(1)} m</text>`;}
  }
  // Depth of digging and filling on a 3 m grid.
  const bins=new Map(),STEP=[.15,.5,1,2],near=1.5;
  for(let y=near;y<ny-3;y+=3) for(let x=near;x<nx-3;x+=3) {
    const k=Math.round(y)*nx+Math.round(x),d=F.Z[k]-N[k],b=STEP.filter(t=>Math.abs(d)>=t).length;
    if(!b || !seen([x,y])) continue;
    const key=(d>0?'f':'c')+b;bins.set(key,(bins.get(key)||'')+line([[x-near,y-near],[x+near,y-near],[x+near,y+near],[x-near,y+near]].map(p=>proj(p)))+'Z');
  }
  const heat=[...bins].map(([k,d])=>path(d,'fill="'+(k[0]==='c'?'#ff7a1a':'#2f8bff')+'" fill-opacity="'+[0,.25,.42,.6,.8][k[1]]+'"')).join('');

  // Sections at the tallest street wall of each sort and the tallest plot wall.
  const at=reader(F,walls),before=grade(g,old).Z,picks=[];
  for(const [want,why] of [[w=>w.purpose==='street'&&w.side==='fill','Street held up'],[w=>w.purpose==='street'&&w.side==='cut','Hill held back'],[w=>w.purpose==='plot','Plot on a slope']]) {
    const best=walls.filter(w=>want(w) && !w.closed).flatMap(w=>w.line.slice(1,-1).map((r,i)=>({w,r,i:i+1,h:r.top-r.bottom})))
      .filter(q=>{const [a,b]=proj([q.r.x,q.r.y]).split(' ');return a>90&&a<W-90&&b>70&&b<H-70&&picks.every(p=>dist([p.r.x,p.r.y],[q.r.x,q.r.y])>45);}).sort((a,b)=>b.h-a.h)[0];
    if(best) picks.push({...best,why});
  }
  let marks='';
  const cuts=picks.map((q,n)=>{
    const a=q.w.line[q.i-1],b=q.w.line[q.i+1],d=dist([a.x,a.y],[b.x,b.y]);let v=[-(b.y-a.y)/d,(b.x-a.x)/d];
    if(g.h.at(q.r.x+v[0]*20,q.r.y+v[1]*20)<g.h.at(q.r.x-v[0]*20,q.r.y-v[1]*20)) v=v.map(x=>-x);
    const R=30,pos=t=>[q.r.x+v[0]*t,q.r.y+v[1]*t],T=Array.from({length:R*8+1},(_,i)=>i/4-R),ends=[proj(pos(-R)),proj(pos(R))];
    marks+=stroke(line(ends),'#fff',1.6,'stroke-dasharray="7 4"')+`<circle cx="${ends[0].split(' ')[0]}" cy="${ends[0].split(' ')[1]}" r="11" fill="#fff"/><text class="m" x="${ends[0].split(' ')[0]}" y="${+ends[0].split(' ')[1]+5}">${'ABC'[n]}</text>`;
    const natural=T.map(t=>g.h.at(...pos(t))),done=T.map(t=>at(...pos(t))),was=T.map(t=>before.at(...pos(t)));
    const code=T.map(t=>{const p=pos(t),k=Math.round(p[1])*nx+Math.round(p[0]);return F.who[k]>=0?2:F.public.form[k]===F.public.form[k]?1:0;});
    const lo=Math.min(...natural,...done,...was)-1,hi=Math.max(...natural,...done,...was)+1.6,px=11.4,hh=Math.max(110,(hi-lo)*px),X=t=>(18+(t+R)*px).toFixed(1),Y=z=>((hi-z)*px).toFixed(1);
    const poly=z=>line(T.map((t,i)=>X(t)+' '+Y(z[i])));
    let svg=path(poly(done)+`L${X(R)} ${hh}L${X(-R)} ${hh}Z`,'fill="var(--earth)"')+stroke(poly(was),'#d6452b',1.4,'stroke-opacity=".8"')+stroke(poly(natural),'var(--ink)',1.4,'stroke-dasharray="5 4"')+stroke(poly(done),'var(--ink)',1.8);
    for(const [c,hue] of [[1,'#2fa392'],[2,'#8d6bd1']]) for(let i=0;i<T.length;i++) if(code[i]===c && code[i-1]!==c) {let j=i;while(code[j+1]===c) j++;if(j-i>4) svg+=stroke(line(T.slice(i,j+1).map((t,k)=>X(t)+' '+Y(done[i+k]))),hue,4);i=j;}
    for(const w of walls) for(let i=1;i<w.line.length;i++) {
      const a=w.line[i-1],b=w.line[i],hit=cross(pos(-R),pos(R),[a.x,a.y],[b.x,b.y]);if(!hit) continue;
      const t=hit[0]*2*R-R,top=a.top+(b.top-a.top)*hit[1],foot=a.bottom+(b.bottom-a.bottom)*hit[1];if(top-foot<.3) continue;
      svg+=`<rect x="${(+X(t)-3).toFixed(1)}" y="${Y(top)}" width="6" height="${((top-foot+w.depth)*px).toFixed(1)}" fill="${HUE[w.purpose]}" stroke="var(--ink)" stroke-width=".8"/><text x="${X(t)}" y="${+Y(top)-7}" text-anchor="middle">${(top-foot).toFixed(1)} m</text>`;
    }
    return `<h3>${'ABC'[n]} · ${q.why}</h3><svg class="cut" viewBox="0 0 720 ${hh.toFixed(0)}" role="img" aria-label="Cross-section ${'ABC'[n]}">${svg}</svg>`;
  }).join('');
  // Before and after, measured the same way.
  const b=new Float32Array(N.length);for(let y=0;y<ny;y++) for(let x=0;x<nx;x++) b[y*nx+x]=before.at(x,y);
  let dug=0,put=0;for(let k=0;k<N.length;k++) {const d=b[k]-N[k];if(d>0) put+=d;else dug-=d;}
  const q=account(P),n=v=>Math.round(v).toLocaleString('en-GB'),bar=barriers([...F.public.walls,...F.walls],nx,ny);
  const rows=[['Plots',old.lots.length,P.lots.length],['Bank too steep to stand, m²',n(loose(b,N,nx,ny)),n(loose(F.Z,N,nx,ny,bar))],['Earth dug, m³',n(dug),n(q.cut)],['Earth filled, m³',n(put),n(q.fill)],
    ['Walls','none',q.walls+', '+n(q.length)+' m long'],['Tallest wall','–',q.tallest.toFixed(1)+' m'],['Plots left unbuilt as too costly','–',q.withheld]];
  const table='<table><thead><tr><th></th><th>Before</th><th>After</th></tr></thead><tbody>'+rows.map(r=>'<tr><th>'+r[0]+'</th><td>'+r[1]+'</td><td>'+r[2]+'</td></tr>').join('')+'</tbody></table>';
  console.log(s.id,rows.map(r=>r.join(' | ')).join('\n  '),'\n  walls drawn',data.length,'sections',picks.map(p=>p.why+' '+p.h.toFixed(1)).join(', '),'conflicts',F.conflicts.length);
  return {s,files,data,cuts,table,layers:{lots:roads+lots+held,heat,walls:faces+'<g class="t">'+labels+'</g>',marks},doc:paper(g,P,{box:s.box,id:s.id,label:s.name+' as a document'})};
}
const sheets=[];for(const s of SITES) sheets.push(await sheet(s));
const jobs=sheets.flatMap((q,i)=>Object.entries(q.files).map(([k,src])=>({i,k,src,w:k==='bridge'?980:W,h:k==='bridge'?460:H,q:.8}))),packed=await shrink(jobs);
const img=(i,k)=>packed[jobs.findIndex(j=>j.i===i && j.k===k)];
const VIEWS=[['ground','Existing ground'],['before','Before'],['after','After'],['public','Public works only'],['doc','Document'],['bridge','Bridge']];
const NOTE={ground:'The hill as surveyed.',before:'Old grading. Pale patches are cliffs with nothing holding them.',after:'Walls hold what a bank cannot. Purple walls wait for their buildings. Red plots are left unbuilt. Select a wall to inspect it.',
  public:'What the town itself builds, before any private plot is touched.',doc:'The same plan as a flat drawing.',bridge:'The crossing, with its abutments and wing walls.'};
const body=sheets.map((q,i)=>`<section data-s="${i}"${i?' hidden':''}>
<div class="stage"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${q.s.name} plan over the land">${['ground','before','after','public'].map(k=>`<image data-v="${k}" width="${W}" height="${H}" href="${img(i,k)}"${k==='after'?'':' style="display:none"'}/>`).join('')}
<g data-l="heat" style="display:none">${q.layers.heat}</g><g data-l="lots" stroke-linejoin="round">${q.layers.lots}</g><g data-l="walls" stroke-linejoin="round" stroke-linecap="round">${q.layers.walls}</g><g data-l="marks">${q.layers.marks}</g></svg></div>
<div class="doc" hidden>${q.doc}</div>${q.files.bridge?`<img class="bridge" hidden alt="Bridge with abutments" src="${img(i,'bridge')}">`:''}
<p class="note" aria-live="polite"></p>${q.table}<div class="key"><span><i style="border-color:currentColor;border-style:dashed"></i>existing</span><span><i style="border-color:#d6452b"></i>before</span><span><i style="border-color:currentColor"></i>after</span><span><i style="border-color:#2fa392;border-width:4px"></i>street</span><span><i style="border-color:#8d6bd1;border-width:4px"></i>building ground</span></div>${q.cuts}</section>`).join('');
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>:root{--ink:var(--foreground,#262a26);--earth:#a98d6466}body{margin:0;font:14px/1.45 var(--font-sans,system-ui);color:var(--ink)}
nav{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}button{font:inherit;font-size:13px;padding:5px 11px;border-radius:6px;cursor:pointer;color:inherit;background:transparent;border:1px solid var(--border,#aaa)}
button[aria-pressed=true]{background:var(--primary,#186259);color:var(--primary-foreground,#fff)}button:disabled{opacity:.4}label{font-size:13px;display:inline-flex;gap:5px;align-items:center;margin-right:10px}
svg,.bridge{display:block;width:100%;border-radius:6px}.stage text{font:600 15px system-ui;fill:#fff;stroke:#222;stroke-width:3px;paint-order:stroke}.stage text.m{fill:#222;stroke:none;text-anchor:middle}
.w{cursor:pointer;outline:none}.w:hover path,.w:focus path,.w.on path{fill-opacity:.95;stroke-width:5}.w path:last-child{stroke-width:13!important}
.note{min-height:3em;margin:8px 0 12px;font-size:13.5px}[hidden]{display:none!important}table{border-collapse:collapse;width:100%;margin-bottom:16px;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:4px 8px;border-bottom:1px solid var(--border,#ccc)}th:first-child{text-align:left;font-weight:400}
h3{font-size:14px;margin:12px 0 2px}.cut text{font:600 12px system-ui;fill:var(--ink)}.key{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px}.key i{display:inline-block;width:18px;border-top:2px solid;vertical-align:middle;margin-right:5px}</style></head><body>
<nav id="sites">${sheets.map((q,i)=>`<button data-s="${i}">${q.s.name} · ${q.s.by}</button>`).join('')}</nav><nav id="views">${VIEWS.map(v=>`<button data-v="${v[0]}">${v[1]}</button>`).join('')}</nav>
<div id="layers"><label><input type="checkbox" data-l="lots" checked>Lots</label><label><input type="checkbox" data-l="walls" checked>Walls <span style="color:#d98a10">street</span> <span style="color:#a468d6">plot</span> <span style="color:#e2503f">bridge</span></label><label><input type="checkbox" data-l="heat">Cut <span style="color:#e8690b">■</span> and fill <span style="color:#2f8bff">■</span></label><label><input type="checkbox" data-l="marks" checked>Section lines</label></div>
${body}<script>const D=${JSON.stringify(sheets.map(q=>q.data))},NOTE=${JSON.stringify(NOTE)};let S=0,V='after';const $=(q,r=document)=>[...r.querySelectorAll(q)];
const flat=v=>v==='doc'||v==='bridge',bare=v=>v==='ground'||v==='before';
function show(){$('#sites button').forEach((b,i)=>b.setAttribute('aria-pressed',i===S));$('section').forEach((s,i)=>{s.hidden=i!==S;const br=s.querySelector('.bridge');
 if(i===S){$('#views [data-v=bridge]')[0].disabled=!br;if(!br&&V==='bridge')V='after';}
 s.querySelector('.stage').hidden=flat(V);s.querySelector('.doc').hidden=V!=='doc';if(br)br.hidden=V!=='bridge';$('image',s).forEach(m=>m.style.display=m.dataset.v===V?'':'none');
 $('#layers input').forEach(c=>$('g[data-l='+c.dataset.l+']',s).forEach(l=>l.style.display=c.checked&&!bare(V)?'':'none'));$('.w.on',s).forEach(w=>w.classList.remove('on'));$('.w.plot',s).forEach(w=>w.style.display=V==='public'?'none':'');s.querySelector('.note').textContent=NOTE[V];});
 $('#views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===V));document.querySelector('#layers').style.visibility=flat(V)||bare(V)?'hidden':'';}
$('#sites button').forEach((b,i)=>b.onclick=()=>{S=i;show()});$('#views button').forEach(b=>b.onclick=()=>{V=b.dataset.v;show()});$('#layers input').forEach(c=>c.onchange=show);
$('section').forEach((s,i)=>$('.w',s).forEach(w=>{const f=()=>{$('.w.on',s).forEach(o=>o.classList.remove('on'));w.classList.add('on');const [a,b,h,l,t,o,r,x,k,c]=D[i][w.dataset.i];
 s.querySelector('.note').textContent=a+', '+b+'. '+h+' m at its tallest, '+l+' m long, '+t.toLowerCase()+(k?', step '+k:'')+'. Owned and maintained by the '+o+'. Reason: '+r+'. Relative cost '+c+'.'+(x?' Taller than the setting allows.':'')};w.onclick=f;w.onfocus=f;}));show();</script></body></html>`;
writeFileSync('out/world-plan.html',html);
console.log(Math.round(html.length/1024)+' KB');
