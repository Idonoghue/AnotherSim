// node review.mjs   Same ground, same street graph, same scale on both sides.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {site} from './ground.mjs';
import {plan} from './plan.mjs';
import {paper} from './paper.mjs';
import {shot} from './shot.mjs';
import {audit} from './audit.mjs';

const views=[
  ['north','falk','curvilinear',225,222],
  ['knoll','amsel','organic',212,210],
  ['meadow','kettering','dendritic',264,190]
];
const rows=JSON.parse(fs.readFileSync('out/parcels.json'));
const pairs=[];
const caps=s=>s[0].toUpperCase()+s.slice(1);
for(const [id,h,p,x,y] of views) {
  const g=site(id), before=plan(g,h,p),after=plan(g,h,p,{vector:true});
  assert.deepEqual(before.net.edges,after.net.edges);
  audit(after);
  const pair=[before,after].map((P,i)=>{
    // A fine pen for both surveys. Leave the street detail at its normal weight.
    const svg=paper(g,P,{box:[x,y,x+125,y+85],id:id+i,label:g.name+' '+(i?'proposed':'previous')});
    return svg.replaceAll('stroke-width="0.5" stroke-opacity=".75"','stroke-width="0.29" stroke-opacity=".9"');
  });
  pairs.push({pair,caption:g.name+' · '+caps(h)+' · '+caps(p),before:before.homes,after:after.homes});
}
const plots=pairs.map(({pair,caption,before,after})=>
  '<section><header><strong>'+caption+'</strong><span>'+before+' → '+after+' homes on site</span></header><div class="pair">'+
  pair.map((svg,i)=>'<figure>'+svg+'<figcaption>'+(i?'Proposed':'Previous')+'</figcaption></figure>').join('')+'</div></section>').join('');
const css=`body{margin:0;color:var(--foreground,#2e302e);font:14px var(--font-sans,Arial,sans-serif)}section{margin:0 0 15px}
header{display:flex;align-items:baseline;justify-content:space-between;gap:5px;flex-wrap:wrap;margin-bottom:6px}
header span,small{font-size:12px;color:var(--muted-foreground,#747671)}figure{margin:0;position:relative;overflow:hidden;border-radius:5px}
figcaption{position:absolute;left:6px;top:6px;background:#302f28e8;color:white;font-size:11px;padding:4px 7px;border-radius:4px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:7px}svg{display:block;width:100%}
table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
th,td{text-align:right;padding:5px 0;border-bottom:1px solid var(--border,#d7d7d7)}
th:first-child,td:first-child{text-align:left}td:first-child{font-weight:600}
.track{position:relative;display:inline-block;height:9px;width:38%;background:var(--secondary,#deded9);margin:0 6px 0 0;border-radius:2px}
.track b{display:block;height:9px;background:var(--chart-2,#427761);border-radius:2px}
.track i{position:absolute;top:-2px;width:2px;height:13px;background:var(--foreground,#333)}
small{display:block;line-height:1.45;margin:7px 0} @media(max-width:530px){.track{display:none}td,th{font-size:11px}header span{font-size:11px}figcaption{font-size:9px;padding:2px 4px}}
`;
const a=(r,s,k)=>r.reduce((n,v)=>n+v[s][k],0)/r.length;
const cell=(r,k,max)=>{
  const x=a(r,'before',k),y=a(r,'after',k);
  const places=k==='gross'?2:1;
  return '<td><span class="track"><b style="width:'+y*100/max+'%"></b><i style="left:'+x*100/max+'%"></i></span>'+x.toFixed(places)+' → '+y.toFixed(places)+'</td>';
};
const chart='<table><thead><tr><th>Pattern</th><th>Unused (%)</th><th>Homes / ha</th></tr></thead><tbody>'+
  ['grid','curvilinear','organic','dendritic'].map(p=>{
    const r=rows.filter(v=>v.p===p);
    return '<tr><td>'+caps(p)+'</td>'+cell(r,'left',10)+cell(r,'gross',22)+'</tr>';
  }).join('')+'</tbody></table>';
const html='<small>Each panel spans 125 m. Street layouts are identical within each pair.</small>'+plots+
  chart+'<small>Tick = previous · Bar = proposed. Each row averages nine plans. Unused ground excludes streets, protected land, steep ground and shared courts. Home density uses the entire site.</small>';
const doc=(html,extra='')=>'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Parcel comparison</title><style>'+css+extra+'</style></head><body>'+html+'</body></html>';
fs.writeFileSync('out/parcel-review.html',doc(html));
shot(doc(plots,'body{background:#f7f4ed;padding:16px;font-size:23px}header span,figcaption{font-size:19px}header{margin-bottom:9px}section{margin-bottom:21px}.pair{gap:14px}'), 'out/parcel-review.png',1420,1598);
