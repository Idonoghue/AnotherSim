// The sheets we work from: building, money, saved games, and what can be done with the thing on the inspector.
// Every act goes through the door (core/door.mjs) to sim/acts.mjs. It is put as a question first (`ask`): its quote is
// shown, with a slider for
// anything we may choose, and nothing happens until the second button is pressed.
import * as R from '../record.mjs';
import { act as through, can, quote } from '../core/door.mjs';
import { write } from '../core/save.mjs';
import * as sim from '../sim/index.mjs';
import { name as goodName, low } from '../trade/goods.mjs';
import { esc, num, pounds, exact, when, count, kitName, firmName, owner, shillings, sterling, US } from './words.mjs';
import { chart, key } from './inspect.mjs';
import { amount, miles, tons } from './units.mjs';
import { Proposals, seedFor } from './build/index.mjs';
import { list, lies, tip, title, where } from './build/hand.mjs';
import { Cabinet, line } from './cabinet/index.mjs';
import * as intended from './cabinet/plans.mjs';
import { sees } from './cabinet/ahead.mjs';
import * as loans from './money/loans.mjs';
const $ = s => document.querySelector(s),
  Cap = s => s[0].toUpperCase() + s.slice(1);
const WHAT = {
  cottage: 'One home',
  terrace: 'Homes in a row',
  villa: 'One large home',
  shop: 'With rooms over',
  inn: '',
  school: '',
  church: '',
};
const send = (u, o = {}) =>
  fetch(u, { ...o, headers: { 'x-anothersim': '1' } }).then(async r => {
    if (!r.ok) throw Error(await r.text());
    return r;
  });
const MONEY = new Set([
    'a month',
    'a month at first',
    'back each month',
    'rent a year',
    'usual price',
    'for the works',
    'to start with',
    'comes in now',
    'would come in',
    'needed to hold them',
  ]),
  QUIET = new Set(['ok', 'why', 'cost', 'months', 'rate', 'needs']);
const tidy = x => {
  const s = x >= 5000 ? 500 : x >= 1000 ? 100 : x >= 200 ? 50 : x >= 50 ? 10 : 5;
  return Math.max(s, Math.round(x / s) * s);
};

export class Desk {
  constructor(o) {
    Object.assign(this, o, {
      what: null,
      tab: 'homes',
      kit: null,
      way: null,
      plot: null,
      near: null,
      q: null,
      note: '',
      saves: null,
      sure: null,
      plans: new Proposals(this),
      changing: null,
      face: 'money', // of the chart of money: what comes and goes, or what is in hand
    });
    this.cabinet = new Cabinet(this);
  }
  get w() {
    return this.game.world;
  }
  get here() {
    return this.game.cam.mode === '3d' ? this.game.place : null;
  }
  // Is there such an act at all? Some come with a department
  can(act) {
    return can().some(a => a.name === act);
  }
  get seesAhead() {
    return sees(this.w);
  }
  // On paper a rate is so many shillings and pence in the pound; sim/ says it in hundredths
  told(act, args, was, r) {
    if (!this.sheets || act !== 'rates' || !r?.why) return r;
    const L = [args.rate, was];
    return { ...r, why: r.why.replace(/\b\d+p\b/g, s => (L.length ? shillings(L.shift()) : s)) };
  }
  quote(act, args) {
    try {
      return this.told(act, args, this.w.econ.rates || 0, quote(this.w, act, args)) || { ok: false, why: 'No answer.' };
    } catch (e) {
      this.problem(`quote ${act}: ${e.stack}`);
      return { ok: false, why: `It could not be worked out: ${e.message}` };
    }
  }
  act(act, args) {
    let r;
    const was = this.w.econ.rates || 0;
    try {
      r = this.told(act, args, was, through(this.w, act, args));
    } catch (e) {
      this.problem(`${act}: ${e.stack}`);
      r = { ok: false, why: `It could not be done: ${e.message}` };
    }
    this.notice(stop(r?.why || (r?.ok ? 'Done' : 'Not done')), 6000);
    return r;
  }

  // ---- Opening and closing ----
  open(what, arg) {
    const g = this.game;
    if (what === 'goods' || what === 'offers') {
      const p = g[what];
      if (!p) return this.missing(what);
      if (p.isOpen && arg === undefined) {
        p.close();
        return this.lit();
      }
      const other = g[what === 'goods' ? 'offers' : 'goods'];
      if (other?.isOpen) other.close();
      this.sheet(null);
      p.open(arg);
      return this.lit();
    }
    for (const k of ['goods', 'offers']) if (g[k]?.isOpen) g[k].close();
    if (what === 'cabinet') {
      if (this.what === what && arg === undefined) return this.sheet(null);
      this.cabinet.open(arg);
      return this.sheet(what);
    }
    this.sheet(this.what === what ? null : what);
  }
  sheet(what) {
    if (what !== 'cabinet') {
      this.cabinet.unrack();
      this.cabinet.beside.leave();
    }
    if (what) this.select(null);
    this.what = what;
    this.plot = this.near = this.q = this.changing = null;
    this.plans.clear();
    this.note = '';
    this.sure = null;
    if (what === 'games') {
      this.saves = null;
      send('/saves')
        .then(r => r.json())
        .then(
          s => {
            this.saves = s;
            this.paperwork(true);
          },
          e => {
            this.note = e.message;
            this.paperwork(true);
          },
        );
    }
    this.stir();
    this.paperwork(true);
    this.lit();
  }
  close() {
    let was = !!this.what || !!this.q;
    for (const k of ['goods', 'offers']) {
      if (this.game[k]?.isOpen) {
        this.game[k].close();
        was = true;
      } else if (!this.game[k] && !$('#' + k).hidden) {
        $('#' + k).hidden = true;
        was = true;
      }
    }
    if (this.what) this.sheet(null);
    this.q = this.changing = null;
    this.lit();
    return was;
  }
  lit() {
    for (const b of document.querySelectorAll('#tools [data-open]')) {
      const k = b.dataset.open;
      // A firm's letter comes out of the drawer of letters, though the cabinet lays it out
      const what = this.what === 'cabinet' && this.cabinet.caller ? 'offers' : this.what;
      b.classList.toggle('on', what === k || !!this.game[k]?.isOpen);
    }
  }
  missing(what) {
    const el = $('#' + what);
    el.hidden = !el.hidden;
    el.innerHTML = `<div class="notready"><h2>${what === 'goods' ? 'Goods' : 'Letters'}</h2><p>Not ready.</p></div>`;
  }
  page() {
    return this.what === 'build'
      ? this.building()
      : this.what === 'money'
        ? this.money()
        : this.what === 'games'
          ? this.games()
          : this.what === 'cabinet'
            ? this.cabinet.page()
            : null;
  }
  // A paper lies open that stops the clock, as a letter does: of the cabinet, or a proposal of its that we are changing
  get reading() {
    return this.what === 'cabinet' || !!(this.changing && this.q);
  }

  // ---- Putting a question ----
  // q: { act, args, title, go, fields: [{ key, label, lo, hi, step, show }], then }
  ask(q) {
    this.sheets?.offers?.forget(q.act + '.');
    this.q = q;
    this.paperwork(true);
    $('#side [data-ask]')?.scrollIntoView({ block: 'nearest' });
  }
  form() {
    const q = this.q;
    if (!q) return '';
    const t = this.asked();
    return `<div data-ask><h3>${esc(q.title)}</h3>${
      q.ways?.length > 1
        ? `<p class="trio ways" role="radiogroup">${q.ways.map((o, i) => `<button type="button" role="radio" aria-checked="${o.way === q.way}" class="choice${o.way === q.way ? ' on' : ''}" data-press="way" data-n="${i}">${esc(o.way)}</button>`).join('')}</p>`
        : ''
    }${(q.fields || []).map(f => (this.sheets ? this.sheets.quantity({ ...f, id: `${q.act}.${f.key}`, v: q.args[f.key], attrs: `data-field="${f.key}" data-keep="${f.key}"`, out: `data-out="${f.key}"`, tag: 'output' }) : `<label class="slide"><span>${esc(f.label)}</span><output data-out="${f.key}">${esc(f.show(q.args[f.key]))}</output><input type="range" data-field="${f.key}" data-keep="${f.key}" min="${f.lo}" max="${f.hi}" step="${f.step}" value="${q.args[f.key]}"></label>`)).join('')}<div data-terms>${this.terms(t)}</div><div class="two"><button class="go" data-press="no">${q.no || 'Cancel'}</button><button class="go first" data-press="yes" ${t.ok ? '' : 'disabled'}>${esc(this.price(t))}</button></div>${line(this, q.act)}</div>`;
  }
  // The question's quote. Streets are drawn first, elsewhere, and priced when the drawing comes
  asked() {
    const q = this.q,
      t = q.act === 'layOut' ? this.plans.quote(q.args) : this.quote(q.act, q.args);
    q.sum = t.ok ? t.cost : null;
    return t;
  }
  // What the button says: what it does, and what that costs
  price(t) {
    const q = this.q;
    return t.ok && t.cost > 0.5
      ? `${q.go}${['lend', 'give', 'repay'].includes(q.act) ? '' : ' for'} ${pounds(t.cost)}`
      : q.go;
  }
  // New terms under the same slider
  retell() {
    const el = $('#side [data-terms]'),
      b = $('#side [data-press="yes"]');
    if (!this.q || !el || !b) return;
    const t = this.asked();
    el.innerHTML = this.terms(t);
    (b.querySelector(':scope > span') || b).textContent = this.price(t);
    b.disabled = !t.ok;
    this.drawn(t);
  }
  // What is drawn on the sheet that is asked on, once it is in the page
  drawn(t) {
    if (!this.q || !loans.isLoan(this.q.act)) return;
    loans.reach(this, t ?? this.asked());
    loans.draw($('#side'));
  }
  terms(t) {
    if (this.sheets && loans.isLoan(this.q.act)) return loans.terms(this, t);
    if (this.q.act === 'giveUp' && t.ok)
      return `<p>${esc(stop(t.stands))}</p>${t.spent > 0.5 ? `<dl><dt>Spent on it</dt><dd>${pounds(t.spent)}</dd></dl>` : ''}`;
    if (this.q.act === 'invite' && t.ok)
      return `<p>${esc(stop(t.why))}</p><p>An answer in ${when(this.w.t + t.months)}, or later.</p>`;
    if (t.say || t.pending) return this.plans.terms(t);
    const more = Object.entries(t).filter(([k, v]) => !QUIET.has(k) && typeof v === 'number');
    return (
      `<p class="${t.ok ? '' : 'bad'}">${esc(stop(t.why))}</p>` +
      (more.length
        ? `<dl>${more.map(([k, v]) => `<dt>${esc(Cap(k))}</dt><dd>${MONEY.has(k) ? pounds(v) : num(v)}</dd>`).join('')}</dl>`
        : '') +
      (t.needs?.length
        ? `<p class="sub takes">It takes</p><dl>${t.needs
            .map(n => {
              const cash = n.what.startsWith('pounds');
              return `<dt>${esc(Cap(cash ? n.what.replace(/^pounds (of |for )?/, '').replace(/, about$/, '') : n.what))}</dt><dd>${cash ? pounds(n.n) : n.n < 10 ? +n.n.toFixed(1) : num(n.n)}</dd>`;
            })
            .join('')}</dl>`
        : '')
    );
  }
  input(el) {
    const q = this.q,
      f = q?.fields?.find(f => f.key === el.dataset.field);
    if (!f) return;
    q.args[f.key] = +el.value;
    $(`#side [data-out="${f.key}"]`).textContent = f.show(+el.value);
    if (q.act === 'layOut') this.plans.homes = q.args.homes;
    this.retell();
    this.stir();
  }
  yes() {
    const q = this.q;
    if (!q) return;
    const sum = q.sum,
      t = this.asked();
    if (sum == null || !t.ok || Math.abs(t.cost - sum) > 0.5) return this.retell();
    /* never a sum that wasn't on the button */ const r = this.act(
      q.act,
      q.act === 'layOut' ? { ...q.args, shown: this.plans.plan.x.drawing } : q.args,
    );
    if (r?.ok) {
      this.q = null;
      this.plans.clear();
      q.then?.(r);
    }
    this.changed(true);
    this.stir();
  }

  // ---- Building: choose what, then where, then see the price ----
  free(place) {
    const w = this.w,
      busy = new Set((w.econ.sites || []).map(s => s.plot));
    return R.plotsIn(w, place || undefined).filter(
      p =>
        !p.building &&
        !p.rough &&
        !busy.has(p.id) &&
        ((p.owner === US && !(p.lease && p.lease.until > w.t && p.lease.to !== US)) || p.lease?.to === US),
    );
  }
  model() {
    if (!this.way) return this.kit;
    const size = this.q?.args.way && this.q.args.size;
    return sim.kitOf(
      this.way,
      size
        ? size * sim.suited(this.w, this.way, this.w.plots[this.plot].place).work
        : sim.recipe(this.w, this.way).usual,
    );
  }
  // Which of our plots would take it
  plots(place) {
    return this.what !== 'build' || !this.model() || this.tab === 'streets'
      ? []
      : this.plans.fits(
          this.model(),
          this.free(place).map(p => p.id),
        );
  }
  plotTip(id) {
    return this.plans.tip(id);
  }
  jobTip(h) {
    return tip(this.w, h) || intended.at(this.w, h);
  }
  draw(o) {
    this.cabinet.beside.draw(o);
    this.plans.draw(o);
  }
  click(h, px, py) {
    if (this.cabinet.beside.click(h)) return true;
    if (this.what !== 'build') return false;
    if (this.tab === 'streets') return this.lay(h, px, py);
    if (!this.model()) return false;
    if (h?.place) return false;
    if (h?.plot) this.choose(h.plot);
    else if (h?.building) {
      this.plot = this.q = null;
      this.note = 'Already built on.';
      this.stir();
      this.paperwork();
    } else this.ground(h, px, py);
    return true;
  }
  // Streets from the spot pointed at. If they are drawn there already under the hand, it is that very drawing
  lay(h, px, py) {
    const at = this.plans.point({ three: this.game.cam.mode === '3d', hover: h, hoverAt: [px, py] }),
      place = at && this.plans.placeAt(at);
    if (!at) return !h?.place;
    if (!place) {
      this.note = 'Too far from any place.';
      this.paperwork();
      return true;
    }
    const under = !this.q && this.plans.want,
      args =
        under && this.plans.spot && Math.hypot(at[0] - under.near[0], at[1] - under.near[1]) < 5
          ? { ...under }
          : {
              place,
              homes: this.plans.homes || 16,
              near: at.slice(0, 2).map(v => Math.round(v * 10) / 10),
              since: this.w.t,
              few: true,
            };
    this.note = '';
    this.near = args.near;
    this.ask({
      act: 'layOut',
      args,
      title: `New streets in ${this.w.places[place].name}`,
      go: 'Lay out',
      then: r => {
        this.near = null;
        if (r.plots?.length)
          this.notice(
            `${count(r.plots.length, 'plot')} marked out. ${r.streets.length ? 'Ready when the street is made.' : 'Ready when they are fenced.'}`,
            7000,
          );
      },
      fields: [{ key: 'homes', label: 'Room for', lo: 6, hi: 60, step: 2, show: v => `${v} homes` }],
    });
    this.stir();
    return true;
  }
  // Open ground, with a kind of building chosen: one new plot for it, if a street runs there. Once it is bought, the
  // building is asked for
  ground(h, px, py) {
    const P = this.plans,
      at = P.point({ three: this.game.cam.mode === '3d', hover: h, hoverAt: [px, py] }),
      place = at && P.placeAt(at),
      say = s => {
        this.plot = this.q = null;
        this.note = s;
        this.stir();
        this.paperwork();
      };
    if (!at) return say('Choose a marked plot, or go nearer.');
    if (!place) return say('Too far from any place.');
    const kit = this.model(),
      under =
        !this.q && P.want?.kit === kit && P.spot && Math.hypot(at[0] - P.want.near[0], at[1] - P.want.near[1]) < 5;
    if (under && P.right() && !P.plan.x.ok) return say(P.plan.x.why);
    const args = under
      ? { ...P.want }
      : { place, kit, near: at.slice(0, 2).map(v => Math.round(v * 10) / 10), since: this.w.t };
    if (this.way) args.way = this.way;
    this.note = '';
    this.plot = null;
    this.near = args.near;
    this.ask({
      act: 'layOut',
      args,
      title: `A plot in ${this.w.places[place].name}`,
      go: 'Buy',
      no: 'Another spot',
      then: r => {
        this.near = null;
        if (r.plots?.length) this.choose(r.plots[0]);
      },
    });
    this.stir();
  }
  choose(plot) {
    const w = this.w,
      p = w.plots[plot],
      at = w.places[p.place].name;
    this.plot = plot;
    this.note = '';
    this.stir();
    const then = () => {
      this.plot = null;
    };
    if (this.way) {
      const usual = Math.max(1, sim.recipe(this.w, this.way).usual / sim.recipe(this.w, this.way).work),
        top = usual * 2.5,
        step = top > 200 ? 10 : top > 40 ? 1 : top > 8 ? 0.5 : 0.1;
      this.ask({
        act: 'build',
        args: {
          plot,
          way: this.way,
          size: +(Math.round(usual / step) * step).toFixed(1),
          seed: seedFor(w, plot, sim.kitOf(this.way)),
        },
        title: `${Cap(this.way)} in ${at}`,
        go: 'Build',
        no: 'Another plot',
        then,
        fields: [
          {
            key: 'size',
            label: 'Output a month',
            lo: step,
            hi: top,
            step,
            show: v => amount(sim.recipe(this.w, this.way).out, v),
          },
        ],
      });
    } else
      this.ask({
        act: 'build',
        args: { plot, kit: this.kit, seed: seedFor(w, plot, this.kit) },
        title: `${kitName(this.kit)} in ${at}`,
        go: 'Build',
        no: 'Another plot',
        then,
      });
  }
  building() {
    const w = this.w;
    const here = this.here,
      at = here ? w.places[here].name : 'the region',
      tabs = [
        ['homes', 'Buildings'],
        ['works', 'Works'],
        ['streets', 'Streets'],
        ['roads', 'Roads'],
        ['hand', 'In hand'],
      ];
    let o = `<h2>Build</h2><div class="tabs">${tabs.map(([k, t]) => `<button data-tab="${k}" class="${this.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    if (this.q) return o + this.form();
    if (this.tab === 'hand') return o + list(w) + line(this, ['putFirst', 'stopWork', 'goOn']);
    if (this.tab === 'streets')
      return (
        o +
        `<p>${here || this.game.cam.ppm > 0.3 ? 'Point at a street or open ground.' : 'Go to a place first.'}</p>` +
        (this.note ? `<p class="bad">${esc(this.note)}</p>` : '') +
        line(this, 'layOut')
      );
    if (this.tab === 'roads')
      return (
        o +
        Object.values(w.roads)
          .map(r => {
            const site = w.econ.sites.find(s => s.road === r.id);
            return `<button class="pick" data-road="${r.id}" ${site || !this.better(r).length ? 'disabled' : ''}><span>${site ? 'Under way' : ROAD[r.mode] || r.mode}</span>${esc(w.places[r.a].name)} to ${esc(w.places[r.b].name)}<small>${miles(r.km)}, ${tons(w.econ.links?.[r.id]?.tonnes || 0)} last month${r.wear < 0.5 ? '' : r.wear < 0.75 ? ', rutted' : ', very bad'}</small></button>`;
          })
          .join('') +
        line(this, 'road')
      );
    const model = this.model(),
      L = model ? this.plots(here) : [];
    if (model)
      o += `<p>${L.length ? `${count(L.length, 'plot')} in ${esc(at)}. Click one, or a field beside a street.` : this.plans.asking.size ? 'Measuring the plots.' : `No plot of ours in ${esc(at)} fits. Point at a field beside a street.`}</p>`;
    if (this.note) o += `<p class="bad">${esc(this.note)}</p>`;
    const place = here || w.econ.main;
    if (this.tab === 'works') {
      const under = w.econ.under?.[here] || [];
      return (
        o +
        this.inviting(here) +
        [...sim.allDiggings().filter(k => under.includes(k)), ...sim.allWorks().filter(k => sim.known(w, k))]
          .map(k => {
            const r = sim.recipe(this.w, k);
            return `<button class="pick ${this.way === k ? 'on' : ''}" data-way="${esc(k)}"><span>${count(r.usual, 'hand')}</span>${esc(sim.lies(k) ? goodName(k) + ' pit' : Cap(k))}<small>${esc(goodName(r.out))}${Object.keys(r.use).length ? ' from ' + esc(Object.keys(r.use).map(low).join(', ')) : ''}</small></button>`;
          })
          .join('') +
        line(this, 'build')
      );
    }
    return (
      o +
      sim
        .buildable()
        .map(
          k =>
            `<button class="pick ${this.kit === k ? 'on' : ''}" data-kit="${k}"><span>about ${pounds(sim.houseCost(w, place, k))}</span>${kitName(k)}<small>${WHAT[k] || ''}</small></button>`,
        )
        .join('') +
      line(this, 'build')
    );
  }

  // ---- What can be done with the thing on the inspector's sheet ----
  choices(sel) {
    const w = this.w,
      o = [],
      add = (label, q) => o.push([label, q]);
    const lendUp = (f, act) => ({
      act,
      args: {
        firm: f.id,
        amount: tidy(Math.min(500, w.parties[US].cash / 3)),
        ...(act === 'lend' ? { rate: Math.round(w.econ.bank * 4) / 4, months: 60 } : {}),
      },
      title: act === 'lend' ? `Lend to ${f.name}` : `Give to ${f.name}`,
      go: act === 'lend' ? 'Lend' : 'Give',
      fields: [
        { key: 'amount', label: 'Money', lo: 50, hi: Math.max(100, tidy(w.parties[US].cash)), step: 50, show: pounds },
        ...(act === 'lend'
          ? [
              { key: 'rate', label: 'Interest', lo: 0, hi: 10, step: 0.25, show: v => v + '%' },
              { key: 'months', label: 'Over', lo: 12, hi: 240, step: 12, show: v => count(v / 12, 'year') },
            ]
          : []),
      ],
    });
    if (sel.firm) {
      const f = w.firms[sel.firm];
      if (f?.building) return this.choices({ building: f.building });
      return o;
    }
    if (sel.building) {
      const b = w.buildings[sel.building];
      if (!b || b.gone != null) return o;
      if (b.kit === 'market' && w.econ.market)
        add('Change the dues', {
          act: 'dues',
          args: { due: w.econ.market.due },
          title: 'Market dues',
          go: 'Set',
          fields: [
            {
              key: 'due',
              label: 'A pitch, a month',
              lo: 0,
              hi: 2,
              step: 0.05,
              show: v => (v ? sterling(v) : 'Nothing'),
            },
          ],
        });
      const f = b.firm && w.firms[b.firm],
        ours = b.owner === US,
        main = f && f.building === b.id;
      if (main) {
        if (f.open) {
          if (!sim.isLand(f.way))
            f.owner === US
              ? add('Close', { act: 'closeWorks', args: { firm: f.id }, title: `Close ${firmName(f)}`, go: 'Close' })
              : add('Buy', { act: 'buyWorks', args: { firm: f.id }, title: `Buy ${firmName(f)}`, go: 'Buy' });
          add('Lend', lendUp(f, 'lend'));
          add('Give', lendUp(f, 'give'));
        } else {
          add('Reopen', { act: 'reopen', args: { firm: f.id }, title: `Reopen ${firmName(f)}`, go: 'Reopen' });
          if (ours)
            add('Pull down', {
              act: 'demolish',
              args: { building: b.id },
              title: 'Pull down',
              go: 'Pull down',
              then: r => r.plot && this.select({ plot: r.plot }),
            });
        }
      } else if (ours) {
        if (b.state.ruin > 0 || b.state.vac)
          add('Mend', { act: 'mend', args: { building: b.id }, title: 'Mend', go: 'Mend' });
        add('Pull down', {
          act: 'demolish',
          args: { building: b.id },
          title: 'Pull down',
          go: 'Pull down',
          then: r => r.plot && this.select({ plot: r.plot }),
        });
      } else if (!f)
        add('Buy', { act: 'buyLand', args: { plot: b.plot }, title: 'Buy the building and plot', go: 'Buy' });
      return o;
    }
    if (sel.plot) {
      const p = w.plots[sel.plot];
      if (!p || p.gone != null || p.building || w.econ.sites.some(s => s.plot === p.id)) return o;
      if (p.owner !== US) add('Buy', { act: 'buyLand', args: { plot: p.id }, title: 'Buy the plot', go: 'Buy' });
      else {
        if (!p.rough) o.push(['Build', { build: p.id }]);
        add(p.held ? 'Offer for sale' : 'Keep', {
          act: 'offerLand',
          args: { plot: p.id, held: !p.held },
          title: p.held ? 'Offer for sale' : 'Keep',
          go: 'Yes',
        });
      }
      return o;
    }
    if (sel.field) {
      const f = w.fields[sel.field];
      if (f && f.gone == null && f.owner !== US)
        add('Buy', { act: 'buyLand', args: { field: f.id }, title: 'Buy the field', go: 'Buy' });
      return o;
    }
    if (sel.road) {
      const r = w.roads[sel.road];
      if (r) this.better(r).forEach(q => add(q.go, q));
      return o;
    }
    if (sel.place) {
      const p = w.places[sel.place],
        idle = Math.max(5, Math.round(w.econ.at[p.id]?.idle || 0));
      add('Relief work', {
        act: 'relief',
        args: { place: p.id, hands: Math.min(20, idle), months: 6 },
        title: `Relief work around ${p.name}`,
        go: 'Begin',
        fields: [
          { key: 'hands', label: 'People', lo: 1, hi: Math.max(40, idle * 2), step: 1, show: v => num(v) },
          { key: 'months', label: 'For', lo: 1, hi: 24, step: 1, show: v => count(v, 'month') },
        ],
      });
    }
    return o;
  }
  // What can be done to a road: made better, or laid afresh as what it is once it is worn
  better(r) {
    const w = this.w,
      title = `The road from ${w.places[r.a].name} to ${w.places[r.b].name}`,
      to = { road: ['metalled'], metalled: [], rail: [] }[r.mode] ?? ['road', 'metalled'],
      L = to.map(mode => ({
        ...{ act: 'road', args: { road: r.id, mode }, title },
        ...(mode === 'road' ? { go: 'Make a road', way: 'Gravel' } : { go: 'Lay hard stone', way: 'Hard stone' }),
      }));
    if (r.mode !== 'rail' && this.can('relay') && this.quote('relay', { road: r.id }).ok)
      L.push({ act: 'relay', args: { road: r.id }, title, go: 'Lay it afresh', way: 'Afresh' });
    return L;
  }
  // A firm from Outside asked to come, for the trade that is chosen
  invite(place) {
    const w = this.w;
    this.ask({
      ...{ act: 'invite', args: { way: this.way, place }, go: 'Write to them' },
      title: `A firm for a ${this.way}, ${w.places[place].name}`,
    });
  }
  inviting(here) {
    const { w, way } = this;
    if (!way || !this.can('invite') || sim.lies(way)) return '';
    const asked = w.econ.asked?.find(q => q.way === way);
    if (asked) return `<p class="sub">Firms were written to in ${when(asked.t)}.</p>`;
    return here
      ? `<button class="go" data-invite="${here}">Invite a firm from Outside</button>`
      : `<p class="trio firms"><b>Invite a firm to</b> ${Object.values(w.places)
          .map(p => `<button type="button" class="choice" data-invite="${esc(p.id)}">${esc(p.name)}</button>`)
          .join(' ')}</p>`;
  }
  extras(side, sel) {
    const el = side.querySelector('[data-slot]');
    if (!el) return;
    if (this.q) {
      el.innerHTML = this.form();
      return;
    }
    this.list = this.choices(sel);
    el.innerHTML = this.list
      .map(([label], i) => `<button class="go" data-choice="${i}">${esc(label)}</button>`)
      .join('');
  }

  // ---- Money ----
  money() {
    const w = this.w,
      E = w.econ,
      F = sim.flows(w, US).filter(f => f.amount > 0.5),
      side = to => {
        const m = new Map();
        for (const f of F) if ((f.to === US) === to) m.set(f.what, (m.get(f.what) || 0) + f.amount);
        return [...m].sort((a, b) => b[1] - a[1]);
      },
      got = side(true),
      gave = side(false),
      sum = L => L.reduce((s, x) => s + x[1], 0),
      rows = L => L.map(([k, x]) => `<tr><td>${esc(Cap(k))}</td><td>${pounds(x)}</td></tr>`).join(''),
      H = (E.history || []).slice(-120),
      loans = E.loans.filter(l => l.to === US),
      net = sum(got) - sum(gave),
      G = '#47602f',
      D = '#8a2f22';
    if (this.sheets)
      return this.sheets.money(this, { got, gave, loans, owed: sim.owed(w, US), cash: w.parties[US].cash });
    let o = `<h2>Money</h2><p class="sub">${pounds(w.parties[US].cash)} in hand, ${pounds(sim.owed(w, US))} owed</p>`;
    if (this.q) return o + this.form();
    if (H.length > 5)
      o +=
        chart(
          [
            [G, H.map(h => h.cash)],
            [D, H.map(h => h.debt)],
          ],
          { zero: true },
        ) +
        key([
          [G, 'In hand'],
          [D, 'Owed'],
        ]);
    o += F.length
      ? `<h3>In, last month</h3><table>${rows(got)}<tr class="sum"><td>Total</td><td>${pounds(sum(got))}</td></tr></table><h3>Out</h3><table>${rows(gave)}<tr class="sum"><td>Total</td><td>${pounds(sum(gave))}</td></tr></table><p class="${net < 0 ? 'bad' : 'good'}">${net < 0 ? `${pounds(-net)} short.` : `${pounds(net)} over.`}</p>`
      : '<p>No account yet.</p>';
    o += `<h3>Loans</h3>${loans.length ? loans.map(l => `<dl><dt>${l.from === 'pool' ? 'Savings bank' : l.from === 'outside' ? 'Lenders Outside' : esc(owner(w, l.from))}</dt><dd>${pounds(l.left)} at ${+l.rate.toFixed(1)}%</dd><dt>A month</dt><dd>${pounds(l.each + (l.left * l.rate) / 1200)}</dd></dl><button class="go" data-repay="${esc(l.id)}">Repay</button>`).join('') : '<p>None.</p>'}`;
    return (
      o +
      `<button class="go" data-press="outside">Borrow Outside</button><button class="go" data-press="pool">Borrow at the bank</button>${this.can('bond') ? '<button class="go" data-press="bond">Issue bonds</button>' : ''}<h3>Rates and roads</h3><dl><dt>Rates</dt><dd>${shillings(E.rates || 0)} in the pound</dd><dt>Roads</dt><dd>${pounds(E.budget?.roads || 0)} a month</dd></dl><div class="two"><button class="go" data-press="rates">Set rates</button><button class="go" data-press="roads">Set roads</button></div>`
    );
  }
  borrow(from) {
    const q = {
      act: 'borrow',
      args: { from, amount: 2000, months: 240 },
      title: from === 'pool' ? 'Borrow at the savings bank' : 'Borrow Outside',
      go: 'Borrow',
      fields: [
        { key: 'amount', label: 'Money', lo: 250, hi: 20000, step: 250, show: pounds },
        { key: 'months', label: 'Over', lo: 12, hi: 480, step: 12, show: v => count(v / 12, 'year') },
      ],
    };
    this.ask(this.sheets ? loans.within(this, q) : q);
  }
  repay(id) {
    const l = this.w.econ.loans.find(l => l.id === id),
      most = Math.max(10, Math.floor(Math.min(l.left, this.w.parties[US].cash)));
    this.ask({
      act: 'repay',
      args: { loan: id, amount: Math.min(most, tidy(most / 4)) },
      title: 'Repay',
      go: 'Repay',
      fields: [{ key: 'amount', label: 'Money', lo: 10, hi: most, step: most > 2000 ? 50 : 10, show: pounds }],
    });
  }

  // ---- Saved games: the world is plain JSON, kept by the server in saves/ ----
  games() {
    if (this.sheets) return this.sheets.records(this);
    const L = this.saves;
    return `<h2>Games</h2><form data-form="save"><h3>Save</h3><input type="text" name="name" data-keep="name" maxlength="60" autocomplete="off" aria-label="Name" value="${esc(this.game.saveName || `Marrable, ${when(this.w.t)}`)}"><button class="go first">Save</button></form>${this.note ? `<p>${esc(this.note)}</p>` : ''}<h3>Saved</h3>${!L ? '<p>Looking</p>' : L.length ? L.map(s => `<button class="pick" data-load="${esc(s.name)}"><span>${new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${new Date(s.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>${esc(s.name)}${this.sure === s.name ? '<small>Press again to load. Anything unsaved is lost.</small>' : ''}</button>`).join('') : '<p>None.</p>'}<h3>Begin again</h3><button class="go" data-press="fresh">${this.sure === ' fresh' ? 'Yes, begin again' : 'New game'}</button><h3>Keys</h3><dl>${[
      ['Move', 'Drag, or W A S D'],
      ['Nearer, further', 'Wheel, or + and −'],
      ['Turn and tilt', 'Right drag, or Q E and R F'],
      ['North to the top', 'N'],
      ['Map', 'M'],
      ['Pause', 'Space'],
      ['Play, faster', '1, 2'],
      ['Build, goods, letters', 'B, G, O'],
      ['Cabinet, next to sign', 'C, P'],
      ['Close', 'Esc'],
    ]
      .map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`)
      .join('')}</dl>`;
  }
  async save(name, quiet) {
    try {
      await send('/saves/' + encodeURIComponent(name), { method: 'PUT', body: write(this.w) });
      if (!quiet) {
        this.game.saveName = name;
        this.note = 'Saved.';
      }
    } catch (e) {
      this.note = 'Not saved: ' + e.message;
      if (quiet) this.notice(this.note);
    }
    if (this.what === 'games') {
      this.saves = await (await send('/saves')).json().catch(() => this.saves);
      this.paperwork(true);
    }
  }
  async load(name) {
    if (this.sure !== name) {
      this.sure = name;
      return this.paperwork(true);
    }
    try {
      const text = await (await send('/saves/' + encodeURIComponent(name))).text();
      this.notice(`Opening ${name}`, 0);
      await new Promise(r => setTimeout(r, 60));
      const w = this.game.open(text);
      this.game.saveName = name;
      this.close();
      this.adopt(w);
      this.notice(`${name}, ${when(w.t)}`);
    } catch (e) {
      this.note = stop(`Not loaded: ${e.message}`);
      this.notice('');
      this.sure = null;
      this.paperwork(true);
    }
  }

  // ---- Buttons on these sheets ----
  press(b) {
    const d = b.dataset,
      E = this.w.econ,
      clear = () => {
        this.plot = this.near = this.q = null;
        this.plans.clear();
        this.note = '';
        this.stir();
        this.paperwork(true);
      };
    if (d.cab) return this.cabinet.press(b);
    if (d.tab) {
      this.tab = d.tab;
      this.kit = this.way = null;
      return clear();
    }
    if (d.kit) {
      this.kit = this.kit === d.kit ? null : d.kit;
      this.way = null;
      return clear();
    }
    if (d.way) {
      this.way = this.way === d.way ? null : d.way;
      this.kit = null;
      return clear();
    }
    if (d.job) return this.goTo(d.job);
    if (d.first || d.on) {
      this.act(d.first ? 'putFirst' : 'goOn', d.first ? { site: d.first, before: d.before } : { site: d.on });
      return this.moved();
    }
    if (d.stop) {
      const s = this.w.econ.sites.find(s => s.id === d.stop);
      return (
        s &&
        this.ask({
          act: 'stopWork',
          args: { site: s.id },
          title: `${title(s)}, ${where(this.w, s)}`,
          go: 'Stop the work',
          then: () => this.moved(),
        })
      );
    }
    if (d.road) {
      const L = this.better(this.w.roads[d.road]);
      return this.ask({ ...L[0], ways: L });
    }
    if (d.invite) return this.invite(d.invite);
    if (d.leave) {
      const s = this.w.econ.sites.find(s => s.id === d.leave);
      return this.ask({
        ...{ act: 'giveUp', args: { site: s.id }, go: 'Give it up', then: () => this.moved() },
        title: `${title(s)}, ${where(this.w, s)}`,
      });
    }
    if (d.repay) return this.repay(d.repay);
    if (d.anew) return this.ask(loans.orders(this).anew(d.anew));
    if (d.load) return this.load(d.load);
    if (d.choice !== undefined) {
      const q = this.list[+d.choice]?.[1];
      if (!q) return;
      if (q.build) {
        const p = q.build;
        this.sheet('build');
        this.tab = 'homes';
        this.kit ||= 'cottage';
        this.way = null;
        this.choose(p);
        return;
      }
      return this.ask(q);
    }
    ({
      sites: () => this.game.layers.set('building'),
      frame: () => {
        this.plans.frame();
        setTimeout(() => this.retell(), 1100);
      },
      no: () => {
        if (this.what === 'build') return clear();
        this.q = null;
        this.paperwork(true);
      },
      yes: () => this.yes(),
      outside: () => this.borrow('outside'),
      pool: () => this.borrow('pool'),
      way: () => this.ask({ ...this.q.ways[+d.n], ways: this.q.ways }),
      bond: () => this.ask(loans.within(this, loans.orders(this).bond)),
      face: () => {
        this.face = d.face;
        this.paperwork();
      },
      dues: () =>
        this.ask({
          act: 'dues',
          args: { due: E.market?.due ?? 0.5 },
          title: 'Market dues',
          go: 'Set',
          fields: [
            {
              key: 'due',
              label: 'A pitch, a month',
              lo: 0,
              hi: 2,
              step: 0.05,
              show: v => (v ? sterling(v) : 'Nothing'),
            },
          ],
        }),
      rates: () =>
        this.ask(
          this.sheets
            ? {
                act: 'rates',
                args: { rate: Math.round((E.rates || 0) * 480) / 480 },
                title: 'Rates',
                go: 'Set',
                fields: [{ key: 'rate', label: 'In the pound', lo: 0, hi: 1, step: 1 / 480, show: shillings }],
              }
            : {
                act: 'rates',
                args: { rate: Math.round((E.rates || 0) * 80) / 80 },
                title: 'Rates',
                go: 'Set',
                fields: [{ key: 'rate', label: 'In the pound', lo: 0, hi: 1, step: 1 / 80, show: shillings }],
              },
        ),
      roads: () =>
        this.ask({
          act: 'spend',
          args: { roads: Math.round(E.budget?.roads || 0) },
          title: 'Roads',
          go: 'Set',
          fields: [
            {
              key: 'roads',
              label: 'A month',
              lo: 0,
              hi: Math.max(50, Math.round((E.roadsNeed || 100) * 2.5)),
              step: 5,
              show: pounds,
            },
          ],
        }),
      fresh: () => {
        if (this.sure !== ' fresh') {
          this.sure = ' fresh';
          return this.paperwork(true);
        }
        this.close();
        this.game.saveName = null;
        this.adopt(this.game.fresh());
      },
    })[d.press]?.();
  }
  // To a thing, with its sheet open. A road lies between two places, so it is the map that shows it
  turnTo(sel) {
    this.select(sel);
    sel.road ? this.along(sel.road) : this.visit(sel);
  }
  // To where a job lies.
  goTo(id) {
    const s = this.w.econ.sites.find(s => s.id === id),
      at = s && lies(this.w, s);
    if (at) this.turnTo(at);
  }
  along(road) {
    const { game, w } = this,
      P = w.roads[road].pts,
      X = P.map(p => p[0]),
      Y = P.map(p => p[1]),
      [W, H] = game.cam.size(),
      span = L => Math.max(...L) - Math.min(...L),
      mid = L => (Math.max(...L) + Math.min(...L)) / 2;
    game.cam.hooks.leave(
      mid(X),
      mid(Y),
      Math.max(game.cam.fit(), Math.min(1, (0.38 * W) / (span(X) + 1), (0.6 * H) / (span(Y) + 1))),
    );
  }
  moved() {
    this.game.layers.now = null;
    this.changed(true);
    this.stir();
  } // the queue has changed, which the layers can't see
  submit(form) {
    if (form.dataset.form === 'save') this.save(form.elements.name.value.trim() || 'Marrable');
  }
}
export const ROAD = {
  road: 'Made road',
  metalled: 'Hard stone',
  track: 'Track',
  marsh: 'Marsh track',
  rail: 'Railway',
};
const stop = s => (/[.?!]$/.test(s || '') ? s : (s || '') + '.');
