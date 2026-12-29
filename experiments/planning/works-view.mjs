// Draw the engineered ground: a terrain mesh split along every wall, and a
// plain solid for each wall. The structural kits will replace the solids.
import {Scene} from '../buildings/core.mjs';
import {srgb} from '../buildings/shade.mjs';
import {cross} from './geo.mjs';

// A cell crossed by a wall becomes two pieces. Each takes its heights from
// its own side, so the ground really stops at the wall instead of ramping.
export function splitSheet(land,Z,walls) {
  const {nx,ny,a}=Z,cells=new Map(),v=(x,y)=>a[y*nx+x];
  for(const w of walls) {
    const L=w.line.map(r=>[r.x,r.y]);
    for(let i=1;i<L.length;i++) {
      const p=L[i-1],q=L[i];
      for(let y=Math.max(0,Math.floor(Math.min(p[1],q[1])));y<=Math.min(ny-2,Math.max(p[1],q[1]));y++) for(let x=Math.max(0,Math.floor(Math.min(p[0],q[0])));x<=Math.min(nx-2,Math.max(p[0],q[0]));x++) {
        const box=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]],hits=[];
        for(let k=0;k<4;k++) {const h=cross(box[k],box[(k+1)%4],p,q);if(h) hits.push([k,h[0]]);}
        const key=y*nx+x;if(hits.length) {if(!cells.has(key)) cells.set(key,[]);cells.get(key).push(...hits);}
      }
    }
  }
  for(let y=0;y<ny-1;y++) for(let x=0;x<nx-1;x++) {
    const hits=cells.get(y*nx+x),box=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]],z=[v(x,y),v(x+1,y),v(x+1,y+1),v(x,y+1)];
    const e=hits && [...new Map(hits.sort((p,q)=>p[0]-q[0]||p[1]-q[1]).map(h=>[h[0],h])).values()];
    if(!e || e.length!==2) {land.quad(...box.map((p,i)=>[...p,z[i]]),0);continue;}
    const at=([k,t],side)=>[box[k][0]+(box[(k+1)%4][0]-box[k][0])*t,box[k][1]+(box[(k+1)%4][1]-box[k][1])*t,z[side]];
    for(const [A,B] of [[e[0],e[1]],[e[1],e[0]]]) {
      // From one crossing round the corners to the other.
      const ring=[at(A,(A[0]+1)%4)];
      for(let k=(A[0]+1)%4;;k=(k+1)%4) {ring.push([...box[k],z[k]]);if(k===B[0]) break;}
      ring.push(at(B,B[0]));
      for(let i=2;i<ring.length;i++) land.tri(ring[0],ring[i-1],ring[i],0);
    }
  }
}
const LOOKS={timber:['wood',0x6d5a44],drystone:['stone',0x9a9384],masonry:['stone',0xa39682],concrete:['conc',0xa9a69c],reinforced:['conc',0xb3b0a7],earth:['conc',0xa8a294]};
export function wallScene(walls) {
  const s=new Scene(),mats={},dark=s.material({type:'stone',c:srgb(0x8d8475),age:.4});
  for(const w of walls) {
    const [type,hex]=LOOKS[w.type],m=mats[w.type]??=s.material({type,c:srgb(hex),age:.35}),n=w.line.length;
    const sign=w.exposed==='left'?1:-1,rows=w.line.map((r,i)=>{
      const a=w.line[Math.max(0,i-1)],b=w.line[Math.min(n-1,i+1)],d=Math.hypot(b.x-a.x,b.y-a.y)||1;
      const u=i?Math.hypot(r.x-w.line[i-1].x,r.y-w.line[i-1].y)||1:d,v=i<n-1?Math.hypot(w.line[i+1].x-r.x,w.line[i+1].y-r.y)||1:d;
      const A=i?[r.x-w.line[i-1].x,r.y-w.line[i-1].y].map(q=>q/u):null,B=i<n-1?[w.line[i+1].x-r.x,w.line[i+1].y-r.y].map(q=>q/v):null;
      const p=A||B,q=B||A,k=Math.max(.35,1+p[0]*q[0]+p[1]*q[1]);
      const N=[-(p[1]+q[1])/k*sign,(p[0]+q[0])/k*sign],t=r.width/2,h=r.top-r.bottom,lip=Math.min(.07,t*.3),coping=Math.min(.16,r.width*.35);
      const top=r.top+(w.guard?.85:.16)*Math.min(1,h/.8),foot=r.bottom-.7,at=(o,z)=>[r.x+N[0]*o,r.y+N[1]*o,z];
      return {face:[at(t+h*.07,foot),at(t,top)],back:[at(-t,foot),at(-t,top)],cap:[at(t+lip,top),at(-t-lip,top),at(t+lip,top+coping),at(-t-lip,top+coping)]};
    });
    for(let i=1;i<n;i++) {
      const a=rows[i-1],b=rows[i];
      s.quad(a.face[0],b.face[0],b.face[1],a.face[1],m);s.quad(b.back[0],a.back[0],a.back[1],b.back[1],m);
      s.quad(a.cap[0],b.cap[0],b.cap[2],a.cap[2],dark);s.quad(a.cap[1],b.cap[1],b.cap[3],a.cap[3],dark);
      s.quad(a.cap[2],b.cap[2],b.cap[3],a.cap[3],dark);
    }
    for(const r of [rows[0],rows.at(-1)]) {s.quad(r.face[0],r.back[0],r.back[1],r.face[1],m);s.quad(r.cap[0],r.cap[1],r.cap[3],r.cap[2],dark);}
  }
  return s;
}
