// Building goes on: the customer pays month by month, and what is finished is handed over.
import { remember } from '../../core/looks.mjs';
import * as R from '../../record.mjs';
import { pounds } from '../index.mjs';
import { count, nameOf, news, pay, r2, tell } from '../money.mjs';
import { finish } from '../owners.mjs';
import { begun, delivered } from '../renewal.mjs';

function sites(w, G, craft) {
  // building work under way: the customer pays the men and the brickworks month by month, and the job stops if they
  // can't
  const E = w.econ;
  begun(w, craft);
  for (const s of [...E.sites]) {
    if (s.other > 0 && s.at > 0) {
      const x = pay(
        w,
        s.payer,
        'outside',
        Math.min(s.other, s.otherAll * Math.max(0.1, s.at / (s.workAll || s.at))),
        'timber, slate and glass',
      );
      s.other -= x;
      s.paid += x;
    }
    const why = G.get(s)?.why;
    if (s.at < 0.5 && s.work > 0.5 && why !== 'held' && why !== 'papers') {
      s.stopped = (s.stopped || 0) + 1;
      if (s.stopped === 3 && why !== 'gang' && (why === 'money' || s.work < s.workAll))
        news(
          w,
          `Building has stopped at ${s.what || 'a site'} in ${w.places[s.place].name}: ${why === 'money' ? `${nameOf(w, s.payer)} has no money for it` : 'no builders to be had'}`,
          { place: s.place, plot: s.plot },
        );
      else if (s.stopped === 3 && s.payer === 'administration')
        news(
          w,
          why === 'gang'
            ? `No gang has been free yet for ${s.what || 'our work'} in ${w.places[s.place].name}`
            : `No builders have come yet for ${s.what || 'our work'} in ${w.places[s.place].name}. They are busy on work agreed earlier`,
          { place: s.place, plot: s.plot },
        );
    } else s.stopped = 0;
    if (s.work > 0.01 || s.brick > 0.5) {
      if (s.work <= 0.01) s.work = 0.02;
      continue;
    }
    E.sites = E.sites.filter(o => o !== s);
    const f = w.firms[s.firm];
    if (s.kind === 'grow' && f) {
      f.size = r2(f.size * (1 + s.add));
      f.plant *= 1 + s.add;
      news(w, `${f.name} has finished building on`, { firm: f.id, place: f.place });
    }
    if (s.kind === 'building') {
      const p = w.plots[s.plot];
      if (p.building || p.gone != null) continue;
      const b = R.build(
        w,
        s.plot,
        {
          kit: s.kit,
          ...(s.seed != null ? { seed: s.seed } : {}),
          homes: s.homes || 0,
          use: s.use,
          ...(s.firm ? { firm: s.firm } : {}),
          ...(s.name ? { name: s.name } : {}),
          ...(s.own ? { own: true } : {}),
          made: s.made,
          state: { empty: s.homes ? 0.1 : 0, settled: 0 },
        },
        `${nameOf(w, s.payer)} had it built for ${pounds(s.paid)}`,
      );
      remember(w, b);
      b.cost = Math.round(s.paid);
      if (s.homes) b.vacated = w.t;
      if (w.plots[s.plot].lease?.to === s.payer) b.owner = s.payer;
      if (f) {
        if (s.start) pay(w, s.payer, 'firm:' + f.id, s.start, 'money to start');
        f.building = b.id;
        f.built = b.built;
        f.open = true;
        f.since = w.t;
        news(w, `${f.name} has opened`, { firm: f.id, place: f.place });
      }
      if (!s.homes || s.payer === 'administration')
        news(w, `Finished in ${w.places[s.place].name}: ${s.what || 'a ' + s.kit}`, {
          place: s.place,
          plot: s.plot,
          building: b.id,
        });
    }
    if (s.kind === 'road') {
      const l = w.roads[s.road];
      Object.assign(l, s.to);
      news(w, `The road from ${w.places[l.a].name} to ${w.places[l.b].name} is finished`, { road: l.id });
    }
    if (s.kind === 'down') {
      const b = w.buildings[s.building];
      // Somebody may have moved in since it was ordered
      if (b && b.gone == null && !b.people) {
        if (b.firm && w.firms[b.firm]?.building === b.id) w.firms[b.firm].building = null;
        R.clear(w, b.id, 'the Administration had it pulled down');
      }
    }
    if (s.kind === 'mend') {
      R.alter(w, s.building, { ruin: 0, vac: false }, 'repaired');
      tell(
        w,
        'mended ' + s.place,
        n =>
          n > 1
            ? `${count(n)} buildings in ${w.places[s.place].name} have been repaired`
            : `A building in ${w.places[s.place].name} has been repaired`,
        { place: s.place, building: s.building },
      );
    }
    finish(w, s);
    delivered(w, s);
    if (s.name === 'Reading room') E.at[s.place].room = w.t || 1;
    if (s.kind === 'streets') {
      for (const p of s.plots) delete w.plots[p].rough;
      news(w, `${s.plots.length} new plots are ready to build on in ${w.places[s.place].name}`, {
        place: s.place,
        plot: s.plots[0],
        plots: s.plots,
      });
    }
  }
}

export default {
  writes: [
    'buildings',
    'econ.at',
    'econ.farms',
    'econ.flows',
    'econ.news',
    'econ.relief',
    'econ.sites',
    'fields',
    'firms',
    'log',
    'next',
    'parties',
    'plots',
    'roads',
    'streets',
  ],
  run(w, { gangs, craft }) {
    sites(w, gangs, craft);
  },
};
