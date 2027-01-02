// The cabinet on the desk: a drawer with a folder for each department and the Directive beside it, each folder opened,
// personnel files, minutes to be signed, and the record of what was done. docs/design/36-departments.md, "Where you see
// it".
//   const c = new Cabinet(desk)      made by desk.mjs, which shows c.page() when its sheet is 'cabinet'
//   c.open(at)                       '' the drawer and the Directive, 'finance' one department, 'person:finance' its
//                                    head's file, 'file:works:c:works:3:0' that of somebody who could be had, 'done'
//                                    the record of all, 'done:finance' of one, 'p12' a proposal,
//                                    'clip:works' its small matters together, 'chair:works' who could sit there,
//                                    'caller:c1' the letter of a firm from Outside
//   c.next()                         the paper that asks for attention, or nothing
//   c.waiting                        how many papers there are to sign
//   c.press(button)                  whatever has data-cab, on these papers and on any other sheet (who.mjs)
//   c.changed(input)                 a limit, or how many people
//   c.fit(root), c.dressed(root)     once the html is in the page, before it gets its paper, and after
//   c.beside                         the map beside an open proposal, and the plans on it (beside.mjs)
//   slip(w)                          the paper that asks for attention, for the pile at the left
// It reads the world and changes it only through the door: sign, refuse, leaveTo, brief, size, appoint, dismiss. What a
// sheet looks like is in cabinet.css, drawer.css and proposal.css, its paper in stocks.mjs, its words in words.mjs.
import { act as through } from '../../core/door.mjs';
import { find, office } from './read.mjs';
import { when } from '../words.mjs';
import { drawer } from './drawer.mjs';
import { file, person } from './folder.mjs';
import { moving, toggled, varied } from './alter.mjs';
import { change, handed, minute, most, takes } from './proposal.mjs';
import { asks, clip, paperOf, papers, slip as slipOf, total, ways } from './papers.mjs';
import { draw as drawBars, purse, settle } from './purse.mjs';
import { quoted, rows } from './steps.mjs';
import { Beside } from './beside.mjs';
import { chair, filled } from './chair.mjs';
import { alive, callerOf, callers, cost, look, sheet as called } from './caller.mjs';
import { done } from './done.mjs';
import { draw } from './draw.mjs';
import { first, leave, line, setting } from './who.mjs';
import { playing } from '../portraits/index.mjs';
import { short, sums } from './words.mjs';

for (const f of ['cabinet.css', 'drawer.css', 'proposal.css']) {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL(`./${f}`, import.meta.url);
  document.head.append(css);
}

const seen = new Set(); // proposals that have been looked at, since the page was opened
export const slip = w => slipOf(w, seen);
export const seenProposal = id => seen.has(id);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Cabinet {
  constructor(desk) {
    Object.assign(this, { desk, at: '' });
    playing(() => this.w);
    this.book = { of: '', leaf: 0 };
    this.fresh();
    this.beside = new Beside(this);
    // The letters lie in a panel of their own, which doesn't know these buttons
    document.addEventListener('click', e => {
      const b = e.target.closest?.('.big [data-cab]');
      if (b) this.press(b);
    });
    // A limit, or a number of clerks: the figure moves with the hand, and counts once it is let go
    document.addEventListener('change', e => this.changed(e.target));
    document.addEventListener('input', e => {
      const id = e.target.dataset?.vary;
      if (id && this.proposal) moving(e.target, this.row(id));
    });
    // What lies here is measured for the window it was opened in
    let soon = 0;
    addEventListener('resize', () => {
      clearTimeout(soon);
      soon = setTimeout(() => this.desk.what === 'cabinet' && this.again(), 120);
    });
    // Three boxes are one thing to the keyboard: the arrows go from one to the next
    document.addEventListener('keydown', e => {
      const b = e.target.closest?.('[data-cab][role=radio]'),
        by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (!b || !by) return;
      e.preventDefault();
      e.stopPropagation();
      const L = [...b.closest('[role=radiogroup]').querySelectorAll('[role=radio]')];
      L[(L.indexOf(b) + by + L.length) % L.length].focus();
    });
  }
  get w() {
    return this.desk.w;
  }
  fresh() {
    Object.assign(this, { never: false, upTo: null, limiting: null, choosing: false, mark: '' });
    Object.assign(this, { off: new Set(), own: false, dismissing: false, panel: '', from: 0, terms: null, said: '' });
    // What we want otherwise in the project that lies open, and the amount that is being moved (alter.mjs)
    Object.assign(this, { alter: null, varying: '' });
  }
  open(at = '') {
    this.fresh();
    this.at = at;
    if (/^done/.test(at)) this.book = { of: at.slice(5), leaf: 0 };
    for (const p of this.before) seen.add(p.id);
  }
  get waiting() {
    return papers(this.w).length;
  }
  get proposal() {
    return asks(this.w).find(p => p.id === this.at);
  }
  get clip() {
    return this.at.startsWith('clip:') ? papers(this.w).find(q => q.id === this.at) : null;
  }
  // The firm from Outside whose letter lies open
  get caller() {
    return this.at.startsWith('caller:') ? callerOf(this.w, this.at.slice(7)) : null;
  }
  // The proposals that lie open, and those of them that a signature is for
  get before() {
    return this.clip?.items ?? [this.proposal].filter(Boolean);
  }
  get meant() {
    return this.before.filter(p => !this.off.has(p.id));
  }
  page() {
    const { desk, at, w, never, upTo, off } = this,
      p = this.proposal,
      q = this.clip,
      o = { never, upTo, marks: this.mark };
    if (this.beside.visiting && (p || q)) return this.beside.slip();
    if (p)
      return minute(desk, p, {
        ...o,
        change: this.alter,
        varying: this.varying,
        ways: [...this.beside.ways, ...ways(w, paperOf(w, p.id), p)],
      });
    if (q) return clip(desk, { ...o, paper: q, off, ways: [...this.beside.ways, ...ways(w, q)] });
    if (this.caller && desk.sheets) return called(desk, this.caller, { terms: this.terms, said: this.said, marks: '' });
    const sits = at.startsWith('chair:') && office(w).of[at.slice(6)];
    if (sits && !sits.head && filled()) return chair(desk, at.slice(6), this);
    if (/^done/.test(at)) return done(desk, this.book);
    if (at.startsWith('person:') && office(w).of[at.slice(7)]?.head) return person(desk, at.slice(7), this);
    const [, of, who] = at.match(/^file:(.+?):((?:in|c|d):.+)$/) ?? [],
      one = of && !office(w).of[of]?.head && find(w, who);
    if (one) return person(desk, of, this, one);
    if (office(this.w).of[at]) return file(desk, at, this);
    return drawer(desk, this);
  }
  // What the open paper takes, as bars
  get bars() {
    const { w, proposal: p, caller: f } = this;
    return p
      ? takes(w, p, this.alter)
      : f
        ? cost(w, f, this.terms)
        : this.clip
          ? purse(w, { cost: total(w, this.meant) })
          : [];
  }
  dressed(root) {
    const { w } = this;
    draw(root, w);
    drawBars(root, this.bars, this.at);
    this.beside.show(root);
    const c = this.caller,
      box = root.querySelector('.caller');
    if (c && box) {
      look(c);
      alive(this, box, c);
      this.racked = true;
    } else this.unrack();
    // Whoever has no mouse begins at the sheet that has just come out
    const e = root.querySelector('.cab, .daybook');
    if (!e || root.contains(document.activeElement)) return;
    e.tabIndex = -1;
    e.focus({ preventScroll: true });
  }
  // The stamps go with the letter they came with
  unrack() {
    if (this.racked) this.desk.sheets.offers.put();
    this.racked = false;
  }
  // Before the paper is cut: a sheet that would go under the desk's edge is written a little smaller
  fit(root) {
    // The Directive, a file, a department's own sheet: smaller until it stands above the desk
    for (const e of root.querySelectorAll('.cab [data-room]'))
      for (const k of [1, 0.97, 0.94, 0.91, 0.88, 0.85, 0.82]) {
        e.style.fontSize = e.dataset.f ? e.dataset.f * k + 'px' : k + 'em';
        if (e.scrollHeight <= +e.dataset.room + 2) break;
      }
    // On a folder in the drawer only what nothing stands before: first the second line goes, then the end of the first
    for (const e of this.desk.sheets ? root.querySelectorAll('.folder .in') : []) {
      const fits = () =>
          e.querySelector('.says').lastElementChild.getBoundingClientRect().bottom - e.getBoundingClientRect().top <=
          +e.dataset.deep,
        news = e.querySelector('.news');
      if (!fits()) e.querySelector('.more')?.remove();
      for (let n = news.textContent.length; n > 8 && !fits(); n -= 4) news.textContent = short(news.textContent, n);
    }
    const e = root.querySelector('.cab:not(.chest, .openfile)');
    if (e && !this.desk.sheets) settle(root, this.bars);
    if (!e || !this.desk.sheets) return;
    const room = innerHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk') || 90);
    // It is still sliding in, and measured as if it lay there already
    const slid = root.getBoundingClientRect().top - root.offsetTop;
    let fit = 1;
    const foot = slid + room + (e.matches('.proposal') ? -6 : 2);
    for (fit of [1, 0.95, 0.9, 0.85, ...(e.matches('.proposal') ? [0.8] : [])]) {
      e.style.setProperty('--fit', fit);
      if ([...e.children].every(q => q.getBoundingClientRect().bottom <= foot)) break;
    }
    // Ruled cards and slips are ruled as large as they are written on (stocks: cards.mjs)
    const k = +(fit * (parseFloat(getComputedStyle(e).getPropertyValue('--w')) || 1)).toFixed(3);
    if (k !== 1)
      for (const q of e.querySelectorAll('[data-paper^="index:"], [data-paper^="memo:"]')) q.dataset.paper += '~' + k;
    settle(root, this.bars);
    // The coloured head is printed on the sheet, as high as its words need it
    for (const q of e.querySelectorAll('[data-band]')) q.dataset.paper += '~' + q.querySelector('.band').offsetHeight;
  }
  // Written again with the keyboard where it was
  again() {
    const d = this.desk,
      a = document.activeElement,
      key = e =>
        e && e.dataset.cab + JSON.stringify({ ...e.dataset, paper: 0, laid: 0, want: 0, written: 0, wantInk: 0 }),
      was = a?.dataset?.cab && key(a),
      big = a?.closest?.('.big');
    d.paperwork(true);
    if (big || d.game.offers?.isOpen) d.game.offers?.update(this.w);
    if (was) [...document.querySelectorAll('[data-cab]')].find(e => key(e) === was)?.focus({ preventScroll: true });
  }
  act(name, args, quiet) {
    const r = through(this.w, name, args);
    if (r?.ok === false && !quiet) this.desk.notice(r.why + '.', 6000);
    return r;
  }
  changed(i) {
    const d = i.dataset ?? {};
    if (d.limit)
      this.act('leaveTo', { dept: setting(this.w, d.limit).dept, act: d.limit, set: { set: 'run', upTo: +i.value } });
    else if (d.size) this.act('size', { dept: d.size, want: +i.value });
    else if (d.upto !== undefined) this.upTo = +i.value;
    else if (d.vary) this.alter = varied(this.proposal, this.row(d.vary), +i.value, this.alter);
    else return;
    this.again();
  }
  row(id) {
    return rows(this.w, this.proposal, this.alter).find(r => r.id === id);
  }
  press(b) {
    const d = b.dataset,
      acts = d.acts?.split(',');
    ({
      all: () => this.to(''),
      dept: () => this.to(d.dept),
      done: () => this.to('done'),
      earlier: () => this.to('done:' + d.dept),
      person: () => this.to(d.who ? `file:${d.dept}:${d.who}` : 'person:' + d.dept),
      set: () => {
        if (acts) leave(this.w, acts, d.set);
        else this.act('leaveTo', { dept: d.dept, set: d.set });
        this.again();
      },
      // As its department again
      rule: () => {
        for (const a of acts)
          if (setting(this.w, a).own) this.act('leaveTo', { dept: setting(this.w, a).dept, act: a, set: null });
        this.limiting = null;
        this.again();
      },
      limit: () => {
        this.limiting = this.limiting === d.act ? null : d.act;
        this.again();
      },
      group: () => {
        this.panel = 'group:' + d.group;
        this.limiting = null;
        this.again();
      },
      // The decisions again, in place of what stood there
      decisions: () => {
        this.panel = '';
        this.limiting = null;
        this.choosing = false;
        this.again();
      },
      aim: () => {
        if (d.aim === 'keep' && !d.place) this.choosing = true;
        else {
          this.choosing = false;
          this.act('brief', {
            ...(d.dept ? { dept: d.dept } : {}),
            brief: d.aim ? { aim: d.aim, ...(d.place ? { place: d.place } : {}) } : null,
          });
        }
        this.again();
      },
      aiming: () => {
        this.panel = 'aim';
        this.choosing = false;
        this.again();
      },
      // A gang, and where it could go
      sending: () => {
        this.panel = 'send:' + d.gang;
        this.again();
      },
      station: () => {
        this.act('station', { gang: d.gang, ...JSON.parse(d.to) });
        this.again();
      },
      chair: () => this.to('chair:' + d.dept),
      from: () => {
        this.own = d.from === 'own';
        this.from = 0;
        this.again();
      },
      others: () => {
        this.from = +d.at;
        this.again();
      },
      appoint: () => this.appoint(d.dept, d.who),
      dismiss: () => {
        this.dismissing = !this.dismissing;
        this.again();
      },
      // The chair is empty then, and who could sit in it is the next thing to know
      turnout: () => {
        if (this.act('dismiss', { dept: d.dept })?.ok === false) return this.again();
        this.desk.changed(true);
        this.to('chair:' + d.dept);
      },
      rub: () => {
        this.terms = null;
        this.again();
      },
      tick: () => {
        this.off.has(d.id) ? this.off.delete(d.id) : this.off.add(d.id);
        this.again();
      },
      size: () => {
        this.act('size', { dept: d.dept, want: d.want === '' ? null : +d.want });
        this.panel = d.want === '' ? '' : 'size';
        this.again();
      },
      // To the people of a department whose mod isn't here
      notice: () => {
        this.act('size', { dept: d.dept, want: 0 });
        this.again();
      },
      sift: () => {
        this.book = { of: d.dept, leaf: 0 };
        this.again();
      },
      leaf: () => {
        this.book.leaf = +d.leaf;
        this.again();
      },
      never: () => {
        const much = most(this.w, this.before);
        this.never = !this.never;
        this.upTo ??= much ? first(much) : null;
        this.again();
      },
      handback: () => {
        this.act('handBack', { key: d.key });
        this.again();
      },
      change: () => this.proposal && change(this.desk, this.proposal),
      // A step of a project left out or put back, its amount, and all of it as they have it
      leave: () => {
        this.alter = toggled(rows(this.w, this.proposal, this.alter), this.row(d.row), this.alter);
        this.varying = '';
        this.again();
      },
      vary: () => {
        this.varying = this.varying === d.row ? '' : d.row;
        this.again();
      },
      asbefore: () => {
        this.desk.sheets?.offers?.forget('vary.');
        Object.assign(this, { alter: null, varying: '' });
        this.again();
      },
      place: () => this.beside.near(+d.n),
      visit: () => this.beside.visit(d.place),
      back: () => this.beside.back(),
      refuse: () => this.decide(false),
      sign: () => this.decide(true),
    })[d.cab]?.();
  }
  next() {
    const q = papers(this.w)[0];
    if (q) this.to(q.id);
  }
  to(at) {
    this.desk.open('cabinet', at);
  }
  // Signed, or refused and stamped, one or all that lie in a clip. What was ticked holds from then on
  async decide(yes) {
    const L = this.meant,
      { desk, w } = this;
    if (!L.length || this.busy) return;
    // Signed, a project is left to them with all its steps. Refused, they only don't bring such a project again
    const change = (yes && this.alter) || undefined,
      as = p => (change ? { ...p, args: quoted(w, p, change).args } : p),
      acts = !this.never ? [] : [...new Set(L.flatMap(p => (yes ? handed(as(p)) : p.act)))],
      amount = this.upTo,
      said = [];
    let done = 0;
    for (const p of L) {
      const r = through(w, yes ? 'sign' : 'refuse', { id: p.id, ...(change ? { change } : {}) });
      if (r?.ok === false) said.push(r.why);
      else {
        done++;
        if (yes && L.length === 1 && r?.why) said.push(r.why);
      }
    }
    const tell = () => said.length && desk.notice([...new Set(said)].map(s => s.replace(/\.?$/, '.')).join(' '), 6000);
    if (!done) {
      tell();
      return desk.paperwork(true);
    }
    for (const a of acts)
      this.act('leaveTo', {
        ...{ dept: setting(w, a).dept, act: a },
        set: !yes ? 'hand' : sums(a) && amount != null ? { set: 'run', upTo: amount } : 'run',
      });
    await this.away(yes);
    desk.close();
    desk.changed(true);
    tell();
  }
  // Whoever the Chief of Staff has proposed is signed for, and anybody else is appointed by ourselves
  async appoint(dept, who) {
    const { desk } = this;
    if (this.busy) return;
    const p = asks(this.w).find(p => p.act === 'appoint' && p.args.dept === dept && p.args.who === who),
      r = p ? this.act('sign', { id: p.id }) : this.act('appoint', { dept, who });
    if (r?.ok === false) return this.again();
    await this.away(true);
    desk.changed(true);
    this.to('');
    if (r?.why) desk.notice(r.why.replace(/\.?$/, '.'), 6000);
  }
  // The stamp comes down on a refusal, and the sheet goes back into its drawer
  async away(yes) {
    this.busy = true;
    try {
      await this.going(yes);
    } finally {
      this.busy = false;
    }
  }
  async going(yes) {
    const e = document.querySelector('#side :is(.minute, .caller)'),
      sheets = this.desk.sheets;
    if (!e || !sheets || calm()) return;
    if (!yes) {
      e.insertAdjacentHTML(
        'beforeend',
        `<i class="imprint" data-paper="mark:DECLINED.${when(this.w.t, true).toUpperCase()}.cab" style="left:66%;top:72%;rotate:-6deg"></i>`,
      );
      sheets.dress(e, this.w);
      await new Promise(r => setTimeout(r, 420));
    }
    await Promise.all(
      [...document.querySelectorAll('#side :is(.proposal > *, .files5 > *, .caller > *)')].map(
        (q, i) =>
          q.animate(
            [
              { transform: 'none' },
              { transform: `translateY(${60 + i * 20}px)`, offset: 0.3 },
              { transform: 'translateY(105vh)' },
            ],
            { duration: 430, delay: i * 45, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' },
          ).finished,
      ),
    );
  }
}
export { callers, line };
