// A small surveyed right of way on level ground. The roadway stays fixed
// as the two examples change where an exclusion is drawn.
import {divide} from './divide.mjs';
import {Raster} from './geo.mjs';
import {point} from './arcs.mjs';

export const south={a:[0,38],bezier:[[56,73],[113,3]],b:[180,38]};
export const north={a:[0,52],bezier:[[56,87],[113,17]],b:[180,52]};
export const pond=[[113,71],[111,82],[135,80],[139,75],[145,68],[165,87],[161,70],
  [157,53],[143,68],[134,65],[125,62],[115,60],[113,71]];
export function example(y=0,industrial=false) {
  const area=[[0,0],[180,0],[180,92],[0,92]];
  const g={anchor:[500,500],h:{at:()=>0},broad:{grad:()=>[0,0]},brookDist:{at:()=>Infinity}};
  const boundary=[south.a,...south.bezier,south.b,[180,42],[180,48],north.b,...north.bezier.toReversed(),north.a,
    [0,48],[0,42],south.a];
  const pts=Array.from({length:91},(_,i)=>{const [x,y]=point(south,i/90);return [x,y+7];});
  const net={edges:[{pts,cls:'street',row:14,boundary}]};
  const spline=pond.map(([x,v])=>[x,v+y]);
  const H={steep:1,squareFronts:true,industrial,wholeBlock:industrial,industrialArea:10000,
    reserves:industrial?[{spline}]:[]};
  const S=industrial?{name:'industrial',minArea:1000,minFront:12,sizes:[35],plotD:[26,26]}:
    {name:'house',minArea:120,width:()=>16,depth:[20,36,50],sizes:[12,10,8],plotD:[14,24]};
  const R=new Raster(180,92,1,Uint8Array);
  const result=divide(g,H,net,{area,circles:[]},[],null,S,S,()=>.5,R);
  return {area,net,...result,R,spline};
}
