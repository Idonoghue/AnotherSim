// Offers are drafts until Send. Only the signed bargain lives on the books.
import * as O from './offers.mjs';
import { US, nameOf, party, ownerOf, firmsOf, cash, record, outside, ahead, lastRow } from './books.mjs';
import { exact, like, lasts, about, live } from './terms.mjs';
import { books, weigh } from './mind.mjs';
import { name, low } from './goods.mjs';
import { panel, passage, esc, option, button, num, pounds, signed } from './panel.mjs';

const css = `
.tr .talks {max-width:1040px}
.tr .talks select {min-width:0;flex:1}
.tr .talks .nav {margin-bottom:14px}
.tr .talks .nav select {flex:1 1 164px}
.tr .talks .sides {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px 34px}
.tr .talks .terms {border-top:1px solid var(--rule);padding:9px 0}
.tr .talks input {width:100%;margin:6px 0;display:block}
.tr .talks .add {width:100%;margin:2px 0 6px}
.tr .talks .letter {border-top:1px solid var(--rule);padding:11px 0}
.tr .talks .reply {margin:10px 0;padding:12px 14px;background:#fff5;border-left:3px solid var(--accent)}
.tr .talks .reply .row,.tr .talks .letter .row {margin-top:7px}
.tr .talks .sentence {margin:14px 0 4px;font-size:19px;line-height:1.3}
.tr .talks .actions {margin:14px 0 6px}
.tr .talks .primary {font-weight:600;padding:7px 16px}
.tr .talks .quote {font-style:italic;font-size:17px}
.tr .talks table {margin-bottom:6px}
.tr .talks .sum {font-weight:bold}
.tr .talks .chart {width:100%;display:block;margin:3px 0;max-height:166px;color:var(--accent)}
.tr .talks .chart text {font:13px system-ui;fill:var(--dim)}
.tr .talks .total {padding:8px 0;border-block:1px solid var(--rule);margin:12px 0}
.tr .talks .mail {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px}
.tr .talks .letter h3 {margin-top:0}
.tr .talks .reply + .reply {margin-top:6px}
.tr .talks .hint {color:var(--bad);margin-top:8px}
.tr .talks .field {font-size:15px;margin-top:3px}
@container (width < 760px) {
  .tr .talks .sides,.tr .talks .mail {display:block}
  .tr .talks .sentence {font-size:17px}
}
`;

function chart(w, B, months, price) {
  const n=B.n, g=n.good, quote=outside(w,g), past=record(w,g).line.slice(-30);
  if (!past.length) past.push(quote);
  const paths=[-1.4,0,1.4].map(z=>ahead(w,g,z,months).map(x=>x*quote));
  const even=quote*(n.goods+n.wages+n.keep/Math.max(.01,n.out))/Math.max(.01,n.p);
  const values=[...past,...paths.flat()], lo=Math.min(...values), hi=Math.max(...values), range=hi-lo || 1;
  const x=i=>6+i*337/(past.length-1+months), y=p=>104-86*(p-lo)/range;
  const line=(arr,start)=>arr.map((p,i)=>x(start+i)+','+y(p)).join(' ');
  const at=past.length-1, through=arr=>line([quote,...arr],at);
  return `<svg class="chart" viewBox="0 0 400 132" role="img" aria-label="${name(g)} price record and three possible paths">
    <polygon points="${through(paths[0])} ${through(paths[2]).split(' ').reverse().join(' ')}" fill="currentColor" opacity=".15"/>
    <path d="M${x(at)} 6V113" fill="none" stroke="currentColor" opacity=".4"/>
    ${even>=lo && even<=hi?`<path d="M5 ${y(even)}H344" stroke="var(--bad)" stroke-dasharray="4 4"/>`:''}
    <polyline points="${through(paths[1])}" stroke="currentColor" stroke-dasharray="3 3" fill="none"/>
    <polyline points="${line(past,0)}" stroke="currentColor" stroke-width="2" fill="none"/>
    <circle cx="${x(at)}" cy="${y(quote)}" r="3" fill="currentColor"/>
    ${paths.map(p=>`<text x="350" y="${y(p.at(-1))+4}">${price?price(p.at(-1)):exact(p.at(-1))}</text>`).join('')}
    <text x="5" y="129">${O.when(w,w.t ? -past.length : 0)}</text><text text-anchor="end" x="344" y="129">${O.when(w,months)}</text>
  </svg><p class="muted">${price?price(quote):'£'+exact(quote)} now. ${past.length>1?'The solid line shows prices so far. ':''}Shading shows the range in these estimates.${n.out>.01?` At present output the works needs about ${price?price(even):'£'+exact(even)} Outside to cover costs.`:''}</p>`;
}
function estimate(w, o, B, price) {
  // Show outcomes, never the weights, acceptance threshold or a counter.
  const X=weigh(w,o,B), row=(s,read,fmt=signed,cls='')=>`<tr class="${cls}"><td>${s}</td>${X.got.map((r,i)=>`<td>${fmt(read(r,X.base[i]))}</td>`).join('')}</tr>`;
  const g=B.n?.good, land=[...o.give,...o.ask].some(p=>['road','plots','let'].includes(p.k));
  return `<h3>By ${O.when(w,o.months)}</h3>
    <table><thead><tr><th>${g?name(g):'Trade'}</th><th>Bad</th><th>Middling</th><th>Good</th></tr></thead><tbody>
    ${g?row('Average price',r=>r.price,price||(p=>'£'+exact(p))):''}
    ${row('Without us',(_,b)=>b.own+b.theirs)}
    ${row('Our part',(r,b)=>r.theirs-b.theirs)}
    ${row('For them',r=>r.own+r.theirs,signed,'sum')}
    ${row('For us',(r,b)=>r.us-b.us,signed,'sum')}
    </tbody></table>
    <p class="muted">Three estimates at today’s wages. ${g?'Prices follow their recorded swings, with a usual year standing in where records are short.':'Income varies with trade.'} ${land?'Land and the cost of building roads are outside the cash totals.':''}</p>
    ${X.got.some(r=>-r.usLow>cash(w,US))?'<p class="hint">A bad spell could take more than we have in hand.</p>':''}
    ${g?`<h3>${name(g)}, a tonne Outside</h3>${chart(w,B,o.months,price)}`:''}`;
}
export function mount(el, opts) {
  const {box,scroll,date,close:hide}=panel(el,opts,'Offers & letters',css);
  box.classList.add('talks');
  let w=opts.world, draft, bargain, reply, earlier=[], advice, confirm, menus, ledger, dragging=false, pending=false;
  const get=s=>box.querySelector(s), who=id=>esc(nameOf(w,id)), when=t=>O.when(w,t-w.t);
  const tell=(kind,text,b)=>opts.onChange?.({kind,text,...(b?{bargain:b.id}:{})});
  function compose(id,firm) {
    const f=firm?w.firms[firm]:about(w,{to:id});
    draft={to:id, firm:f?.id, months:24, give:[], ask:[]};
    if (f?.open) {
      for (const [side,k] of [['give','bear'],['ask','keep']]) {
        const part=O.options(w,id,side,f.id).find(x=>x.part.k===k)?.part;
        if (part) draft[side].push(part);
      }
    }
  }
  function open(id) {
    el.hidden=false;dragging=pending=false;
    draft=bargain=reply=advice=confirm=null;earlier=[];
    const l=w.trade?.letters?.find(x=>x.id===id);
    bargain=O.bargains(w).find(x=>x.id===id);
    if (l && l.state==='taken') bargain=O.bargains(w).find(b=>b.id===l.bargain);
    if (l && !bargain) draft=structuredClone(l.offer);
    else if (!bargain && id) {
      const f=w.firms[id], to=f?ownerOf(f):id;
      if (party(w,to) && ![US,'outside'].includes(to)) compose(to,f?.id);
    }
    paint();scroll.scrollTop=0;
  }
  function inbox() {
    const letters=O.letters(w).slice().reverse(), all=O.bargains(w).slice().reverse();
    const list=a=>a.map(b=>`<div class="letter"><h3>${button('open',b.id,nameOf(w,b.to))}</h3><p>${esc(b.said)}</p><small>${when(b.t)} · ${esc(b.state)} · ${signed(b.paid.them-b.paid.us)}</small></div>`).join('');
    return `<div class="mail"><div><h2>Letters to us</h2>
      ${letters.map(l=>`<article class="letter"><h3>${who(l.to)}</h3><p class="quote">“${esc(l.text)}”</p>
        <div class="row">${button('open',l.id,'Read terms','primary')}${button('decline',l.id,'Decline')}<small>By ${when(l.until)}</small></div></article>`).join('') || '<p class="muted">No letters awaiting a reply. Choose an owner above to write first.</p>'}
      </div><div><h2>Our bargains</h2>${list(all.filter(b=>b.state==='running'))||'<p class="muted">No promises outstanding.</p>'}
      ${all.some(b=>b.state!=='running')?`<details data-key="past"><summary>Past bargains</summary>${list(all.filter(b=>b.state!=='running'))}</details>`:''}</div></div>`;
  }
  // opts.paper lays a letter, our answer and the estimates out as sheets of paper (page/paper/). Without it, or without a letter, everything is one panel.
  const lying=()=>opts.paper && (w.trade?.letters||[]).find(l=>bargain?l.bargain===bargain.id:draft?.from===l.id);
  // On paper, prices are in pounds, shillings and pence
  const told=s=>opts.paper?opts.paper.told(s):s, shown=(f,x)=>opts.paper && f.key==='price'?opts.paper.price(x):f.show(x);
  function agreement(b) {
    const cost=b.state==='running'?O.toBreak(w,b):0;
    const loans=[...b.give,...b.ask].filter(p=>p.k==='lend' && p.left>.01);
    return `<h2>${who(b.to)}</h2><p class="muted">Signed ${when(b.t)} · ${esc(b.state)}</p>
      ${reply?`<div class="reply" role="status">${esc(told(reply.says))}</div>`:''}
      <p class="sentence">${esc(told(b.said))}</p>
      <div class="row spread total"><span>We paid ${pounds(b.paid.us)}</span><span>They paid ${pounds(b.paid.them)}</span><b>${signed(b.paid.them-b.paid.us)}</b></div>
      ${loans.map(p=>`<p>${b.give.includes(p)?'They still owe us':'We still owe them'} ${pounds(p.left)} on the loan.</p>`).join('')}
      ${b.owed.us || b.owed.them?`<p>Still owed by us ${pounds(b.owed.us)}, by them ${pounds(b.owed.them)}.</p>`:''}
      ${b.log.slice(1).reverse().map(e=>`<p><small>${when(e.t)}</small> ${esc(told(e.text))}</p>`).join('')}
      <div class="row actions">${button('write',b.to,'Write again','')}
      ${b.state==='running'?confirm?`${button('break',b.id,'Break it for '+pounds(cost),'bad')}${button('cancel',b.id,'Keep it')}` : button('leave',b.id,'Break this bargain…'):''}</div>`;
  }
  function side(k) {
    const selected=draft[k], menu=menus[k], title=k==='give'?'We give':'They give';
    const rows=selected.map((p,i)=>{
      const item=menu.find(m=>like(m.part,p)), label=item?.name||O.parts[p.k][k];
      const fields=item?.fields.map(f=>{
        const x=p[f.key], id=[k,i,f.key].join('-');
        return `<label class="field"><span class="row spread"><span>${({hands:'Hands',amount:'Pounds',price:'Price',rate:'Interest',share:'Share',tonnes:'Quantity',by:'Due',n:'Plots'})[f.key]}</span><b data-value="${id}">${esc(shown(f,x))}</b></span>
          <input type="range" aria-label="${title}, ${esc(label)}, ${f.key}" data-slider="${id}" min="${Math.min(f.lo,x)}" max="${Math.max(f.hi,x)}" step="${f.step}" value="${x}"></label>`;
      }).join('') ?? '<p class="bad">No longer available. Remove this term.</p>';
      return `<div class="terms"><div class="row spread"><b>${esc(label)}</b>${button('remove',k+'-'+i,'Remove')}</div>${fields}<small data-note="${k}-${i}"></small></div>`;
    }).join('');
    const choices=menu.map((m,i)=>selected.some(p=>like(p,m.part)||(['let','plots'].includes(p.k)&&p.place===m.part.place))?'':option(i,m.name)).join('');
    return `<h3>${title}</h3>${rows}<select data-add="${k}" class="add" aria-label="Add to what ${title.toLowerCase()}"><option value="">Add a term…</option>${choices}</select>`;
  }
  function editor() {
    const o=draft, id=o.to, fs=firmsOf(w,id), f=about(w,o), l=O.letters(w).find(x=>x.id===o.from), t=O.talk(w,id,o.firm);
    ledger=books(w,id,o.firm);
    menus={give:O.options(w,id,'give',o.firm),ask:O.options(w,id,'ask',o.firm)};
    const r=f && lastRow(f);
    const duration=`<label class="row"><b>For</b><select data-duration aria-label="How long">${[6,12,18,24,36,48,60].map(m=>option(m,m+' months · '+O.when(w,m),o.months)).join('')}</select></label>`;
    const meta=`${f?`${esc(f.way)} · ${opts.onJump?button('jump',f.id,w.places[f.place].name):esc(w.places[f.place].name)} · ${f.open?`${ledger.n.hands} hands${r?' · '+signed(r.profit)+' last month':''}`:'Shut'}`:ledger.rent?`About ${pounds(ledger.rent)} a month in income`:'Private owner'} · ${pounds(ledger.cash)} in hand`;
    const left=`${t.left?`${t.left} ${t.left===1?'try':'tries'} left.`:`Only their terms until ${when(t.until)}.`} We have ${pounds(cash(w,US))} in hand.`;
    const paper=lying();
    if (paper) return opts.paper.talks(w,{ letter:paper, name:nameOf(w,id), open:!!l, reply, meta, duration, left,
      give:side('give'), ask:side('ask'), until:when(paper.until),
      works:fs.length>1?`<select aria-label="Works" data-works>${fs.map(x=>option(x.id,x.name,o.firm)).join('')}</select>`:'',
      trace:ledger.n && opts.onGood?button('good',ledger.n.good,'Trace '+low(ledger.n.good)):'',
      earlier, advice, live:live(w,id).map(b=>button('open',b.id,'Bargain of '+when(b.t))), inbox:O.letters(w).length });
    return `<div class="row spread"><h2>Talks with ${who(id)}</h2>
      ${fs.length>1?`<select aria-label="Works" data-works>${fs.map(x=>option(x.id,x.name,o.firm)).join('')}</select>`:''}</div>
      <p class="muted">${meta}</p>
      ${ledger.n && opts.onGood?button('good',ledger.n.good,'Trace '+low(ledger.n.good)):''}
      ${l?`<div class="reply"><p class="quote">“${esc(l.text)}”</p><div class="row">${button('original',l.id,'Restore their terms')}${button('decline',l.id,'Decline')}<small>By ${when(l.until)}</small></div></div>`:o.from?'<p class="bad">That letter is closed. These would be fresh terms.</p>':''}
      ${earlier.length?`<details data-key="earlier"><summary>Earlier letters</summary>${earlier.map(s=>`<p>${esc(s)}</p>`).join('')}</details>`:''}
      ${reply?`<div role="status" class="reply"><b>${reply.answer==='terms'?'Counteroffer':'Reply'}</b><p>${esc(reply.says)}</p>${reply.would?`<p>${esc(reply.would)}</p>`:''}${reply.terms?`<div class="row">${button('take',id,'Use their terms','')}</div>`:''}</div>`:''}
      <p class="sentence"></p><div class="sides"><div>
      ${side('give')}${side('ask')}
      ${duration}
      </div><div class="estimates"></div></div>
      <div class="row actions">${button('send',id,'Send & sign if agreed','primary')}${button('advice',id,'Ask Garside first','')}</div>
      <p class="muted">${left}</p>
      <p class="hint" role="status"></p><div class="advice">${advice?esc(advice):''}</div>
      ${live(w,id).map(b=>`<p>${button('open',b.id,'Bargain of '+when(b.t))}</p>`).join('')}`;
  }
  function sums() {
    const o=draft;
    get('.sentence').textContent=o.give.length || o.ask.length ? told(O.sentence(w,o)) : 'Choose what we offer and what we ask in return.';
    for (const k of ['give','ask']) o[k].forEach((p,i)=>{
      get(`[data-note="${k}-${i}"]`).textContent=O.parts[p.k].note?.(p,o)||'';
    });
    const valid=O.able(w,o), stale=['give','ask'].some(k=>o[k].some(p=>!menus[k].some(x=>like(x.part,p))));
    get('[data-send]').disabled=!valid.ok || stale;
    get('.hint').textContent=stale?'Remove terms that are no longer available.':valid.why||'';
    get('[data-duration]').disabled=!lasts(o);
    get('.estimates').innerHTML=stale?'':estimate(w,o,ledger,opts.paper?.price);
    get('[data-advice]').disabled=!!advice;
  }
  function paint() {
    const y=scroll.scrollTop;
    date(w);
    const nav=`<div class="row nav">${button('inbox','','Letters ('+O.letters(w).length+') & bargains','')}
      <select data-owner aria-label="Choose an owner"><option value="">Write to an owner…</option>${O.owners(w).map(id=>option(id,nameOf(w,id),draft?.to)).join('')}</select></div>`;
    const paper=lying();
    el.classList.toggle('lying',!!paper);
    passage(box,paper?bargain?opts.paper.bargain(w,{letter:paper,name:nameOf(w,bargain.to),html:agreement(bargain)}):editor():nav+(bargain?agreement(bargain):draft?editor():inbox()));
    if (draft) sums();
    if (paper) opts.paper.dress(box,w);
    scroll.scrollTop=y;
  }
  function update(world) {
    if (w!==world) {
      if (bargain) bargain=O.bargains(world).find(x=>x.id===bargain.id);
      if (draft && !party(world,draft.to)) { draft=reply=advice=null;earlier=[]; }
    }
    w=world;
    if (el.hidden) return;
    if (dragging) {pending=true;return;}
    paint();
  }
  box.onpointerdown=e=>{
    if (e.target.dataset.slider) {
      dragging=true;
      e.target.addEventListener('lostpointercapture',release,{once:true});
    }
  };
  const release=()=>{dragging=false;if(pending){pending=false;update(w);}};
  box.addEventListener('pointerup',release);box.addEventListener('pointercancel',release);
  box.oninput=e=>{
    if (!e.target.dataset.slider) return;
    const id=e.target.dataset.slider,[k,i,key]=id.split('-'), p=draft[k][i];
    p[key]=+e.target.value;
    const field=menus[k].find(m=>like(m.part,p)).fields.find(x=>x.key===key);
    get(`[data-value="${id}"]`).textContent=shown(field,p[key]);sums();
  };
  box.onchange=e=>{
    const d=e.target.dataset,v=e.target.value;
    if (d.owner!=null) {open();if (v) {compose(v);paint();}return;}
    if (d.works!=null) {compose(draft.to,v);reply=advice=null;earlier=[];paint();}
    if (d.add && v!=='') {draft[d.add].push({...menus[d.add][+v].part});paint();}
    if (d.duration!=null) {draft.months=+v;sums();}
  };
  box.onclick=e=>{
    const b=e.target.closest('button');if (!b) return;
    const d=b.dataset;
    if (d.shut!=null) return close();
    if (d.inbox!=null) return open();
    if (d.open || d.original) return open(d.open||d.original);
    if (d.write) {open();compose(d.write);paint();return;}
    if (d.jump) {const f=w.firms[d.jump];return opts.onJump?.({place:f.place,firm:f.id,building:f.building});}
    if (d.good) return opts.onGood?.(d.good);
    if (d.decline) {const l=O.decline(w,d.decline);open();tell('declined','We declined the offer from '+nameOf(w,l.to)+'.');return;}
    if (d.remove) {const [k,i]=d.remove.split('-');draft[k].splice(+i,1);paint();}
    if (d.take) {draft=structuredClone(reply.terms);paint();}
    if (d.advice) {
      const known=O.bargains(w,draft.to).length, h=ledger.h, n=ledger.n;
      advice=(known?`We have made ${known} ${known===1?'bargain':'bargains'} with them. `:'I hardly know them. ')+h.says.join(' ')+(n && n.profit<0?` They lost ${pounds(n.profit)} last month.`:'');
      get('.advice').textContent=advice;b.disabled=true;
    }
    if (d.send) {
      const sent=O.sentence(w,draft), result=O.send(w,draft);
      if (reply) earlier.push(reply.says+' '+(reply.would||''));
      earlier.push(sent);reply=result.answer||{says:result.why};advice=null;
      if (result.ok) {bargain=result.bargain;draft=null;}
      paint();scroll.scrollTop=0;
      tell(result.ok?'signed':'refused',result.ok?'Signed with '+nameOf(w,bargain.to)+'.':reply.says,bargain);
    }
    if (d.leave || d.cancel) {confirm=!!d.leave;paint();}
    if (d.break) {const r=O.leave(w,d.break);confirm=reply=null;paint();tell('broken',r.event?.text||r.why,bargain);}
  };
  const close=()=>{dragging=pending=false;hide();};
  return {update,open,close,get isOpen(){return !el.hidden;}};
}
