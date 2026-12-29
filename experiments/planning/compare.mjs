// node compare.mjs [north knoll meadow]   Same streets and gross site.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { site } from './ground.mjs';
import { HANDS, PATTERNS, plan } from './plan.mjs';
import { audit } from './audit.mjs';
import { areaOf } from './lots.mjs';

function usage(P,g) {
  const {R}=P,n=new Array(8).fill(0);
  for(let j=0;j<R.ny;j+=2) for(let i=0;i<R.nx;i+=2) {
    let k=R.a[j*R.nx+i];
    if(k===5) continue;
    if(k===0 && Math.hypot(...g.broad.grad(i,j,12))>HANDS[P.hand].steep) k=7;
    n[k]+=4;
  }
  const T=n.reduce((a,b)=>a+b)-n[3]-n[7];
  return {homes:P.homes,gross:P.homes*1e4/areaOf(P.area),perHa:P.homes*1e4/T,left:n[0]*100/T,lots:n[2]*100/T,
    courts:n[6]*100/T,school:P.lots.filter(l=>l.kit==='school').length};
}
const sites=process.argv.length>2?process.argv.slice(2):['north','knoll','meadow'];
const rows=[];
for(const id of sites) {
  const g=site(id);
  for(const h in HANDS) for(const p of PATTERNS) {
    const cache={};
    function timed(vector,area) {
      const t=performance.now(), P=plan(g,h,p,{vector,area,cache});
      return [P,Math.round(performance.now()-t)];
    }
    const [A,old]=timed(false),[B,now]=timed(true);
    assert.deepEqual(A.net.edges,B.net.edges);
    audit(B);
    const C=plan(g,h,p,{vector:true});
    assert.deepEqual(B.map,C.map);
    assert.deepEqual(B.lots,C.lots);
    const area=g.area.map(q=>q.slice());
    area.at(-1)[0]+=6;area.at(-1)[1]+=6;
    const [D,moved]=timed(true,area);
    audit(D);
    const fresh=plan(g,h,p,{vector:true,area});
    assert.deepEqual(D.map,fresh.map);
    assert.deepEqual(D.lots,fresh.lots);
    const ids=new Set(D.lots.map(l=>l.id));
    const same=B.lots.filter(l=>ids.has(l.id)).length;
    const row={id,h,p,before:usage(A,g),after:usage(B,g),old,now,moved,same,total:B.lots.length,...D.stats};
    rows.push(row);
    console.log(id,h,p,A.homes,B.homes,now,moved,same+'/'+B.lots.length,D.stats);
  }
}
fs.writeFileSync('out/parcels.json',JSON.stringify(rows,null,2));
