// The cabinet on the desk: one sheet for all departments, one for each, their minutes to be signed, and the day book of
// what was done in our name. docs/design/36-departments.md, "Where you see it".
//   const c = new Cabinet(desk)      made by desk.mjs, which shows c.page() when its sheet is 'cabinet'
//   c.open(at)                       '' all of them, 'finance' one, 'done' the day book, 'p12' a proposal
//   c.next()                         the proposal that asks for attention, or nothing
//   c.press(button)                  whatever has data-cab, on these papers and on any other sheet (who.mjs)
//   c.changed(input)                 a limit, or how many clerks
//   c.fit(root), c.dressed(root)     once the html is in the page, before it gets its paper, and after
//   slip(w)                          the proposal that asks for attention, for the pile at the left
// It reads the world and changes it only through the door: sign, refuse, leaveTo, brief, size. What a sheet looks like
// is in cabinet.css, its paper in stocks.mjs, its words in words.mjs.
import { act as through } from '../../core/door.mjs';
import { office } from '../../sim/departments/index.mjs';
import { when } from '../words.mjs';
import { cabinet, file } from './sheet.mjs';
import { asks, change, handed, minute, quoted, slip as slipOf } from './proposal.mjs';
import { done } from './done.mjs';
import { draw } from './draw.mjs';
import { first, leave, line, setting } from './who.mjs';
import { sums } from './words.mjs';

const css = document.createElement('link');
css.rel = 'stylesheet';
css.href = new URL('./cabinet.css', import.meta.url);
document.head.append(css);

const seen = new Set(); // proposals that have been looked at, since the page was opened
export const slip = w => slipOf(w, seen);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Cabinet {
  constructor(desk) {
    Object.assign(this, { desk, at: '', shown: new Set(), limiting: null, choosing: false });
    this.book = { of: '', leaf: 0 };
    this.fresh();
    // The letters lie in a panel of their own, which doesn't know these buttons
    document.addEventListener('click', e => {
      const b = e.target.closest?.('.big [data-cab]');
      if (b) this.press(b);
    });
    // A limit, or a number of clerks: the figure moves with the hand, and counts once it is let go
    document.addEventListener('change', e => this.changed(e.target));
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
  }
  open(at = '') {
    this.fresh();
    this.at = at;
    if (at === 'done') this.book = { of: '', leaf: 0 };
    if (this.proposal) seen.add(at);
  }
  get proposal() {
    return asks(this.w).find(p => p.id === this.at);
  }
  page() {
    const { desk, at } = this,
      p = this.proposal;
    if (p) return minute(desk, p, { never: this.never, upTo: this.upTo, marks: this.mark });
    if (at === 'done') return done(desk, this.book);
    if (office(this.w).of[at]) return file(desk, at, this);
    return cabinet(desk, this);
  }
  dressed(root) {
    draw(root, this.w, this.proposal);
    // Whoever has no mouse begins at the sheet that has just come out
    const e = root.querySelector('.cab, .daybook');
    if (!e || root.contains(document.activeElement)) return;
    e.tabIndex = -1;
    e.focus({ preventScroll: true });
  }
  // Before the paper is cut: a sheet that would go under the desk's edge is written a little smaller
  fit(root) {
    const e = root.querySelector('.cab');
    if (!e || !this.desk.sheets) return;
    const room = innerHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk') || 90);
    for (const k of [1, 0.95, 0.9, 0.85]) {
      e.style.setProperty('--fit', k);
      if ([...e.children].every(q => q.getBoundingClientRect().bottom <= room + 2)) break;
    }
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
  act(name, args) {
    const r = through(this.w, name, args);
    if (r?.ok === false) this.desk.notice(r.why + '.', 6000);
    return r;
  }
  changed(i) {
    const d = i.dataset ?? {};
    if (d.limit)
      this.act('leaveTo', { dept: setting(this.w, d.limit).dept, act: d.limit, set: { set: 'run', upTo: +i.value } });
    else if (d.size) this.act('size', { dept: d.size, want: +i.value });
    else if (d.upto !== undefined) this.upTo = +i.value;
    else return;
    this.again();
  }
  press(b) {
    const d = b.dataset,
      acts = d.acts?.split(',');
    ({
      all: () => this.to(''),
      dept: () => this.to(d.dept),
      done: () => this.to('done'),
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
        this.shown.has(d.group) ? this.shown.delete(d.group) : this.shown.add(d.group);
        this.again();
      },
      aim: () => {
        if (d.aim === 'keep' && !d.place) this.choosing = true;
        else {
          this.choosing = false;
          this.act('brief', { brief: d.aim ? { aim: d.aim, ...(d.place ? { place: d.place } : {}) } : null });
        }
        this.again();
      },
      size: () => {
        this.act('size', { dept: d.dept, want: d.want === '' ? null : +d.want });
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
        const p = this.proposal,
          amount = quoted(this.w, p).cost || p.args.amount || 0;
        this.never = !this.never;
        this.upTo ??= amount && handed(p).some(sums) ? first(amount) : null;
        this.again();
      },
      handback: () => {
        this.act('handBack', { key: d.key });
        this.again();
      },
      change: () => this.proposal && change(this.desk, this.proposal),
      refuse: () => this.decide(false),
      sign: () => this.decide(true),
    })[d.cab]?.();
  }
  next() {
    const p = asks(this.w)[0];
    if (p) this.to(p.id);
  }
  to(at) {
    this.desk.open('cabinet', at);
  }
  // Signed, or refused and stamped. What was ticked holds from then on
  async decide(yes) {
    const p = this.proposal,
      { desk, w } = this;
    if (!p || this.busy) return;
    // Signed, a project is left to them with all its steps. Refused, they only don't bring such a project again
    const acts = !this.never ? [] : yes ? handed(p) : [p.act],
      amount = this.upTo,
      r = this.act(yes ? 'sign' : 'refuse', { id: p.id });
    if (r?.ok === false) return desk.paperwork(true);
    for (const a of acts)
      this.act('leaveTo', {
        ...{ dept: setting(w, a).dept, act: a },
        set: !yes ? 'hand' : sums(a) && amount != null ? { set: 'run', upTo: amount } : 'run',
      });
    this.busy = true;
    try {
      await this.away(yes);
    } finally {
      this.busy = false;
    }
    desk.close();
    desk.changed(true);
    if (yes && r?.why) desk.notice(r.why.replace(/\.?$/, '.'), 6000);
  }
  // The stamp comes down on a refusal, and the sheet goes back into its drawer
  async away(yes) {
    const e = document.querySelector('#side .minute'),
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
      [...document.querySelectorAll('#side .proposal > *')].map(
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
export { line };
