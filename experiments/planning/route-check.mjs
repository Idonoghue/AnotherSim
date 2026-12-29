import assert from 'node:assert/strict';
import {plan,graph,HANDS,PATTERNS} from './plan.mjs';
import {site} from './ground.mjs';
import {audit} from './audit.mjs';
import {nearest,resample} from './geo.mjs';
import {length,owns} from './arcs.mjs';
import {clearance} from './routes.mjs';
import {grade} from './world.mjs';

const reserves=[{center:[330,257],radius:23},{polygon:[[193,155],[230,155],[230,178],[193,178]]}];
const space=clearance(reserves),player={protectedRoutes:true,streetSplines:true,reserves};
let plans=0,bridges=0,unserved=0,oneBank=0,smooth=0,lots=0,bypasses=0;
for(const id of ['north','knoll','meadow']) {
  const g=site(id);
  for(const h in HANDS) for(const pattern of PATTERNS) {
    const P=plan(g,h,pattern,{vector:true,player});
    audit(P);
    const {net}=P,report=net.routing,spans=net.edges.filter(e=>e.bridge);
    bypasses+=net.edges.filter(e=>e.detour).length;
    if(spans.length) {
      const {Z,profiles}=grade(g,{...P,lots:[]});
      const e=spans[0],b=e.bridge;
      assert(b.clearance>=1.999999 && b.grade<=.050001 && profiles.length);
      for(const {stations} of profiles) for(let k=1;k<stations.length;k++) {
        const [x,y,z,d]=stations[k],[X,Y,H,D]=stations[k-1];
        if(Math.max(d,D)<55) assert(Math.abs(z-H)<=.080001*Math.hypot(x-X,y-Y)+1e-6);
      }
      for(const p of resample(e.pts,1)) if(nearest(g.brook,...p).d<.6)
        assert(Math.abs(g.h.at(...p)-Z.at(...p))<.01);
    }
    const D=graph(net).from(net.edges.find(e=>e.cls==='road').a);
    assert(spans.length<=1);
    if(!report.needed) {oneBank++;assert(!spans.length);}
    else if(!spans.length) {
      assert(report.conflicts.some(c=>c.kind==='no clear bridge site'));
      console.log('unresolved',id,h,pattern);unserved++;
    }
    for(const [i,e] of net.edges.entries()) {
      assert(D[e.a]<1e9 && D[e.b]<1e9);
      if(e.cls==='road') continue;
      if(e.bridge) {
        assert(nearest(g.brook,...e.pts[0]).side!==nearest(g.brook,...e.pts[1]).side);
        assert(!P.lots.some(l=>l.frontage.some(f=>f.street===i)));
      }
      if(e.spans) {
        assert(Math.abs(e.len-e.spans.reduce((s,h)=>s+length(h),0))<1e-7);
        if(e.spans.some(s=>s.bezier)) smooth++;
      }
      for(const p of resample(e.pts,.75)) {
        assert(space(p)>e.row/2,'reserve '+[id,h,pattern,i,p]);
        if(!e.bridge) assert(nearest(g.brook,...p).d>P.settings.values.gully+e.row/2,'creek '+[id,h,pattern,i,p]);
      }
    }
    for(const p of [[330,257],[210,164]]) assert(P.map.faces.some(f=>f.kind==='green' && owns(P.map,f,p)));
    plans++;bridges+=spans.length;lots+=P.lots.length;
  }
  console.log({id,plans,lots,bridges,oneBank,unserved,smooth,bypasses});
}
assert.equal(bridges,30);
assert.equal(oneBank,15);
assert.equal(unserved,0);
assert(smooth>0);
assert(bypasses>0);

const g=site('north');
const blocked=plan(g,'amsel','curvilinear',{vector:true,player:{...player,bridgeMinHa:8,
  reserves:[{center:g.anchor,radius:14}]}});
audit(blocked);
assert(!blocked.net.edges.some(e=>e.bridge));
assert(blocked.net.routing.conflicts.some(c=>c.kind==='existing road'));
