// Data for a building kit. Indices into streets and paths are local to this
// revision of the plan. Coordinates and ground heights are in metres.
import {span,angle,length} from './arcs.mjs';
import {retaining} from './retaining.mjs';
const drawn=new WeakMap();
const walls=P=>{if(!drawn.has(P)) drawn.set(P,retaining(P));return drawn.get(P);};
// What the ground asks of a building: its floor, its way in, and any wall it
// owns or must not undermine. Wall geometry is in contract().
function works(P,lot) {
  if(!P.works) return [];
  const plot=P.works.plots.find(q=>q.l.id===lot.id),list=[];
  if(plot) list.push({kind:'floor',level:plot.z,below:plot.F.tol,above:plot.F.bury,
    pad:[[plot.F.u0,plot.F.v0],[plot.F.u1,plot.F.v0],[plot.F.u1,plot.F.v1],[plot.F.u0,plot.F.v1]].map(q=>plot.F.at(...q))});
  if(lot.door) list.push({kind:'entrance',type:lot.door.kind,at:lot.door.at.slice(),street:lot.door.level,rise:lot.door.rise});
  const streets=new Set(lot.frontage.map(f=>f.street));
  for(const w of walls(P)) {
    if(w.owner.lots?.includes(lot.id)) {const s=w.shares.filter(s=>s.lot===lot.id);list.push({kind:'wall',id:w.id,duty:'shared',from:s[0]?.from??null,to:s.at(-1)?.to??null});}
    else if(w.owner.id===lot.id) list.push({kind:'wall',id:w.id,duty:w.foundation?'foundation':'owner'});
    else if(w.purpose==='street' && streets.has(w.adjoins.street) && w.line.some(r=>nearest([...lot.poly,lot.poly[0]],r.x,r.y).d<w.clearance.behind)) list.push({kind:'wall',id:w.id,duty:'keep clear',clear:w.clearance.behind});
  }
  return list;
}
import {nearest} from './geo.mjs';
export function handover(P,lot) {
  const {faces,edges,vertices}=P.map;
  const face=faces[lot.face];
  if(face.id!==lot.id) throw Error('Lot belongs to a different drawing');
  const front=new Map(lot.frontage.map(f=>[f.ref,f]));
  const describe=ref=>{
    const e=edges[Math.abs(ref)-1], f=front.get(ref);
    const h=span(P.map,ref);
    const neighbour=faces[ref>0?e.right:e.left];
    const street=f && f.street>=0?P.net.edges[f.street]:null;
    return {
      ref,length:length(h),arc:h.arc?{center:h.arc.slice(),sweep:angle(h.a,h.b,h.arc)}:null,
      bezier:h.bezier?.map(p=>p.slice())??null,
      adjacent:neighbour?.kind??'outside',neighbour:neighbour?.id??null,
      access:f?.access??null,street:street?f.street:null,
      footpath:f?.street<0?-1-f.street:null,
      reserve:street?.row??null,section:street?.section?structuredClone(street.section):null
    };
  };
  const [outer,...holes]=face.rings.map((refs,i)=>({
    polygon:refs.map(ref=>vertices[edges[Math.abs(ref)-1][ref>0?'a':'b']].slice()),
    boundary:refs.map(describe),ground:(i?lot.holeHeights[i-1]:lot.heights).slice()
  }));
  return {version:3,id:lot.id,area:face.area,...outer,holes,corner:lot.corner,
    neighbours:lot.neighbours.slice(),envelope:structuredClone({outer,holes}),codes:[],works:works(P,lot)};
}
