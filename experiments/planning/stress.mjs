import {site} from './ground.mjs';
import {plan,PATTERNS,HANDS} from './plan.mjs';
import {audit} from './audit.mjs';
const results={plans:0,lots:0,errors:0,thin:0,min:1e6,angle:180,square:0,hits:0,residual:0};
const splines=process.argv.includes('--splines');
const curves=process.argv.includes('--curves') || splines;
for(const id of process.argv.slice(2).filter(q=>q!=='--curves' && q!=='--splines')) {
  const g=site(id);
  for(const h in HANDS) for(const p of PATTERNS) for(const dense of p==='superblock'?[false]:[false,true]) {
    results.plans++;
    try {
      const P=plan(g,h,p,{dense,vector:true,player:curves?{curves:true,splines,squareFronts:true,
        reserves:[{center:[332,247],radius:9},splines?{spline:[[260,365],[252,393],[281,354],[286,372],
          [300,346],[264,351],[260,365]]}:{center:[275,365],radius:13}]}:{}}), a=audit(P);
      results.lots+=P.lots.length;
      results.residual=Math.max(results.residual,a.residual);
      results.min=Math.min(results.min,a.min);results.angle=Math.min(results.angle,a.angle);
      results.square+=a.square;results.hits+=a.hits;
      const coverage=P.lots.reduce((s,l)=>s+l.area,0)/P.map.faces.reduce((s,f)=>s+f.area,0);
      if(coverage<(p==='superblock'?.12:.22)) {results.thin++;console.log('thin',id,h,p,dense,coverage);}
    } catch(e) {results.errors++;console.log('failed',id,h,p,dense,e.stack.split('\n').slice(0,3).join(' '));}
  }
  console.log(id,JSON.stringify(results));
}
if(results.errors || results.thin) process.exitCode=1;
