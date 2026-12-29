// node works-baseline.mjs. How steep does the older blended grading leave the ground?
import {site} from './ground.mjs';import {plan,HANDS} from './plan.mjs';import {grade} from './world.mjs';
for(const id of ['north','knoll','meadow']) for(const h in HANDS) {
  const g=site(id),P=plan(g,h,'curvilinear',{vector:true,player:{protectedRoutes:true,streetSplines:true}});
  for(const [name,Q] of [['streets',{...P,lots:[]}],['with lots',P]]) {
    const {Z,moved}=grade(g,Q);let steep=0,worst=0;
    for(let j=0;j<Z.ny-1;j++) for(let i=0;i<Z.nx-1;i++) {
      const k=j*Z.nx+i,s=Math.hypot(Z.a[k+1]-Z.a[k],Z.a[k+Z.nx]-Z.a[k])/2,n=Math.hypot(g.h.a[k+1]-g.h.a[k],g.h.a[k+Z.nx]-g.h.a[k])/2;
      if(s>.7&&s>n+.05) {steep+=4;worst=Math.max(worst,s);}
    }
    console.log(id,h,name,'lots',P.lots.length,'m² steeper than 1:1.43:',steep,'worst',worst.toFixed(1),'moved',Math.round(moved));
  }
}
