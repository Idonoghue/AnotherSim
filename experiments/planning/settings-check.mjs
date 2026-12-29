import assert from 'node:assert/strict';
import {site} from './ground.mjs';
import {plan,resolve} from './plan.mjs';
import {audit} from './audit.mjs';
import {handover} from './handover.mjs';

const g=site('north');
const options={vector:true,town:{gully:12,block:100,pattern:'curvilinear'},player:{gully:0,first:'none',circle:false,streetReserve:18}};
const {values,sources}=resolve('falk',undefined,options);
assert.equal(sources.pattern,'town');
assert.equal(sources.block,'town');
assert.equal(values.gully,0);
assert.equal(sources.gully,'player');
assert.equal(sources.steep,'director');
assert.equal(sources.dense,'defaults');
assert.equal(resolve('falk','organic',options).values.pattern,'organic');
for(const h of ['falk','amsel','kettering']) {
  const P=plan(g,h,'grid',options);
  audit(P);
  assert(P.culvert);
  assert(!P.net.edges.some(e=>['trail','axis','climb','ring'].includes(e.tag)));
  assert(P.net.edges.some(e=>e.row===18 && e.w+2*e.walk<18));
  assert(P.settings.sources.first==='player');
  for(const lot of P.lots) {
    const data=handover(P,lot);
    assert.deepEqual(data.polygon,lot.poly);
    assert.equal(data.boundary.length,data.ground.length);
    assert(data.boundary.some(b=>b.access));
    assert(data.ground.every(Number.isFinite));
    assert.deepEqual(data.envelope.outer.polygon,data.polygon);
    assert.deepEqual(data.envelope.holes,data.holes);
  }
}
assert.throws(()=>plan(g,'kettering','grid',{player:{streetReserve:5}}),/exceeds/);
console.log('Overrides, sources and section fit passed.');
