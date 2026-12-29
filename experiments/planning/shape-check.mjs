// node shape-check.mjs north knoll meadow r1 r2 r3
import assert from 'node:assert/strict';
import {site} from './ground.mjs';
import {plan,HANDS,PATTERNS} from './plan.mjs';
import {audit} from './audit.mjs';
import {handover} from './handover.mjs';
import {corners} from './parcel-shapes.mjs';
import {dist} from './geo.mjs';

const modes=[{}, {squareFronts:true}, {industrial:true}, {industrial:true,wholeBlock:true}];
const totals=modes.map(()=>({plans:0,lots:0,angles:0,square:0,complex:0,concave:0,hectare:0,largest:0}));
for(const id of process.argv.length>2 ? process.argv.slice(2) : ['meadow']) {
  const g=site(id);
  for(const h in HANDS) for(const p of PATTERNS) {
    let streets;
    for(const [k,player] of modes.entries()) {
      const P=plan(g,h,p,{vector:true,player});
      streets??=P.net.edges;
      assert.deepEqual(P.net.edges,streets);
      const a=audit(P), t=totals[k];
      t.plans++;t.angles+=a.hits;t.square+=a.square;
      if(player.industrial) assert.equal(P.homes,0);
      for(const l of P.lots) {
        if(l.kit==='school') continue;
        if(!player.industrial && l.kit!=='house') continue;
        const v=corners(l),data=handover(P,l);
        assert.deepEqual(data.polygon,l.poly);
        t.lots++;t.complex+=Number(v.length>=5);t.concave+=Number(v.some(q=>q.turn<0));
        t.hectare+=Number(l.area>=10000);
        t.largest=Math.max(t.largest,Math.round(l.area));
        if(player.industrial) {
          assert.equal(l.kit,'industrial');
          assert(l.area>=3000 && l.W>=35 && l.D>=40);
          if(player.wholeBlock) assert(!l.neighbours.length);
          let run=0, longest=0;
          for(const [i,b] of [...data.boundary,...data.boundary].entries()) {
            const n=l.poly.length;
            run=b.access==='street' && b.street===l.edge ? run+dist(l.poly[i%n],l.poly[(i+1)%n]) : 0;
            longest=Math.max(longest,run);
          }
          assert(longest>=12);
        }
      }
    }
  }
  console.log(id,JSON.stringify(totals));
}
assert(totals[1].concave>0 && totals[1].complex>0 && totals[3].hectare>0);
assert(totals[1].square/totals[1].angles>totals[0].square/totals[0].angles);
