// node works-check.mjs north knoll meadow r1 ... Independent checks on the
// finished ground. Reads only the surface, the wall records and the lots.
import assert from 'node:assert/strict';
import {site} from './ground.mjs';
import {plan,HANDS} from './plan.mjs';
import {audit} from './audit.mjs';
import {retaining,contract,account} from './retaining.mjs';
import {barriers,AROUND} from './flood.mjs';
import {fine,untouchable} from './earthworks.mjs';
import {drive} from './levels.mjs';
import {thickness} from './techniques.mjs';
import {cross,dist,inPoly,nearest,resample} from './geo.mjs';

const args=process.argv.slice(2),full=args.includes('--full'),sites=args.filter(a=>a[0]!=='-');
const base={protectedRoutes:true,streetSplines:true,earthworks:true};
const total={plans:0,walls:0,length:0,conflicts:0,nodes:0,warnings:0,failures:0,ms:[],keep:[]};
const short=id=>id.length>40?'plot '+id.split('/')[0]:id;
const inLot=(l,p)=>inPoly(l.poly,...p) && !l.holes?.some(h=>inPoly(h,...p));

function check(P,g) {
  const bad=[],warn=[],no=(ok,text)=>{if(!ok) bad.push(text);};
  const W=P.works,S=W.public,{nx,ny,Z}=W,N=fine(g).a,H=P.settings.values,walls=retaining(P);
  audit(P);
  // Geometry of every wall.
  for(const w of walls) {
    no(w.line.length>1 && w.length>0,'empty wall '+w.id);
    for(const [i,r] of w.line.entries()) {
      no(['x','y','top','bottom','s'].every(k=>Number.isFinite(r[k])),'not a number '+w.id);
      no(r.top>r.bottom,'top under bottom '+w.id);
      no(r.width>=.15 && r.width<=w.thickness.top+1e-6 && r.base>=r.width && r.base>=thickness(w.type,r.top-r.bottom)-1e-6,'thickness '+w.id);
      if(!i) continue;
      const q=w.line[i-1],d=dist([q.x,q.y],[r.x,r.y]);
      no(d>1e-4 && d<(w.purpose==='abutment'?14:9),'spacing '+d.toFixed(2)+' '+w.id);
      no(Math.abs(r.s-q.s-d)<1e-6,'distance along '+w.id);
      if(Math.abs((r.top-r.bottom)-(q.top-q.bottom))>1.5*d+1) warn.push('height jump '+w.id);
      for(let j=1;j<i-1;j++) {
        const a=w.line[j-1],b=w.line[j];
        if(w.closed && j===1 && i===w.line.length-1) continue;
        if(cross([q.x,q.y],[r.x,r.y],[a.x,a.y],[b.x,b.y])) {warn.push('wall crosses itself '+w.id);break;}
      }
    }
    if(w.over) warn.push('over the height limit '+w.height.toFixed(1)+' '+w.id);
  }
  no(new Set(walls.map(w=>w.id)).size===walls.length,'wall names repeat');
  // Steps in the ground need a wall or a reported conflict.
  const cuts=barriers([...S.walls,...W.walls],nx,ny),limit=Math.max(H.cutSlope,H.fillSlope),steep=[];
  for(let y=1;y<ny-1;y++) for(let x=1;x<nx-1;x++) {
    const k=y*nx+x;
    for(let d=0;d<4;d++) {
      const q=k+AROUND[d][1]*nx+AROUND[d][0],l=Math.hypot(...AROUND[d]);
      if(Math.abs(Z[k]-N[k])<.03 && Math.abs(Z[q]-N[q])<.03) continue;
      if(Math.abs(Z[k]-Z[q])<Math.max(limit*l,Math.abs(N[k]-N[q]))+.36 || cuts.has(k*8+d)) continue;
      // At the edge of a building its own foundation holds the ground.
      if((W.who[k]>=0 || W.who[q]>=0) && Math.abs(Z[k]-Z[q])<H.lotWallMax) continue;
      if(!W.conflicts.some(c=>dist(c.at,[x,y])<26)) steep.push([x,y,Math.abs(Z[k]-Z[q])]);
    }
  }
  no(!steep.length,steep.length+' unsupported steps, first '+steep[0]?.map(v=>+v.toFixed(1)));
  // Streets sit on the ground they were given.
  let float=0,where;
  for(const [i,q] of S.L.E.entries()) if(q.ids && q.e.cls!=='road') {
    const pts=q.p;
    pts.forEach((p,j)=>{
      if(j<2 || j>pts.length-3 || S.tight.some(t=>t.under && dist(t.at,p)<9)) return;
      const x=Math.floor(p[0]),y=Math.floor(p[1]),u=p[0]-x,v=p[1]-y,k=y*nx+x;
      const h=(Z[k]*(1-u)+Z[k+1]*u)*(1-v)+(Z[k+nx]*(1-u)+Z[k+nx+1]*u)*v;
      if(Math.abs(h-q.z[j])>float) {float=Math.abs(h-q.z[j]);where=[i,j,...p.map(Math.round)];}
    });
    for(let j=1;j<pts.length;j++) {const l=dist(pts[j-1],pts[j]);if(l>1) no(Math.abs(q.z[j]-q.z[j-1])/l<=H.steepest+.03 || S.tight.some(t=>t.edge===q.edge),'street '+i+' too steep '+(Math.abs(q.z[j]-q.z[j-1])/l).toFixed(2));}
  }
  no(float<.5,'street surface off by '+float.toFixed(2)+' at '+where);
  // Nothing crosses paving or a footway.
  const lanes=P.net.edges.filter(e=>drive(e) && !e.bridge),feet=[...P.net.edges.filter(e=>!drive(e)).map(e=>e.pts),...P.net.foot||[]];
  for(const w of walls) for(const [i,r] of w.line.entries()) {
    const p=[r.x,r.y];
    for(const e of lanes) if(Math.abs(e.pts[0][0]-p[0])<e.len+20) {
      const d=nearest(e.pts,...p).d-e.w/2;
      if(d<0 && w.purpose!=='abutment') {bad.push('wall in the carriageway '+w.id);break;}
      if(d<e.walk-.1 && w.purpose==='street') {warn.push('wall in the pavement '+w.id+' '+d.toFixed(1));break;}
    }
    if(i) for(const f of feet) for(let j=1;j<f.length;j++) {
      const q=w.line[i-1];
      const hit=r.top-r.bottom>.6 && q.top-q.bottom>.6 && cross([q.x,q.y],p,f[j-1],f[j]);
      if(!hit) continue;
      const o=w.openings.find(o=>dist(o.at,[q.x+(p[0]-q.x)*hit[0],q.y+(p[1]-q.y)*hit[0]])<2.1);
      if(o?.tooHigh) warn.push('footway steps too high '+w.id);else if(!o) bad.push('wall across a footway '+w.id);
    }
  }
  // Protected ground is exactly as it was surveyed.
  const keep=untouchable(g,H);let hurt=0;
  for(let y=0;y<ny;y++) for(let x=0;x<nx;x++) {const k=y*nx+x;if(Math.abs(Z[k]-N[k])>.02 && keep(x,y) && !(S.who[k]>=0)) hurt++;}
  no(!hurt,hurt+' protected nodes changed');
  for(const w of walls) if(w.line.some(r=>keep(r.x,r.y))) bad.push('wall on protected ground '+w.id);
  // Everybody's wall stands on their own land.
  const lots=new Map(P.lots.map(l=>[l.id,l])),box=P.lots.map(l=>[Math.min(...l.poly.map(p=>p[0])),Math.max(...l.poly.map(p=>p[0])),Math.min(...l.poly.map(p=>p[1])),Math.max(...l.poly.map(p=>p[1]))]);
  for(const w of walls) for(const r of w.line) {
    const p=[r.x,r.y];
    if(w.owner.kind==='plot') {if(!inLot(lots.get(w.owner.id),p)) {bad.push('plot wall outside its plot '+w.id);break;}}
    else if(w.owner.kind==='shared') {if(!w.owner.lots.some(id=>{const l=lots.get(id);return inLot(l,p) || nearest([...l.poly,l.poly[0]],...p).d<.01;})) {bad.push('shared wall off its plots '+w.id);break;}}
    else {const i=P.lots.findIndex((l,i)=>p[0]>box[i][0]&&p[0]<box[i][1]&&p[1]>box[i][2]&&p[1]<box[i][3]&&inLot(l,p)&&nearest([...l.poly,l.poly[0]],...p).d>.05);if(i>=0) {bad.push('public wall in '+short(P.lots[i].id)+' '+w.id);break;}}
  }
  for(let k=0;k<Z.length;k++) {const j=W.lotAt[k];if(j<0 || Math.abs(Z[k]-S.Z[k])<.05) continue;const s=W.plots[W.who[W.from[k]]];if(s && W.from[k]>=0 && W.who[k]<0 && !inPoly(s.l.poly,k%nx,(k/nx)|0) && !W.terraces.some(r=>r.includes(s.l.id) && r.some(id=>inPoly(lots.get(id).poly,k%nx,(k/nx)|0)))) {bad.push('bank from '+s.l.id+' on other land');break;}}
  // Every plot can be entered.
  for(const l of P.lots) {no(l.door,'no door '+l.id);if(l.door) no(l.door.kind==='level'?l.door.width>=2.99:l.door.through==null || walls.some(w=>w.openings.some(o=>o.lot===l.id)) || Math.abs(l.door.rise)<H.stairMax,'blocked '+l.id);}
  // The street meets the deck.
  for(const e of P.net.edges) if(e.bridge) for(const [id,z] of [[e.a,e.bridge.z0],[e.b,e.bridge.z1]]) {
    no(Math.abs(S.z[id]-z)<.03,'deck step '+(S.z[id]-z).toFixed(2));
    for(const q of S.L.E) if(q.ids && [q.e.a,q.e.b].includes(id)) {
      const list=q.e.a===id?q.z:q.z.toReversed(),pts=q.e.a===id?q.p:q.p.toReversed();let s=0;
      for(let j=1;j<list.length && s<40;j++) {const l=dist(pts[j-1],pts[j]);s+=l;if(l>1) no(Math.abs(list[j]-list[j-1])/l<=H.approachGrade+.025 || S.tight.some(t=>t.edge===q.edge),'approach too steep '+(Math.abs(list[j]-list[j-1])/l).toFixed(3));}
    }
  }
  const c=contract(P);
  assert.deepEqual(JSON.parse(JSON.stringify(c)),c);
  const q=account(P);
  no(Object.values(q).every(Number.isFinite),'quantities');
  return {bad:[...new Set(bad)],warn,walls,q};
}

for(const id of sites) {
  const g=site(id);
  for(const h in HANDS) for(const p of full?['grid','curvilinear','organic','dendritic','superblock']:['grid','curvilinear','organic']) {
    const name=[id,h,p].join(' ');
    try {
      const options={vector:true,player:{...base,reserves:[{center:[330,257],radius:23}]}};
      const t=performance.now(),P=plan(g,h,p,options),ms=performance.now()-t,r=check(P,g);
      // Same input, same drawing. Then a small change to one corner.
      const A=plan(g,h,p,options),plain=Q=>JSON.stringify([contract(Q),Q.lots.map(l=>[l.id,l.z])]);
      if(plain(A)!==plain(P)) r.bad.push('not repeatable');
      const area=structuredClone(P.area);area.at(-1)[0]+=6;area.at(-1)[1]+=6;
      const B=A.recut(area,{image:false}),ids=new Set(contract(B).walls.map(w=>w.id)),keep=r.walls.length?r.walls.filter(w=>ids.has(w.id)).length/r.walls.length:1;
      audit(B);
      total.plans++;total.walls+=r.walls.length;total.length+=r.q.length;total.conflicts+=P.works.conflicts.length;total.nodes+=P.works.conflicts.reduce((s,c)=>s+c.nodes,0);
      total.ms.push(ms);total.keep.push(keep);total.warnings+=r.warn.length;total.failures+=r.bad.length;
      const kinds={};for(const w of r.warn) {const k=w.replace(/ [\d.]* ?\S+:.*/,'');kinds[k]=(kinds[k]||0)+1;}
      console.log(r.bad.length?'FAIL':'ok  ',name,Math.round(ms)+'ms',P.lots.length+' lots',r.walls.length+' walls','kept '+Math.round(keep*100)+'%',
        P.works.conflicts.map(c=>c.kind+' '+c.at+' '+c.step.toFixed(1)).join('; '),JSON.stringify(kinds));
      for(const b of r.bad.slice(0,6)) console.log('      ',b);
    } catch(e) {total.failures++;console.log('FAIL',name,e.stack.split('\n').slice(0,4).join(' '));}
  }
}
const ms=total.ms.sort((a,b)=>a-b);
console.log(JSON.stringify({...total,length:Math.round(total.length),ms:[ms[0],ms[ms.length>>1],ms.at(-1)].map(Math.round),keep:+Math.min(...total.keep).toFixed(2)}));
if(total.failures) process.exitCode=1;
