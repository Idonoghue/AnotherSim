// node works-settings.mjs. Who decides about ground and walls.
import assert from 'node:assert/strict';
import {site} from './ground.mjs';
import {plan,resolve} from './plan.mjs';
import {audit} from './audit.mjs';
import {contract,account} from './retaining.mjs';
import {TECHNIQUES,choose} from './techniques.mjs';

const base={protectedRoutes:true,streetSplines:true,earthworks:true},g=site('knoll');
const make=(player={},town={},hand='falk')=>{const P=plan(g,hand,'curvilinear',{vector:true,town,player:{...base,...player}});audit(P);return P;};
// Player over town over director over default.
const r=resolve('falk','grid',{town:{wallMax:2.5,maxGrade:.08},player:{wallMax:3}});
assert.deepEqual([r.values.wallMax,r.sources.wallMax,r.values.maxGrade,r.sources.maxGrade,r.sources.follow,r.sources.cutSlope],[3,'player',.08,'town','director','defaults']);
assert.throws(()=>resolve('falk','grid',{player:{steepest:.02}}),/earthworks/);
// Nobody is locked into their own preference.
assert.equal(make({maxGrade:.2,follow:.4}).settings.sources.maxGrade,'player');
const normal=make(),kinds=P=>new Set(contract(P).walls.map(w=>w.type));
// A material rule is obeyed by every wall it can hold.
for(const type of ['masonry','concrete']) assert.deepEqual([...kinds(make({},{wallTypes:[type]}))],[type]);
// Nothing is used before its time.
for(const w of contract(normal).walls) assert(TECHNIQUES[w.type].from<=1900,w.type+' in 1900');
assert(!choose(3,{year:1905,allowed:['reinforced']}));
// Reaching further with banks means less wall. Refusing to give up streets keeps them.
const long=P=>account(P).length,roomy=make({bankReach:12}),keep=make({streetWorth:Infinity});
assert(long(roomy)<long(normal),'wider banks should save wall');
assert.equal(keep.net.works.dropped.length+keep.net.works.shortened.length,0);
// Building everything whatever it costs leaves fewer empty plots.
const all=make({siteWorth:10});
assert(all.works.withheld.length<normal.works.withheld.length);
// Switched off, there is no trace of any of this.
const off=plan(g,'falk','curvilinear',{vector:true});
assert(!off.works && !off.net.works && contract.length===1);
console.log('Settings passed.',{wall:Math.round(long(normal)),withWiderBanks:Math.round(long(roomy)),unbuilt:normal.works.withheld.length,unbuiltAtAnyCost:all.works.withheld.length});
