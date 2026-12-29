// The record a structural kit receives. Planning says where ground must be
// held, how high and why. It says nothing about stones, joints or copings.
import {dist,cross,lerp,inPoly} from './geo.mjs';
import {drive} from './levels.mjs';
import {survey} from './earthworks.mjs';
import {TECHNIQUES,thickness,topWidth,wallCost,choose} from './techniques.mjs';

// Which stretch of a shared wall stands on whose land.
function shares(line,lots) {
  const out=[];
  line.forEach(r=>{
    const l=lots.find(l=>inPoly(l.poly,r.x,r.y));if(!l) return;
    if(out.at(-1)?.lot!==l.id) {if(out.length) out.at(-1).to=r.s;out.push({lot:l.id,from:out.length?r.s:0,to:r.s});} else out.at(-1).to=r.s;
  });
  if(out.length) out.at(-1).to=line.at(-1).s;
  return out;
}
const near=(v,k=2)=>+v.toFixed(k);
export function retaining(P,which='all') {
  const W=P.works?.public||P.net.works;
  if(!W) return null;
  const S=which==='public' || !P.works?W:P.works,H=P.settings.values;
  const sources=[...W.walls,...(S===W?[]:S.walls)],{nx,ny}=W;
  const shapes=survey(sources,S.Z,nx,ny),walls=[],owner=new Map();
  sources.forEach((w,k)=>{
    const q=shapes[k];
    // Whichever side is lower over the whole wall shows its face.
    let bias=0;
    q.left.forEach((v,i)=>{if(Number.isFinite(v-q.right[i])) bias+=v-q.right[i];});
    const leftLow=bias<0,rows=w.line.map((p,i)=>({x:p[0],y:p[1],bottom:leftLow?q.left[i]:q.right[i],top:leftLow?q.right[i]:q.left[i]}));
    rows.forEach((r,i)=>{for(const key of ['bottom','top']) if(!Number.isFinite(r[key])) r[key]=rows.find(v=>Number.isFinite(v[key]))?.[key]??0;r.top=Math.max(r.top,r.bottom+.02);});
    // A step this low needs an edging, not a wall.
    let a=0,b=rows.length-1;const tall=r=>r.top-r.bottom;
    if(w.purpose!=='abutment' && !w.closed) {while(a<b-1 && tall(rows[a+1])<.3) a++;while(b>a+1 && tall(rows[b-1])<.3) b--;}
    const part=rows.slice(a,b+1),peak=Math.max(...part.map(tall));
    if(w.purpose!=='abutment' && peak<.45) return;
    let s=0,area=0;
    part.forEach((r,i)=>{if(i) {const d=dist([part[i-1].x,part[i-1].y],[r.x,r.y]);area+=d*(tall(r)+tall(part[i-1]))/2;s+=d;}r.s=s;});
    const year={year:H.year,allowed:H.wallTypes||undefined},t=TECHNIQUES[w.type],type=peak<=t.max?w.type:choose(peak,year)?.type||w.type,base=thickness(type,peak);
    // Each stretch is as thick as its own height needs, and never changes abruptly.
    const ease=(need,rate)=>part.map(r=>Math.max(...part.map((q,j)=>need[j]-rate*Math.abs(q.s-r.s))));
    const tops=ease(part.map(r=>topWidth(type,tall(r))),.04),feet=ease(part.map(r=>thickness(type,tall(r))),.25);
    part.forEach((r,i)=>{r.width=tops[i];r.base=Math.max(tops[i],feet[i]);});
    const cost=part.reduce((c,r,i)=>{if(!i) return c;const l=r.s-part[i-1].s,v=wallCost(type,Math.max(.4,(tall(r)+tall(part[i-1]))/2));return {build:c.build+l*v.build,upkeep:c.upkeep+l*v.upkeep};},{build:0,upkeep:0});
    const id=[w.purpose,...[part[0],part.at(-1)].flatMap(r=>[r.x.toFixed(1),r.y.toFixed(1)]),w.tier||0].join(':');
    owner.set(w,id);
    const shared=w.lots?.length>1,lot=w.lot??w.lots?.[0],street=w.purpose==='street' || w.purpose==='abutment',cut=w.purpose==='abutment'?false:w.up;
    walls.push({id,purpose:w.purpose,reason:w.reason,side:cut?'cut':'fill',line:part,closed:!!w.closed && a===0 && b===rows.length-1,exposed:leftLow?'left':'right',
      length:s,area,height:peak,type,thickness:{top:topWidth(type,peak),base},depth:Math.max(.4,.15*peak),batter:cut?.1:.08,
      owner:street?{kind:'administration'}:shared?{kind:'shared',lots:w.lots.slice()}:{kind:'plot',id:lot},maintains:street?'administration':shared?'shared':lot,
      shares:shared?shares(part,w.lots.map(id=>P.lots.find(l=>l.id===id))):null,
      adjoins:w.purpose==='plot'?shared?{buildings:w.lots.slice()}:{building:lot}:{street:w.edge,...(w.node!=null?{bridge:w.edge}:{})},
      foundation:!!w.party,guard:!cut && street && peak>1,tier:w.tiers>1?{index:w.tier,of:w.tiers}:null,
      ends:{start:w.meets?.start?w.meets.start:'taper',end:w.meets?.end?w.meets.end:'taper'},openings:[],clearance:{front:cut?.3:.5,behind:near(1.2*peak)},rear:!!w.rear,cost,saved:w.saved,over:peak>(street?H.wallMax:H.lotWallMax)*1.02,source:w});
  });
  for(const w of walls) for(const k of ['start','end']) if(typeof w.ends[k]==='object') w.ends[k]=owner.has(w.ends[k])?{meets:owner.get(w.ends[k])}:'taper';
  for(const l of P.lots||[]) if(l.door?.kind==='steps' && l.door.through!=null) {
    const w=walls.find(v=>v.source===W.walls[l.door.through]);
    if(w) w.openings.push({at:l.door.at.map(v=>near(v)),width:1.5,lot:l.id,kind:'steps'});
  }
  // A footway laid across a wall climbs it by steps.
  const paths=[...P.net.edges.filter(e=>!drive(e)).map(e=>e.pts),...P.net.foot||[]];
  for(const w of walls) if(w.purpose!=='abutment') for(const [path,f] of paths.entries()) for(let j=1;j<f.length;j++) for(let i=1;i<w.line.length;i++) {
    const a=w.line[i-1],b=w.line[i],hit=cross([a.x,a.y],[b.x,b.y],f[j-1],f[j]);
    if(!hit) continue;
    const t=hit[0],rise=lerp(a.top-a.bottom,b.top-b.bottom,t),at=[lerp(a.x,b.x,t),lerp(a.y,b.y,t)];
    if(rise>.3 && !w.openings.some(o=>dist(o.at,at)<2)) w.openings.push({at:at.map(v=>near(v)),width:1.5,path,kind:'steps',rise:near(rise),tooHigh:rise>H.stairMax});
  }
  return walls;
}
// Plain data, ready to send.
export function contract(P) {
  return {version:1,units:'m',axes:'+x east, +y north, heights on the site datum',year:P.settings.values.year,
    walls:retaining(P).map(({source,saved,over,...w})=>({...w,line:w.line.map(r=>({x:near(r.x,3),y:near(r.y,3),s:near(r.s),bottom:near(r.bottom),top:near(r.top),width:near(r.width),base:near(r.base)})),
      length:near(w.length),area:near(w.area),height:near(w.height),overLimit:over,cost:{build:near(w.cost.build),upkeep:near(w.cost.upkeep)}}))};
}

// Quantities. Volumes compare the finished surface with the survey, so they
// include every bank and platform and leave out the hidden footings.
export function account(P,which='all') {
  const W=P.works?.public||P.net.works,S=which==='public' || !P.works?W:P.works,g0=P.works.natural,R=P.settings.values.rates;
  let cut=0,fill=0,touched=0,banks=0,deep=0,high=0;
  for(let k=0;k<S.Z.length;k++) {
    const d=S.Z[k]-g0[k];
    if(d>0) fill+=d;else cut-=d;
    if(Math.abs(d)>.05) {touched++;if(S.form[k]!==S.form[k]) banks++;}
    deep=Math.max(deep,-d);high=Math.max(high,d);
  }
  const walls=retaining(P,which),usable=cut*.9,short=Math.max(0,fill-usable),spare=Math.max(0,cut-fill/.9);
  const sum=f=>walls.reduce((s,w)=>s+f(w),0);
  const earth=cut*1+fill*.8+short*2.2+spare*1.6,build=sum(w=>w.cost.build);
  return {cut,fill,imported:short,exported:spare,touched,banks,deep,high,
    walls:walls.length,length:sum(w=>w.length),area:sum(w=>w.area),tallest:Math.max(0,...walls.map(w=>w.height)),over:walls.filter(w=>w.over).length,
    earthCost:earth,wallCost:build,cost:earth+build,upkeep:sum(w=>w.cost.upkeep)+banks*.02,
    landSaved:sum(w=>w.saved||0),landLost:P.works.withheld.reduce((s,l)=>s+l.area,0),withheld:P.works.withheld.length};
}
