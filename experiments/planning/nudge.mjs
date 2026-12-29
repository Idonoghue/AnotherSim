import {site} from './ground.mjs';
import {HANDS,PATTERNS,plan} from './plan.mjs';
import {audit} from './audit.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const results=[];
for(const id of ['north','knoll','meadow']) {
  const g=site(id);
  const area=structuredClone(g.area);
  area.at(-1)[0]+=6;area.at(-1)[1]+=6;
  for(const h in HANDS) for(const p of PATTERNS) {
    const A=plan(g,h,p,{vector:true});
    const t=performance.now(),B=A.recut(area,{image:false}),ms=Math.round(performance.now()-t);
    audit(B);
    const C=A.recut(area,{fresh:true,image:false});
    assert.deepEqual(B.map,C.map);
    assert.deepEqual(B.lots,C.lots);
    const ids=new Set(B.lots.map(l=>l.id)),same=A.lots.filter(l=>ids.has(l.id)).length;
    results.push({id,h,p,ms,total:A.lots.length,same,...B.stats});
    console.log(id,h,p,ms,same+'/'+A.lots.length,B.stats);
  }
}
fs.writeFileSync('out/nudge.json',JSON.stringify(results,null,2));
