import { seal, start, month } from '../../../playthrough/books.mjs';
const rows=[]; let ms=0,n=0;
for (let k=0;k<12;k++){ const S=seal('probe'+k),B=start(S); for(let i=0;i<6;i++){B.t=0;month(B,S);} B.t=0;B.cash=14500;B.debt=30000;B.news=[];B.history=[];
 const t=performance.now(); let landMax=0,landMin=1e9,cashMin=1e9; for(let m=0;m<140;m++){month(B,S);n++; const L=B.land.market.price; landMax=Math.max(landMax,L); landMin=Math.min(landMin,L); cashMin=Math.min(cashMin,B.cash);} ms+=performance.now()-t;
 const h=B.history, a=h[0], z=h.at(-1), hands=x=>Object.values(x.hands).reduce((p,q)=>p+q,0), homes=x=>Object.values(x.homes).reduce((p,q)=>p+q,0);
 rows.push({seed:k,mill:S.mill,people0:a.all,people:z.all,homes0:homes(a),homes:homes(z),hands0:hands(a),hands:hands(z),jobsNeeded:Math.round(z.all*.42),cash:z.cash,cashMin:Math.round(cashMin),debt:z.debt,wage:z.wage,landRange:landMin.toFixed(0)+'-'+landMax.toFixed(0),closed:B.firms.filter(f=>!f.open).map(f=>f.id).join(), farmCash:Math.round(B.firms.filter(f=>f.kind=='farm').reduce((s,f)=>s+f.cash,0))}); }
console.table(rows); console.log('ms a month',(ms/n).toFixed(2));
