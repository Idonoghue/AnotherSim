// node spline-check.mjs
import assert from 'node:assert/strict';
import {point,length,intersections,span,owns,trim,ringArea,tangent} from './arcs.mjs';
import {parameter,splineRing} from './cubic.mjs';
import {example,north,south,pond} from './spline-example.mjs';
import {dist} from './geo.mjs';
import {handover} from './handover.mjs';
import {audit} from './audit.mjs';
import {site} from './ground.mjs';
import {plan} from './plan.mjs';

const close=(a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps,a+' != '+b);
const near=(p,q)=>close(dist(p,q),0);
// Parabola y=4x(1-x) in cubic form. Its height, area and length are known.
const arch={a:[0,0],b:[1,0],bezier:[[1/3,4/3],[2/3,4/3]]};
close(ringArea([arch,{a:arch.b,b:arch.a}]),-2/3);
close(length(arch),Math.sqrt(17)/2+Math.asinh(4)/8);
const line=y=>({a:[-1,y],b:[2,y]});
assert.equal(intersections(arch,line(.5)).length,2);
assert.equal(intersections(arch,line(1)).length,1);
assert.equal(intersections(arch,line(1.01)).length,0);
const quadrant={a:[1,.5],b:[.5,1],arc:[.5,.5]};
near(intersections(arch,quadrant)[0],[.5,1]);
near(intersections(arch,{...quadrant,b:[.5,0]})[0],[.5+Math.sqrt(3)/4,.25]);
const wave={a:[0,-.08],bezier:[[1/3,.14],[2/3,-.14]],b:[1,.08]};
const other={a:[0,.08],bezier:[[1/3,-.14],[2/3,.14]],b:[1,-.08]};
for(const h of [line(0),other]) {
  const hits=intersections(wave,h);
  assert.equal(hits.length,3);
  [.2,.5,.8].forEach((t,i)=>near(hits[i],[t,0]));
}
const reverse=trim(north,north.b,north.a);
near(point(reverse,.35),point(north,.65));
const bend=point(north,.34);
const first=trim(north,north.a,bend),last=trim(north,bend,north.b);
near(tangent(first,bend),tangent(last,bend));
close(length(first)+length(last),length(north));
assert.throws(()=>splineRing(pond.slice(0,-1)),/closed/);

const P=example(),yard=example(0,true),overlap=example(-27,true);
for(const drawing of [P,yard,overlap]) audit(drawing);
assert.deepEqual(P.map,example().map);
const road=P.map.faces.find(f=>f.kind==='street');
close(road.area,14*180);
assert(owns(P.map,road,[40,56]) && !owns(P.map,road,[40,42]));
assert.equal(P.R.get(40,56),1);
assert.equal(P.R.get(40,42),2);
let total=0;
for(const l of P.lots) {
  const data=handover(P,l);
  for(const b of data.boundary.filter(b=>b.access)) {
    const h=span(P.map,b.ref),k=span(P.map,-b.ref);
    assert(road.rings[0].includes(-b.ref));
    assert.deepEqual(b.bezier,k.bezier.toReversed());
    near(point(h,.23),point(k,.77));
    const base=[north,south].find(q=>dist(point(q,parameter(q,h.a)),h.a)<1e-7);
    const s=parameter(base,h.a),t=parameter(base,h.b);
    near(point(h,.23),point(base,s+.23*(t-s)));
    b.bezier[0][0]=-1;
    assert.notEqual(h.bezier[0][0],-1);
    total+=b.length;
  }
}
close(total,length(north)+length(south),1e-6);
const green=p=>p.map.faces.filter(f=>f.kind==='green').reduce((n,f)=>n+f.area,0);
const title=yard.lots.find(l=>l.holes.length);
assert(handover(yard,title).envelope.holes[0].boundary.some(h=>h.bezier));
close(green(yard),Math.abs(ringArea(splineRing(pond))));
close(green(yard),615.7);
close(green(overlap),327.99447925);
assert(!owns(yard.map,yard.map.faces[title.face],[132,70]));
const g=site('meadow');
const drawn=plan(g,'kettering','curvilinear',{vector:true,player:{splines:true,squareFronts:true,
  reserves:[{spline:pond.map(([x,y])=>[x+315,y+280])}]}});
audit(drawn);
assert.equal(drawn.settings.sources.splines,'player');
assert(drawn.lots.some(l=>l.frontage.some(f=>span(drawn.map,f.ref).bezier)));
const area=structuredClone(drawn.area);
area.at(-1)[0]+=6;
const reuse=drawn.recut(area),fresh=drawn.recut(area,{fresh:true});
audit(reuse);
assert.deepEqual(reuse.map,fresh.map);
assert.deepEqual(reuse.lots,fresh.lots);
console.log({lots:P.lots.length,total,pond:green(yard),overlap:green(overlap),reused:reuse.stats.reused});
