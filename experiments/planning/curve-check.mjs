// node curve-check.mjs   Exact controls plus generated integration cases.
import assert from 'node:assert/strict';
import {plan} from './plan.mjs';
import {site} from './ground.mjs';
import {audit} from './audit.mjs';
import {survey} from './survey.mjs';
import {handover} from './handover.mjs';
import {span,angle,point,owns,ringArea,intersections,length,tangent} from './arcs.mjs';
import {dist} from './geo.mjs';

const close=(a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps,a+' != '+b);
const arc={a:[10,0],b:[0,10],arc:[0,0]},mid=point(arc,.5);
close(length(arc),5*Math.PI);
close(ringArea([arc,{a:arc.b,b:arc.arc},{a:arc.arc,b:arc.a}]),25*Math.PI);
close(length({...arc,b:mid})+length({...arc,a:mid}),length(arc));
close(tangent(arc,mid)[0],-Math.SQRT1_2);
close(intersections(arc,{a:[0,6],b:[15,6]})[0][0],8);
close(intersections(arc,{a:[6,10],b:[-4,0],arc:[6,0]})[0][0],3);
assert.equal(intersections(arc,{a:[0,10],b:[10,10]}).length,1);

// Area closure alone would also pass if tracing lost both reserves at
// a common tangent. Check their ownership separately, including a corner.
const area=[[0,0],[100,0],[100,100],[0,100]];
for(const centres of [[[20,20],[40,20]],[[20,20],[20,40]],[[20,20],[32,36]],[[10,10]]]) {
  const reserves=centres.map(center=>({center,radius:10}));
  const blocks=survey({},{curves:true,reserves},{edges:[]},{area,circles:[]},[]);
  const netArea=b=>b.area+b.holes.reduce((s,r)=>s+ringArea(r),0);
  close(blocks.reduce((s,b)=>s+netArea(b),0),10000);
  close(blocks.filter(b=>b.kind==='green').reduce((s,b)=>s+netArea(b),0),centres.length*100*Math.PI);
}

const g=site('meadow');
const center=[450,350],radius=22,polygon=[[545,248],[578,248],[578,263],[554,278],[545,272]];
const reserves=[{center,radius},{polygon}];
const sample=(extra={})=>plan(g,'kettering','curvilinear',{vector:true,
  player:{curves:true,industrial:true,wholeBlock:true,block:175,sep:118,reserves,...extra}});
const before=sample({reserves:[]}), P=sample(), Q=sample({wholeBlock:false});
for(const drawing of [before,P,Q]) audit(drawing);
const old=before.lots.find(l=>owns(before.map,before.map.faces[l.face],center));
const lot=P.lots.find(l=>l.holes.length===2),face=P.map.faces[lot.face];
const net=old.area-Math.PI*radius*radius-783;
close(lot.area,net);
assert.equal(Q.lots.filter(l=>l.holes.length).length,2);
close(Q.lots.filter(l=>l.holes.length).reduce((s,l)=>s+l.area,0),net);
for(const p of [center,[560,260],[465.4,365.4]]) {
  assert(!owns(P.map,face,p));
  assert.equal(P.R.get(...p),3);
}
assert(owns(P.map,face,[466,366]));
assert.equal(P.R.get(466,366),2);
const kit=handover(P,lot);
assert.equal(kit.envelope.holes.length,2);
const circle=kit.envelope.holes.find(h=>h.boundary[0].arc);
close(circle.boundary.reduce((s,h)=>s+h.arc.sweep,0),-2*Math.PI);
close(circle.boundary.reduce((s,h)=>s+h.length,0),2*Math.PI*radius);
for(const r of [kit.envelope.outer,...kit.envelope.holes]) {
  assert.equal(r.ground.length,r.boundary.length);
  for(const b of r.boundary) if(b.arc) {
    const reverse=span(P.map,-b.ref);
    close(b.arc.sweep,-angle(reverse.a,reverse.b,reverse.arc));
  }
}
circle.boundary[0].arc.center[0]=0;
assert.deepEqual(span(P.map,circle.boundary[0].ref).arc,center);

// An exclusion entirely inside a previously accepted 35 × 40 m fit must
// invalidate that fit, even if all four of its corners are still on the lot.
const x=old.x+Math.cos(old.a)*17.5-Math.sin(old.a)*20;
const y=old.y+Math.sin(old.a)*17.5+Math.cos(old.a)*20;
const moved=sample({reserves:[{center:[x,y],radius:4}]});
audit(moved);
const revised=moved.lots.find(l=>l.holes.length);
assert(revised && dist([old.x,old.y],[revised.x,revised.y])>.1);

// A recut uses the same circles and rebinds the holes to the current map.
const edited=structuredClone(P.area);
edited.at(-1)[0]+=6;
const cached=P.recut(edited),fresh=P.recut(edited,{fresh:true});
audit(cached);
assert.deepEqual(cached.map,fresh.map);
assert.deepEqual(cached.lots,fresh.lots);
assert(cached.lots.some(l=>l.id===lot.id));
const D=plan(g,'kettering','dendritic',{vector:true,player:{curves:true,squareFronts:true}});
audit(D);
let fronts=0;
for(const l of D.lots) for(const {ref} of l.frontage) {
  const h=span(D.map,ref);
  if(!h.arc || !D.net.turns.some(([p])=>dist(p,h.arc)<1e-7)) continue;
  fronts++;close(dist(point(h,.5),h.arc),10);
}
assert(fronts>0);
console.log({outer:old.area,net,holes:lot.holes.length,fronts,reused:cached.stats.reused});
