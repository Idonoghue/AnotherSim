// Independent topology checks. No sampling grid or area allowance per lot.
import assert from 'node:assert/strict';
import { areaOf } from './lots.mjs';
import { dist, cross, nearest } from './geo.mjs';
import {angle,bounds,contains,intersections,length,owns,span,tangent} from './arcs.mjs';

import {cubic,velocity} from './cubic.mjs';

// Independent line integral, including circular sectors about their own centres.
function integral({a,b,arc:c,bezier}) {
  if(bezier) {
    // Three Gauss points integrate the polynomial x y' - y x' exactly.
    const h={a,b,bezier},d=Math.sqrt(.6)/2;
    function at(t) {
      const [x,y]=cubic(h,t),[u,v]=velocity(h,t);
      return x*v-y*u;
    }
    return (5*at(.5-d)+8*at(.5)+5*at(.5+d))/36;
  }
  if(!c) return (a[0]*b[1]-a[1]*b[0])/2;
  return (c[0]*(b[1]-a[1])-c[1]*(b[0]-a[0])+dist(a,c)**2*angle(a,b,c))/2;
}

export function audit(P) {
  const {vertices:V,edges:E,faces:F}=P.map, area=Math.abs(areaOf(P.area));
  const uses=new Int8Array(E.length), loop=[...P.area,P.area[0]];
  const path=ref=>V[E[Math.abs(ref)-1][ref>0?'a':'b']];
  let residual=-area,border=0,min=Infinity,angle=180,square=0,hits=0;
  for(const [i,f] of F.entries()) {
    let sum=0;
    for(const [k,r] of f.rings.entries()) {
      const signed=r.reduce((s,j)=>s+integral(span(P.map,j)),0);
      assert(k?signed<0:signed>0,'ring winding');
      if(k) assert(contains([f.rings[0].map(j=>span(P.map,j))],path(r[0])),'uncontained hole');
      sum+=signed;
      for(let j=0;j<r.length;j++) {
        const ref=r[j], index=Math.abs(ref)-1, e=E[index];
        assert.equal(ref>0?e.left:e.right,i);
        assert.equal(path(-ref),path(r[(j+1)%r.length]));
        uses[index]++;
      }
    }
    assert(sum>0 && Math.abs(sum-f.area)<1e-6,'face area');
    residual+=sum;
  }
  assert(Math.abs(residual)<1e-6,'site residual '+residual);
  const lines=E.map((e,i)=>{
    const a=V[e.a],b=V[e.b];
    assert(dist(a,b)>1e-8);
    assert.equal(uses[i],e.right===null?1:2);
    if(e.right===null) {
      for(const p of [a,b,[(a[0]+b[0])/2,(a[1]+b[1])/2]]) assert(nearest(loop,...p).d<1e-7,'unpaired interior edge');
      border+=dist(a,b);
    }
    const h={a,b,arc:e.arc,bezier:e.bezier};
    if(e.arc) assert(Math.abs(dist(a,e.arc)-dist(b,e.arc))<1e-6,'inconsistent radius');
    const {lo:x,hi:X,bottom:y,top:Y}=bounds(h);
    return {...h,x,X,y,Y};
  }).sort((a,b)=>a.x-b.x);
  assert(Math.abs(border-P.area.reduce((s,p,i)=>s+dist(p,loop[i+1]),0))<1e-6,'incomplete border');
  // A crossing, collinear overlap or an unsplit T violates planarity.
  function on(a,b,p) {
    return p!==a && p!==b && Math.abs((a[0]-p[0])*(b[1]-p[1])-(a[1]-p[1])*(b[0]-p[0]))<1e-9
      && (a[0]-p[0])*(b[0]-p[0])+(a[1]-p[1])*(b[1]-p[1])<=0;
  }
  for(let i=0;i<lines.length;i++) {
    const l=lines[i],{a,b}=l;
    for(let j=i+1;j<lines.length && lines[j].x<=l.X;j++) {
      const {a:c,b:d,y,Y}=lines[j];
      if(l.Y<y || Y<l.y) continue;
      if(l.arc || lines[j].arc || l.bezier || lines[j].bezier) {
        for(const p of intersections(l,lines[j])) {
          const shared=[a,b].some(q=>(q===c || q===d) && dist(q,p)<1e-6);
          assert(shared,'curved crossing '+[a,b,c,d,p]);
        }
        continue;
      }
      if(on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b) ||
        (a!==c && a!==d && b!==c && b!==d && cross(a,b,c,d))) throw Error('crossing '+[a,b,c,d]);
    }
  }
  assert.equal(new Set(P.lots.map(l=>l.id)).size,P.lots.length);
  for(const l of P.lots) {
    const face=F[l.face], access=new Set(l.frontage.map(f=>f.ref));
    assert(l.frontage.length && l.frontage.some(f=>f.access==='foot'||P.net.edges[f.street]),'no access');
    assert(face.rings.length===1+l.holes.length && face.area===l.area);
    const all=face.rings.flat().map(path);
    assert.equal(new Set(all).size,all.length,'pinched parcel');
    for(const r of face.rings) for(let j=0;j<r.length;j++) {
      const h=span(P.map,r[j]),k=span(P.map,r[(j+1)%r.length]);
      const [u,v]=tangent(h,h.b),[x,y]=tangent(k,k.a);
      const deg=180-Math.atan2(u*y-v*x,u*x+v*y)*180/Math.PI;
      min=Math.min(min,length(h)); angle=Math.min(angle,deg);
      if(access.has(r[j])!==access.has(r[(j+1)%r.length])) {
        hits++;if(Math.abs(deg-90)<=10) square++;
      }
    }
    if(l.kit==='school') continue;
    const cs=Math.cos(l.a),sn=Math.sin(l.a);
    const rect=[[.001,.001],[l.W-.001,.001],[l.W-.001,l.D-.001],[.001,l.D-.001]]
      .map(([u,v])=>[l.x+cs*u-sn*v,l.y+sn*u+cs*v]);
    for(const q of rect) assert(owns(P.map,face,q),'plot outside');
    for(const ref of face.rings.flat()) {
      const h=span(P.map,ref),dx=h.a[0]-l.x,dy=h.a[1]-l.y;
      const u=cs*dx+sn*dy,v=cs*dy-sn*dx;
      assert(!(u>.001 && u<l.W-.001 && v>.001 && v<l.D-.001),'boundary inside plot');
      for(let i=0;i<4;i++) assert(!intersections(h,{a:rect[i],b:rect[(i+1)%4]}).length,'plot crosses boundary');
    }
  }
  assert(min>=.499999 && angle>=29.999,'short or sharp '+min+' / '+angle);
  return {residual:Math.abs(residual),min,angle,square,hits};
}
