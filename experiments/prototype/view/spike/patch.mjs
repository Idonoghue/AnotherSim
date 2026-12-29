import fs from 'node:fs';
const sub=(f,L)=>{let t=fs.readFileSync(f,'utf8');for(const [a,b,all] of L){const n=t.split(a).length-1;if(!n)throw Error(f+': '+a.slice(0,60));t=t.split(a).join(b);console.log(f,n);}fs.writeFileSync(f,t);};
// 1904: everything on the lots was built by then, no motor cars, no office blocks
sub('land.mjs',[["year: 1962, age: .22, built: era(l.id)","year: 1904, age: .3, built: 1878 + l.id * 37 % 26"],["year: 1962, age: .22, built: era(b.lot.id)","year: 1904, age: .3, built: 1878 + b.lot.id * 37 % 26"],
 ["cut(P, { centre: o.centre || [380, 300]","cut(P, { zone: (m, cls, r) => { const d = Math.hypot(m[0] - 380, m[1] - 200), q = r(); return cls === 'main' || cls === 'road' || d < 70 ? (q < .7 ? 'shops' : 'rowhouses') : d < 260 ? (q < .85 ? 'rowhouses' : 'house') : q < .35 ? 'rowhouses' : 'house'; }, centre: o.centre || [380, 300]"],
 ["if (rn() < .55) copies.push([car","if (false) copies.push([car"],["if (rn() < .42) on(i,","if (false) on(i,"],["if (!K_ && e.w > 5.5 && rn() <","if (false && rn() <"]]);
