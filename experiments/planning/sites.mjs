// Building ground. Each plot gets one floor level near its street. Buildings
// take up a little fall in their own foundations, so ground is only moved
// where the hill falls further than that across the building.
import {Raster,dist,inPoly,nearest,clamp} from './geo.mjs';
import {section} from './sections.mjs';
import {barriers,flood} from './flood.mjs';
import {RATES,choose} from './techniques.mjs';
import {buildWalls,fine,survey as describe} from './earthworks.mjs';

// Where a building will probably stand inside its sizing rectangle.
// tol: how far the outside ground may fall below the floor, as a share of the
// `plinth` setting. Ground may also stand a little above it at the back.
const STAND={house:{v:2.5,depth:12,side:.8,tol:1},shops:{v:0,depth:15,side:0,tol:1},rowhouses:{v:1,depth:12,side:0,tol:1},
  flats:{v:0,depth:15,side:0,tol:1},school:{v:3,depth:26,side:2,tol:.6},industrial:{v:4,depth:34,side:2,tol:.25}};
const plotSize=l=>l.area??l.W*l.D;

function platform(l,H) {
  const s=STAND[l.kit]||STAND.house,c=Math.cos(l.a),n=Math.sin(l.a),side=Math.min(s.side,l.W*.1);
  const v0=s.v,v1=Math.min(l.D-.3,s.v+s.depth),u0=side,u1=l.W-side,at=(u,v)=>[l.x+c*u-n*v,l.y+n*u+c*v];
  return {u0,u1,v0,v1,at,tol:s.tol*H.plinth,bury:l.kit==='industrial'?0:H.bury,out:[[-n*-1,-c],[c,n],[-n,c],[-c,-n]],
    inside:(x,y)=>{const dx=x-l.x,dy=y-l.y,u=c*dx+n*dy,v=c*dy-n*dx;return u>=u0-1e-6 && u<=u1+1e-6 && v>=v0-1e-6 && v<=v1+1e-6;}};
}

// The way in. Any clear frontage will do. Otherwise steps through a low wall.
function entrance(l,P,W,tops) {
  const {edges,vertices}=P.map;let best=null,total=0,clear=0;
  for(const f of l.frontage) {
    const e=edges[Math.abs(f.ref)-1],a=vertices[e.a],b=vertices[e.b],L=dist(a,b),n=Math.max(1,Math.ceil(L));
    for(let i=0;i<n;i++) {
      const t=(i+.5)/n,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      let wall=0,by=null;
      for(const w of tops) if(p[0]>w.box[0]-2.5 && p[0]<w.box[2]+2.5 && p[1]>w.box[1]-2.5 && p[1]<w.box[3]+2.5) {
        const q=nearest(w.line,...p);
        if(q.d<2.2) {const h=w.high[q.i]+(w.high[q.i+1]-w.high[q.i])*q.t;if(h>wall) {wall=h;by=w;}}
      }
      total+=L/n;if(wall<.6) clear+=L/n;
      const street=W.form[Math.round(p[1])*W.nx+Math.round(p[0])],m=[l.x+Math.cos(l.a)*l.W/2,l.y+Math.sin(l.a)*l.W/2];
      const score=wall*6+dist(p,m)*.1+(f.access==='foot'?2:0);
      if(!best || score<best.score) best={p,wall,by,score,access:f.access,street:f.street,ref:f.ref,level:street};
    }
  }
  if(!best) return null;
  // Level of the paving beside the door, not of any bank in front of it.
  const e=P.net.edges[best.street],q=W.L.E[best.street];
  if(e && q) {const near=nearest(q.p,...best.p);best.level=q.z[near.i]+(q.z[near.i+1]-q.z[near.i])*near.t;}
  else best.level=W.Z[Math.round(best.p[1])*W.nx+Math.round(best.p[0])];
  return {...best,clear,total};
}

function settle(l,H,G,door) {
  const F=platform(l,H),pts=[];
  for(let u=F.u0+.5;u<F.u1;u+=2) for(let v=F.v0+.5;v<F.v1;v+=2) pts.push(G.at(...F.at(u,v)));
  // Stations round the outside: front, right, back, left.
  const ring=[[F.u0,F.v0,F.u1,F.v0],[F.u1,F.v0,F.u1,F.v1],[F.u1,F.v1,F.u0,F.v1],[F.u0,F.v1,F.u0,F.v0]];
  const inside=p=>inPoly(l.poly,...p) && !l.holes?.some(h=>inPoly(h,...p)),stations=[];
  ring.forEach(([a,b,c,d],side)=>{
    const n=Math.max(2,Math.round(Math.hypot(c-a,d-b)/2)),out=F.out[side];
    for(let i=0;i<=n;i++) {
      const p=F.at(a+(c-a)*i/n,b+(d-b)*i/n),st={p,n:out,G:[],block:Infinity,allow:14,why:'the plot boundary',face:side};
      for(let k=0;k<=14;k++) {const q=[p[0]+out[0]*k,p[1]+out[1]*k];st.G.push(G.at(...q));if(st.block===Infinity && k && !inside(q)) st.block=k-.4;}
      if(i===0) {const o=F.out[(side+3)%4];st.corner=[o[0]+out[0],o[1]+out[1]];}
      stations.push(st);
    }
  });
  let best=null;const value=plotSize(l)*RATES.plotLand;
  const spec={...H,wallMax:H.lotWallMax,flush:.45,bankReach:14};
  for(let z=door.level-2;z<=door.level+H.doorRise+.01;z+=.25) {
    const lo=z-F.tol,hi=z+F.bury;let move=0,cost=0,walls=0,tall=0,sides=0;
    for(const g of pts) {if(g>hi) move+=(g-hi)*4*RATES.cut;else if(g<lo) move+=(lo-g)*4*RATES.fill;}
    for(const st of stations) {
      const c=section({...st,z:clamp(st.G[0],lo,hi)},spec);
      cost+=c.cost*2;if(st.face%2) sides+=c.cost*2;if(c.kind!=='bank' && c.kind!=='level') {if(!walls++) cost+=40;tall=Math.max(tall,c.kind==='terrace'?c.h:c.full);if(c.over) cost+=400;}
    }
    // Steps are cheap to build and tiresome for eighty years.
    const rise=Math.abs(z-door.level);
    cost+=move+14*Math.max(0,rise-.5)**2+(z<door.level-.3?30*(door.level-z):0);
    if(!best || cost<best.cost) best={z,cost,move,walls,tall,rise,sides};
  }
  const ok=best.cost<=value*H.siteWorth && best.tall<=H.lotWallMax*2+.1;
  // Worth keeping if a neighbour takes away one of its side walls.
  const hopeful=!ok && H.terraces && best.cost-best.sides*.5<=value*H.siteWorth && best.tall<=H.lotWallMax*2+.1;
  for(const st of stations) {st.z=clamp(st.G[0],best.z-F.tol,best.z+F.bury);st.cut=section(st,spec);st.mouth=false;}
  return {...best,F,ok,hopeful,value,stations,spec};
}

// Plots side by side on one street that need the same kind of wall behind them
// share it. One line, one step in the hill, and returns only at the two ends.
function rows(live,P,H,G) {
  if(!H.terraces) return [];
  const at=new Map(live.map((s,j)=>[s.l.id,j])),wants=s=>{
    const b=s.stations.filter(t=>t.face===2),n=s.stations.filter(t=>t.face && (t.force || t.cut.kind!=='bank' && t.cut.kind!=='level')).length;
    const lean=b.reduce((a,t)=>a+t.G[1]-t.z,0)/b.length;
    return {need:n>=2,sign:Math.sign(lean),lean:Math.abs(lean)};
  };
  const want=live.map(wants),next=live.map((s,j)=>{
    let best=-1,near=9;
    for(const id of s.l.neighbours) {
      const k=at.get(id);if(k==null) continue;
      const t=live[k],A=s.F.at(s.F.u1,s.F.v1),B=t.F.at(t.F.u0,t.F.v1),a=s.F.at(s.F.u1,s.F.v0),b=t.F.at(t.F.u0,t.F.v0),d=dist(A,B);
      if(s.door.street!==t.door.street || Math.cos(s.l.a-t.l.a)<.82 || d>=near || dist(a,b)>9 || want[j].sign!==want[k].sign) continue;
      // The shared yard may fall from one floor to the next, never drop.
      if(Math.abs(s.z-t.z)>.45*Math.max(1.6,Math.min(d,dist(a,b)))+.5) continue;
      const own=q=>inPoly(s.l.poly,...q)||inPoly(t.l.poly,...q);
      if([0,.25,.5,.75,1].some(f=>!own([A[0]+(B[0]-A[0])*f+s.F.out[2][0]*.3,A[1]+(B[1]-A[1])*f+s.F.out[2][1]*.3]) || !own([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]))) continue;
      best=k;near=d;
    }
    return best;
  });
  const has=new Set(next.filter(k=>k>=0)),used=new Set(),out=[];
  for(let j=0;j<live.length;j++) if(!has.has(j) && next[j]>=0) {
    const chain=[];for(let k=j;k>=0 && !used.has(k);k=next[k]) {chain.push(k);used.add(k);}
    // From one plot that needs a wall to the last, over those that nearly do.
    let run=[];const close=()=>{while(run.length && !want[run.at(-1)].need) run.pop();if(run.length>1 && run.filter(k=>want[k].need).length*2>=run.length) out.push(run);run=[];};
    for(const k of chain) {
      if(want[k].need) run.push(k);
      else if(run.length && want[k].lean>.35) run.push(k);
      else close();
    }
    close();
  }
  return out;
}
const as=(st,x)=>Object.assign(Object.create(st),x);
// The stations of a whole row, right end to left end, as one side.
function terrace(row,live,G,H) {
  const S=[],face=(s,f)=>s.stations.filter(t=>t.face===f);
  // One answer for the whole row: a wall if a bank would eat
  // the gardens, or if the row has to be walled at either end anyway.
  const backs=row.flatMap(k=>face(live[k],2)),eaten=Math.max(...row.map(k=>{const b=face(live[k],2);return b.reduce((a,t)=>a+Math.min(1,Math.min(t.cut.bank??0,14)/Math.min(t.block,14)),0)/b.length;}));
  const walled=t=>t.force || t.cut.kind!=='bank' && t.cut.kind!=='level';
  const force=eaten>H.gardenShare || backs.some(walled) || face(live[row[0]],3).some(walled) || face(live[row.at(-1)],1).some(walled);
  for(const [i,k] of row.toReversed().entries()) {
    const s=live[k],back=face(s,2);
    if(!i) S.push(...face(s,1).map(t=>as(t,{plot:k})));
    else {
      const a=S.at(-1),b=back[0],prev=a.plot,d=dist(a.p,b.p),n=Math.max(1,Math.round(d/2));
      for(let q=1;q<n;q++) {
        const t=q/n,m=[a.n[0]+(b.n[0]-a.n[0])*t,a.n[1]+(b.n[1]-a.n[1])*t],r=Math.hypot(...m),N=m.map(v=>v/r),p=[a.p[0]+(b.p[0]-a.p[0])*t,a.p[1]+(b.p[1]-a.p[1])*t];
        const st={p,n:N,G:Array.from({length:15},(_,k)=>G.at(p[0]+N[0]*k,p[1]+N[1]*k)),block:a.block,allow:14,why:a.why,z:a.z+(b.z-a.z)*t,plot:t<.5?prev:k,force};
        st.cut=section(st,live[k].spec);S.push(st);
      }
    }
    S.push(...back.map((t,q)=>as(t,{plot:k,force:force||t.force,corner:i||q?undefined:t.corner})));
    if(i===row.length-1) S.push(...face(s,3).map(t=>as(t,{plot:k})));
  }
  return {loop:false,sign:-1,row,stations:S};
}

export function siteWorks(g,H,P) {
  const W=P.net.works,G=new Raster(g.W,g.D,1),{nx,ny}=G;G.a.set(W.Z);
  const natural=fine(g),shapes=describe(W.walls,W.Z,nx,ny).filter(w=>w.line.length>1),withheld=[],plots=[];
  const tops=shapes.map(w=>({...w,box:w.line.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[1e9,1e9,-1e9,-1e9])}));
  for(const l of P.lots) {
    const door=entrance(l,P,W,tops);
    if(!door || door.clear<3 && (door.wall>H.stairMax || H.industrial)) {withheld.push([l,'no way in past the wall']);continue;}
    const s=settle(l,H,G,door);
    if(!s.ok && !s.hopeful) {withheld.push([l,s.cost>s.value*H.siteWorth?'levelling costs more than the plot is worth':'needs a wall that is too tall']);continue;}
    plots.push({l,door,...s});
  }
  // Whose ground is each square metre? Banks stop at the owner's line.
  const lotAt=new Int32Array(G.a.length).fill(-1);
  P.lots.forEach((l,i)=>{const X=l.poly.map(p=>p[0]),Y=l.poly.map(p=>p[1]);for(let y=Math.ceil(Math.min(...Y));y<=Math.max(...Y);y++) for(let x=Math.ceil(Math.min(...X));x<=Math.max(...X);x++) if(inPoly(l.poly,x,y) && !l.holes?.some(h=>inPoly(h,x,y))) lotAt[y*nx+x]=i;});
  const index=new Map(P.lots.map((l,i)=>[l,i]));
  let form,who,result,walls,cuts,live=plots,terraces=[];
  for(;;) {
    const joined=new Set(rows(live,P,H,G).flat()),out=live.filter((s,j)=>!s.ok && !joined.has(j));
    if(!out.length) break;
    for(const s of out) withheld.push([s.l,'levelling costs more than the plot is worth']);
    live=live.filter(s=>!out.includes(s));
  }
  for(let pass=0;pass<5;pass++) {
    form=W.form.slice();who=new Int32Array(form.length).fill(-1);
    for(const [j,s] of live.entries()) {
      const {l,F,z}=s,R=l.W+l.D;
      for(let y=Math.max(0,Math.floor(l.y-R));y<=Math.min(ny-1,l.y+R);y++) for(let x=Math.max(0,Math.floor(l.x-R));x<=Math.min(nx-1,l.x+R);x++) {
        const k=y*nx+x;
        if(form[k]===form[k] || !F.inside(x,y)) continue;
        form[k]=clamp(G.a[k],z-F.tol,z+F.bury);who[k]=j;
      }
    }
    terraces=rows(live,P,H,G);
    // Side yards inside a terrace are levelled from one floor to the next.
    for(const row of terraces) for(let i=1;i<row.length;i++) {
      const s=live[row[i-1]],t=live[row[i]],A=[s.F.at(s.F.u1,s.F.v0),s.F.at(s.F.u1,s.F.v1)],B=[t.F.at(t.F.u0,t.F.v0),t.F.at(t.F.u0,t.F.v1)],quad=[A[0],B[0],B[1],A[1]];
      const X=quad.map(p=>p[0]),Y=quad.map(p=>p[1]);
      for(let y=Math.ceil(Math.min(...Y));y<=Math.max(...Y);y++) for(let x=Math.ceil(Math.min(...X));x<=Math.max(...X);x++) {
        const k=y*nx+x;if(form[k]===form[k] || !inPoly(quad,x,y)) continue;
        const side=lotAt[k]===index.get(s.l)?row[i-1]:lotAt[k]===index.get(t.l)?row[i]:-1;if(side<0) continue;
        const a=nearest(A,x,y).d,b=nearest(B,x,y).d,f=a/(a+b||1),z=s.z+(t.z-s.z)*f,tol=s.F.tol+(t.F.tol-s.F.tol)*f;
        form[k]=clamp(G.a[k],z-tol,z+s.F.bury);who[k]=side;
      }
    }
    const joined=new Map();for(const row of terraces) row.forEach((k,i)=>joined.set(k,{first:i===0,last:i===row.length-1}));
    const sides=[...live.map((s,k)=>{
      const r=joined.get(k);
      return {loop:true,sign:-1,plots:[k],stations:r?s.stations.map(t=>t.face===0?t:as(t,{mouth:true})):s.stations};
    }),...terraces.map(row=>({...terrace(row,live,G,H),plots:row}))];
    const own=live.map(s=>index.get(s.l)),team=new Map();for(const row of terraces) {const set=new Set(row.map(k=>own[k]));row.forEach(k=>team.set(k,set));}
    walls=buildWalls(sides,H,side=>side.row?{purpose:'plot',lots:side.row.map(k=>live[k].l.id)}:{purpose:'plot',lot:live[side.plots[0]].l.id});
    for(const w of walls) {const side=sides[w.side];if(side.row) straighten(w,side,side.row.map(k=>live[k].l));fit(w,i=>side.stations[i],i=>live[side.stations[i].plot??side.plots[0]],side.row?.map(k=>live[k].l));}
    cuts=barriers([...W.walls,...walls],nx,ny);
    result=flood({G:G.a,form,nx,ny,cuts,cutSlope:H.cutSlope,fillSlope:H.fillSlope,keep:W.keep,
      may:(src,q)=>who[src]<0 || lotAt[q]<0?who[src]<0:lotAt[q]===own[who[src]] || team.has(who[src]) && team.get(who[src]).has(lotAt[q])});
    let forced=0;const bad=new Map();
    for(const t of result.trouble) {
      const j=who[t.src]>=0?who[t.src]:t.other!=null?who[t.other]:-1,at=who[t.src]>=0?t.src:t.other;
      if(j<0) continue;
      const m=[at%nx,(at/nx)|0];
      bad.set(j,Math.max(bad.get(j)||0,t.gap));
      for(const st of live[j].stations) if(!st.force && (st.cut.full||st.cut.h)>.3 && Math.abs(st.p[0]-m[0])<2.6 && Math.abs(st.p[1]-m[1])<2.6) {st.force=true;forced++;}
    }
    if(pass===3) {
      const drop=new Set([...bad].filter(([,gap])=>gap>.9).map(([j])=>j));
      if(drop.size) {for(const j of drop) withheld.push([live[j].l,'no room for its banks or walls']);live=live.filter((_,j)=>!drop.has(j));forced++;}
    }
    if(!forced) break;
  }
  withhold(P,withheld,lotAt);
  for(const s of live) {s.l.z=s.z;s.l.floor=s.z;s.l.door={at:s.door.p,level:s.door.level,rise:s.z-s.door.level,width:Math.min(s.door.clear,s.door.total),
    kind:s.door.clear>=3?'level':'steps',through:s.door.clear>=3?null:s.door.by&&W.walls.indexOf(W.walls.find(w=>w.line===s.door.by.source))};}
  // Places where no bank or wall fits. Reported, never hidden.
  const conflicts=[];
  for(const t of [...W.trouble,...result.trouble]) {
    if(t.gap<.35) continue;
    const x=t.q%nx,y=(t.q/nx)|0,c=conflicts.find(c=>c.kind===t.kind && dist(c.at,[x,y])<20);
    if(c) {c.nodes++;if(t.gap>c.step) {c.step=t.gap;c.at=[x,y];}} else conflicts.push({kind:t.kind,at:[x,y],step:t.gap,nodes:1});
  }
  for(const t of W.tight) conflicts.push({kind:t.under?'street under deck':'street grade',at:t.at.map(Math.round),step:t.grade,nodes:1});
  return {public:W,...result,conflicts,terraces:terraces.map(r=>r.map(k=>live[k].l.id)),form,who,walls,plots:live,lotAt:lotAt,withheld:withheld.map(([l,reason])=>({id:l.id,poly:l.poly,area:plotSize(l),reason})),nx,ny,natural:natural.a};
}
// Take the notches out of a shared wall by moving it outward, never in.
function straighten(w,side,lots) {
  const from=w.line.map(p=>p.slice()),inside=p=>lots.some(l=>inPoly(l.poly,...p));
  for(let k=0;k<60;k++) for(let i=1;i<w.line.length-1;i++) {
    const s=side.stations[w.ids[i]];if((s.face??2)!==2 || (side.stations[w.ids[i-1]].face??2)!==2 || (side.stations[w.ids[i+1]].face??2)!==2) continue;
    const a=w.line[i-1],p=w.line[i],b=w.line[i+1],t=dist(a,p)/(dist(a,p)+dist(p,b)||1),out=(a[0]+(b[0]-a[0])*t-p[0])*s.n[0]+(a[1]+(b[1]-a[1])*t-p[1])*s.n[1];
    if(out<.01) continue;
    const q=[p[0]+s.n[0]*out*.7,p[1]+s.n[1]*out*.7];
    if(dist(q,from[i])<3 && inside([q[0]+s.n[0]*.5,q[1]+s.n[1]*.5])) w.line[i]=q;
  }
}
// Keep a plot's wall inside its own line. If there is no room at all the
// building's own foundation does the job.
function fit(w,station,plotOf,row) {
  w.line=w.line.map((p,i)=>{
    const st=station(w.ids[i]),s=plotOf(w.ids[i]),l=s.l,edge=[...l.poly,l.poly[0]];
    // Partners may build across the line between them.
    if(row?.some(l=>inPoly(l.poly,...p)) && row.some(l=>inPoly(l.poly,p[0]+st.n[0]*.45,p[1]+st.n[1]*.45))) return p;
    if(!inPoly(l.poly,st.p[0]+st.n[0]*.15,st.p[1]+st.n[1]*.15)) {
      w.party=true;
      const c=s.F.at((s.F.u0+s.F.u1)/2,(s.F.v0+s.F.v1)/2);
      for(let t=.1;t<3;t+=.1) {const q=[st.p[0]+(c[0]-st.p[0])*t/dist(c,st.p),st.p[1]+(c[1]-st.p[1])*t/dist(c,st.p)];if(inPoly(l.poly,...q) && nearest(edge,...q).d>.06) return q;}
      return st.p;
    }
    const room=nearest(edge,...p);
    if(inPoly(l.poly,...p) && room.d>=.45) return p;
    const back=[st.p[0]+st.n[0]*.12,st.p[1]+st.n[1]*.12],d=dist(p,back)||1;
    for(let t=.1;t<=1;t+=.1) {const q=[p[0]+(back[0]-p[0])*t,p[1]+(back[1]-p[1])*t];if(inPoly(l.poly,...q) && nearest(edge,...q).d>=.45) return q;}
    w.party=true;return inPoly(l.poly,...back)?back:st.p;
  });
  for(let i=w.line.length-1;i>0 && w.line.length>2;i--) if(dist(w.line[i],w.line[i-1])<.05) for(const list of [w.line,w.cap,w.ids]) list.splice(i,1);
}
function withhold(P,list) {
  if(!list.length) return;
  const out=new Set(list.map(([l])=>l)),ids=new Set(list.map(([l])=>l.id));
  for(const l of out) {
    const f=P.map.faces[l.face];f.kind='open';f.withheld=true;delete f.id;
    if(P.R) {const X=l.poly.map(p=>p[0]),Y=l.poly.map(p=>p[1]);for(let y=Math.ceil(Math.min(...Y));y<=Math.max(...Y);y++) for(let x=Math.ceil(Math.min(...X));x<=Math.max(...X);x++) if(P.R.get(x,y)===2 && inPoly(l.poly,x,y)) P.R.a[P.R.i(x,y)]=0;}
  }
  P.lots=P.lots.filter(l=>!out.has(l));
  for(const l of P.lots) l.neighbours=l.neighbours.filter(id=>!ids.has(id));
}
