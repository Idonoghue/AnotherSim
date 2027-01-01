// The edge of the desk along the foot of the window, in place of a bar: a telegraph for the pace, a calendar, a place
// for the stamps while a letter is out, drawers for the tools, the bank's book, the almanac wheel, the sundial and the
// compass. The place's name is on a card at the top left.
// What index.html has is moved here and keeps its ids, so main.mjs goes on as before. Drawn by objects.mjs, written on
// by the inkwell.
import { plan, lean, nameAt, TILT, FACE } from './furniture.mjs';
import { dateAt } from '../words.mjs';
const $ = s => document.querySelector(s),
  el = (tag, o = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(o))
      k === 'html'
        ? (e.innerHTML = v)
        : k === 'data'
          ? Object.assign(e.dataset, v)
          : k in e && k !== 'style'
            ? (e[k] = v)
            : e.setAttribute(k, v);
    e.append(...kids);
    return e;
  };
const wrap = (v, n) => ((v % n) + n) % n;
// 14.25 -> '2.15 in the afternoon'
export const clock = h => {
  const q = (Math.round(wrap(h, 24) * 4) / 4) % 24,
    m = Math.round((q % 1) * 60),
    n = Math.floor(q);
  if (!m && n === 12) return 'Noon';
  if (!m && n === 0) return 'Midnight';
  return `${n % 12 || 12}${m ? '.' + m : ' o’clock'} ${n < 12 ? 'in the morning' : n < 17 ? 'in the afternoon' : n < 21 ? 'in the evening' : 'at night'}`;
};
const LONG = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  season = m =>
    `${['Early', 'The middle of', 'Late'][Math.min(2, Math.floor((m % 1) * 3))]} ${LONG[Math.floor(m) % 12]}`
      .replace('Early', 'Early in')
      .replace('Late', 'Late in');

export function build(game, dress) {
  const box = (id, paper, ...kids) => el('div', { id, ...(paper ? { data: { paper } } : {}) }, ...kids),
    clockEl = $('#clock'),
    date = $('#date'),
    tools = $('#tools');
  clockEl.setAttribute('role', 'group');
  clockEl.setAttribute('aria-label', 'How fast time goes');
  const lever = el('i', { className: 'lever', data: { paper: 'lever:x' } }),
    telegraph = box('telegraph', '', clockEl, lever),
    calendar = box('calendar', '', date);
  date.dataset.paper = 'strip:date';
  clockEl.dataset.paper = 'strip:pace';
  [...clockEl.querySelectorAll('button')].forEach((b, i) =>
    b.replaceChildren(el('span', { textContent: ['Pause', 'Slow', 'Play', 'Fast'][i] })),
  );
  for (const b of tools.querySelectorAll('button')) {
    const t = [...b.childNodes].find(n => n.nodeType === 3);
    if (t) t.replaceWith(el('span', { textContent: t.data.trim() }));
  }
  const count = $('#letters');
  count.className = 'unseen';
  const purse = $('#purse'),
    book = box('book', '', purse),
    compass = $('#compass');
  compass.replaceChildren(el('span', { className: 'rose', data: { paper: 'rose:x' } }));
  const range = (max, step, name) => {
      const i = el('input', { type: 'range', min: 0, max, step });
      i.setAttribute('aria-label', name);
      return i;
    },
    hour = range(24, 0.25, 'Hour of the day'),
    year = range(12, 0.1, 'Time of the year'),
    sun = el('i', { className: 'hand', data: { paper: 'hand:sun' } }),
    arm = el('i', { className: 'hand', data: { paper: 'hand:year' } }),
    stud = el('button', { id: 'follow', type: 'button', title: 'Follow the calendar', data: { paper: 'stud:on' } });
  stud.setAttribute('aria-label', 'Follow the calendar');
  const flat = (...k) => el('div', { className: 'flat' }, ...k);
  const almanac = box('almanac', '', year, flat(arm), stud),
    hold = el('button', { type: 'button', hidden: true }),
    sundial = box('sundial', '', hour, flat(sun), hold),
    say = el('output', { id: 'saying', hidden: true });
  almanac.title = 'The time of the year. Drag the pointer';
  sundial.title = 'The hour of the day. Drag the sun';
  const north = box('north', '', flat(compass));
  const rack = box(
    'rack',
    '',
    el('i', { className: 'base' }),
    ...['AGREED', 'OUR TERMS', 'DECLINED'].map((k, i) => {
      const b = el(
        'button',
        {
          type: 'button',
          className: 'block',
          data: { word: k, act: ['agree', 'terms', 'decline'][i], paper: 'stood:' + k },
        },
        el('span', { textContent: k }),
      );
      b.setAttribute('aria-disabled', 'true');
      b.tabIndex = -1;
      return b;
    }),
  );
  rack.setAttribute('role', 'group');
  rack.setAttribute('aria-label', 'Stamps');
  const garside = el(
    'button',
    { id: 'garside', type: 'button', className: 'slip', data: { paper: 'btn:tag.Ask Garside' } },
    el('span', { textContent: 'Ask Garside' }),
  );
  garside.tabIndex = -1;
  const glass = box('glass', 'glass:x'),
    rail = el(
      'footer',
      { id: 'rail', data: { paper: 'desk:x' } },
      telegraph,
      calendar,
      rack,
      garside,
      book,
      almanac,
      sundial,
      north,
      glass,
      tools,
    ),
    card = el('div', { id: 'card', data: { paper: 'label:x' } }, $('#where')),
    wire = el('div', { id: 'wire', data: { paper: 'wire:x' } }, $('#notice'));
  document.body.append(rail, card, say, wire);
  $('#bar').remove();

  // Everything at its place on the plan, again when the window changes
  let P;
  const waiting = () => (count.hidden ? 0 : +count.textContent || 0);
  function place() {
    P = plan(innerWidth, innerHeight);
    const { s: k } = P,
      px = v => Math.round(v * 10) / 10 + 'px',
      put = (e, q, h, y = P.y) => {
        e.style.cssText = `left:${px(q.x - q.w / 2)};top:${px(y - h / 2)};width:${px(q.w)};height:${px(h)};--lean:${lean(P, q.x).toFixed(3)}`;
      };
    document.documentElement.style.setProperty('--s', k);
    document.documentElement.style.setProperty('--desk', px(P.H));
    document.documentElement.style.setProperty('--raise', px(P.foot - P.H));
    rail.style.cssText = `height:${Math.ceil(P.foot)}px;--raise:${px(P.foot - P.H)}`;
    put(telegraph, P.at.pace, P.tele.R * TILT + 8 * k, P.tele.y + 4 * k - (P.tele.R * TILT) / 2);
    telegraph.style.setProperty('--r', P.tele.R + 'px');
    put(calendar, P.at.date, 38 * k);
    put(rack, P.at.rack, 56 * k, P.y - 8.4 * k);
    rack.firstChild.dataset.paper = `rack:${lean(P, P.at.rack.x).toFixed(3)}`;
    put(garside, P.at.tray, 27 * k, P.y + 2 * k);
    put(book, P.at.book, 38 * k);
    for (const [e, q] of [
      [almanac, 'year'],
      [sundial, 'hour'],
      [north, 'north'],
    ]) {
      const z = P.dial[q].R * FACE * 2;
      put(e, { x: P.at[q].x, w: z }, z, P.dial[q].y);
    }
    drawers();
    glass.style.height = Math.ceil(P.foot) + 'px';
    dress(document.body, game.world);
  }
  function drawers() {
    let changed = false;
    for (const b of tools.querySelectorAll('button')) {
      const id = b.dataset.open || 'map',
        q = P.drawers.find(q => q.id === id),
        on = b.classList.contains('on'),
        at = nameAt(P, q, on),
        p = `drawer:${id}.${on ? 'open' : 'shut'}.${id === 'offers' ? waiting() : b.dataset.n || 0}`;
      b.style.cssText = `left:${q.a}px;width:${Math.round(q.b - q.a)}px;height:${Math.ceil(P.foot - P.front)}px;--x:${at.x.toFixed(1)}px;--y:${at.y.toFixed(1)}px;--lean:${at.lean.toFixed(3)}`;
      if (b.dataset.paper !== p) {
        b.dataset.paper = p;
        changed = true;
      }
    }
    tools.style.top = P.front + 'px';
    return changed;
  }
  let calmDown = 0;
  addEventListener('resize', () => {
    clearTimeout(calmDown);
    calmDown = setTimeout(place, 120);
  });
  // The desk comes up a little when a drawer is wanted, and sinks again
  let up = false,
    sink = 0;
  const near = on => {
    if (on === up) return;
    up = on;
    rail.classList.toggle('near', on);
  };
  addEventListener(
    'pointermove',
    e => {
      if (e.buttons) return;
      const y = innerHeight - e.clientY,
        over = up ? y < P.foot + 6 : y < P.H - P.front && e.target.closest?.('#rail');
      clearTimeout(sink);
      if (over) near(true);
      else if (
        up &&
        !tools.contains(document.activeElement?.matches?.(':focus-visible') ? document.activeElement : null)
      )
        sink = setTimeout(() => near(false), 160);
    },
    { passive: true },
  );
  tools.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible')) near(true);
  });
  tools.addEventListener('focusout', () => {
    sink = setTimeout(() => near(false), 160);
  });

  // ---- The hour and the time of the year. They change what is seen, never the accounts ----
  let at = { hour: null, season: null },
    hush = 0;
  const sky = o => {
      const v = game.view;
      if (!v?.sky) return null;
      try {
        return v.sky(o);
      } catch (e) {
        console.warn('Sky: ' + e.message);
        return null;
      }
    },
    now = () => dateAt(game.world.t).month + (game.part || 0);
  const set = (e, v) => {
      const s = v + 'deg';
      if (e.style.getPropertyValue('--a') !== s) e.style.setProperty('--a', s);
    },
    follow = on => {
      stud.setAttribute('aria-pressed', on);
      const p = on ? 'stud:on' : 'stud:off';
      if (stud.dataset.paper !== p) {
        stud.dataset.paper = p;
        dress(almanac, game.world);
      }
    };
  const point = () => {
    set(sun, (at.hour - 12) * 15);
    hour.value = at.hour;
    hour.setAttribute('aria-valuetext', clock(at.hour));
    const m = at.season ?? now();
    set(arm, m * 30);
    year.value = m;
    year.setAttribute('aria-valuetext', at.season == null ? 'Following the calendar' : season(m));
    follow(at.season == null);
  };
  const tell = (e, text) => {
    const b = e.getBoundingClientRect();
    say.textContent = text;
    say.hidden = false;
    say.style.left =
      Math.min(innerWidth - say.offsetWidth - 12, Math.max(12, b.left + b.width / 2 - say.offsetWidth / 2)) + 'px';
    clearTimeout(hush);
    hush = setTimeout(() => {
      say.hidden = true;
    }, 1600);
  };
  const turnHour = h => {
      at.hour = wrap(h, 24);
      sky({ hour: at.hour });
      point();
      tell(sundial, clock(at.hour));
    },
    turnYear = m => {
      at.season = m == null ? null : wrap(m, 12);
      sky({ season: at.season });
      point();
      tell(almanac, m == null ? 'Following the calendar' : season(at.season));
    };
  const drag = (e, f) => {
    const go = v => {
      const b = e.getBoundingClientRect(),
        x = v.clientX - b.left - b.width / 2,
        y = v.clientY - b.top - b.height / 2;
      if (Math.hypot(x, y) > 5) f(Math.atan2(x, -y) / (2 * Math.PI));
    };
    e.addEventListener('pointerdown', v => {
      if (v.button || v.target.closest('button')) return;
      e.setPointerCapture(v.pointerId);
      e.classList.add('held');
      go(v);
    });
    e.addEventListener('pointermove', v => {
      if (e.hasPointerCapture(v.pointerId)) go(v);
    });
    for (const k of ['pointerup', 'pointercancel']) e.addEventListener(k, () => e.classList.remove('held'));
  };
  for (const [e, f] of [
    [sundial, () => clock(at.hour)],
    [almanac, () => (at.season == null ? `${LONG[Math.floor(now())]}, by the calendar` : season(at.season))],
  ])
    e.addEventListener('pointerenter', () => {
      if (at.hour != null) tell(e, f());
    });
  drag(sundial, t => turnHour(Math.round((12 + t * 24) * 4) / 4));
  drag(almanac, t => turnYear(Math.round(wrap(t, 1) * 120) / 10));
  hour.oninput = () => turnHour(+hour.value);
  year.oninput = () => turnYear(+year.value);
  stud.onclick = e => {
    e.stopPropagation();
    turnYear(at.season == null ? now() : null);
  };

  // When the day goes round by itself (ROUND in view/index.mjs) the sun on the dial goes with it, and is set by hand as
  // ever: the day goes on from there. The catch in the middle holds it: up, it goes; pressed in, it stands.
  const face = on => {
    const d = 2,
      c = el('canvas', { width: 18 * d, height: 18 * d }),
      x = c.getContext('2d');
    x.scale(d, d);
    const g = x.createRadialGradient(on ? 6.5 : 10.5, on ? 6 : 11, 0, 9, 9, 8);
    g.addColorStop(0, on ? '#fdf0c2' : '#c39a4c');
    g.addColorStop(0.7, on ? '#cda04a' : '#9a7430');
    g.addColorStop(1, '#5c3f14');
    if (on) {
      x.shadowColor = 'rgba(20,12,4,.6)';
      x.shadowBlur = 4;
      x.shadowOffsetY = 2;
      x.shadowOffsetX = 1;
    }
    x.fillStyle = g;
    x.beginPath();
    x.arc(9, 9, 7, 0, 7);
    x.fill();
    x.shadowColor = 'transparent';
    x.strokeStyle = on ? 'rgba(50,30,6,.55)' : 'rgba(30,16,2,.75)';
    x.lineWidth = 0.9;
    x.beginPath();
    x.arc(9, 9, 6.6, on ? 0 : 3, on ? 7 : 5.7);
    x.stroke();
    x.strokeStyle = 'rgba(46,28,6,.85)';
    x.lineWidth = 1.2;
    x.beginPath();
    if (on) {
      x.arc(9, 9, 3.4, -2.6, 1.7);
      x.moveTo(6.4, 12.9);
      x.lineTo(8.6, 12.3);
      x.lineTo(7.4, 10.5);
    } else {
      x.moveTo(9, 6);
      x.lineTo(9, 12);
    }
    x.stroke();
    return `url(${c.toDataURL()})`;
  }; // an arrow going round, or a bar
  hold.style.cssText =
    'position:absolute;left:50%;top:50%;translate:-50% -50%;width:18px;height:18px;padding:0;border:0;border-radius:50%;z-index:3;background:none center/18px 18px no-repeat;cursor:pointer';
  hold.setAttribute('aria-label', 'Let the day go round');
  const faces = {};
  let going = null;
  const daily = s => {
    if (hold.hidden !== !s.round) hold.hidden = !s.round;
    if (!s.round || going === s.run) return;
    going = s.run;
    hold.setAttribute('aria-pressed', going);
    hold.title = going ? 'Hold the hour' : 'Let the day go round';
    hold.style.backgroundImage = faces[going] ||= face(going);
  };
  hold.onclick = e => {
    e.stopPropagation();
    const s = sky({ run: !going });
    if (s) {
      daily(s);
      tell(sundial, s.run ? 'The day goes round' : `Held at ${clock(s.hour).replace(/^[NM]/, c => c.toLowerCase())}`);
    }
  };
  setInterval(() => {
    if (at.hour == null || document.hidden || sundial.classList.contains('held')) return;
    const s = sky();
    if (!s?.round) return;
    daily(s);
    const by = wrap(s.hour - at.hour + 12, 24) - 12;
    if (Math.abs(by) > 0.01) {
      at.hour = wrap(at.hour + by * (Math.abs(by) < 0.1 ? 1 : 0.25), 24);
      /* a new month moves it a little: the hand glides */ set(sun, ((at.hour - 12) * 15).toFixed(2));
      hour.value = at.hour;
      hour.setAttribute('aria-valuetext', clock(at.hour));
    }
  }, 100);

  // A drawer comes out when its screen is open; the slide goes to its order. Both follow the classes main.mjs sets
  const heed = () => {
    if (P && drawers()) dress(rail, game.world);
    lever.style.setProperty('--n', game.speed ?? 0);
  };
  new MutationObserver(heed).observe(rail, {
    subtree: true,
    attributes: true,
    childList: true,
    characterData: true,
    attributeFilter: ['class', 'hidden', 'data-n'],
  });
  place();
  lever.style.setProperty('--n', 0);
  return {
    // Once a view is there, or a new one after the card dropped the old: give it the hour and the season we have
    sky() {
      const s = sky(at.hour == null ? undefined : { hour: at.hour, season: at.season });
      document.body.classList.toggle('nosky', !s);
      if (s) {
        if (at.hour == null) at = { hour: s.hour, season: s.season ?? null };
        point();
        daily(s);
      }
    },
    tick() {
      if (at.hour != null && at.season == null) {
        const a = Math.round(now() * 30);
        if (arm.style.getPropertyValue('--a') !== a + 'deg') {
          set(arm, a);
          year.value = now();
        }
      }
    },
  };
}
// The date as a leaf of the calendar. Its plain text stays 'Tue 13 September 1904', or 'September 1904' when days fly
// past
export const leaf = s => {
  const m = s.match(/^(\w+) (\d+) (\w+) (\d+)$/);
  if (m) return `<i>${m[1]}</i> <b>${m[2]}</b> <span>${m[3]}</span> <small>${m[4]}</small>`;
  const [a, b] = s.split(' ');
  return `<em>${a}</em> <small>${b}</small>`;
};
