// Count actual changes of direction. Collinear T junctions are survey
// vertices but contribute no turn to a plot's outline.
export function corners(lot) {
  const p=lot.poly;
  return p.map((b,i)=>{
    const a=p[(i+p.length-1)%p.length], c=p[(i+1)%p.length];
    const u=b[0]-a[0],v=b[1]-a[1],x=c[0]-b[0],y=c[1]-b[1];
    const turn=Math.atan2(u*y-v*x,u*x+v*y)*180/Math.PI;
    return {point:b,turn};
  }).filter(v=>Math.abs(v.turn)>=3);
}
