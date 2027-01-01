// node experiments/prototype/gpu.mjs node experiments/prototype/trade/look.mjs
import { drive, OUT } from '../page/drive.mjs';
import { load } from '../world/make.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
await load(1);
fs.mkdirSync(path.join(OUT, 'trade'), { recursive: true });
const url = pathToFileURL(path.join(import.meta.dirname, 'page.html'));
url.searchParams.set('months', '24');
const browser = await drive(url.href, {
  w: 1360,
  h: 960,
  flags: ['--allow-file-access-from-files', '--hide-scrollbars'],
  limit: 80,
});
const { run, ask, shot, until, nap } = browser;
try {
  await until(() => !!window.tradeTest, 30000);
  for (const width of [1360, 420]) {
    await ask('Emulation.setDeviceMetricsOverride', { width, height: 960, deviceScaleFactor: 1, mobile: false });
    for (const [view, id] of [
      ['web', 'cloth'],
      ['offers', 'pallister'],
    ]) {
      await run(
        (view, id) => {
          tradeTest.show(view, id);
        },
        view,
        id,
      );
      await nap(150);
      await shot('trade/' + view + '-' + width);
      const errors = await run(() => {
        const body = document.querySelector('main:not([hidden]) .body');
        return [body.scrollWidth - body.clientWidth, /undefined|NaN|\[object/.test(body.innerText)];
      });
      assert.deepEqual(errors, [0, false], view + ' ' + width + ' overflow / missing values');
    }
  }
  const result = await run(() => {
    const { show, step, w } = tradeTest,
      $ = s => document.querySelector(s);
    const range = $('[data-slider]');
    range.value = 0.75;
    range.dispatchEvent(new Event('input', { bubbles: true }));
    range.focus();
    const body = $('#offers .body');
    body.scrollTop = 108;
    step();
    const stayed = [document.activeElement.dataset.slider, body.scrollTop, $('[data-slider]').value];
    $('[data-send]').click();
    const answer = $('.talks .reply')?.innerText;
    show('web', 'coal');
    $('[data-mode="2"]').click();
    step();
    const trace = $('.report').innerText;
    show('offers');
    return { stayed, answer, trace: trace.includes('Without coal'), month: w.t };
  });
  console.log(result);
  assert.deepEqual(result.stayed, ['give-0-share', 108, '0.75']);
  assert.ok(result.answer && result.trace);
  const tested = await run(() => {
    const { show, step, w } = tradeTest,
      $ = s => document.querySelector(s);
    const change = (sel, value) => {
      const b = $(sel);
      b.value = value;
      b.dispatchEvent(new Event('change', { bubbles: true }));
    };
    show('offers');
    const ids = [...$('[data-owner]').options].map(o => o.value).filter(Boolean);
    for (const id of ids) {
      change('[data-owner]', id);
      if (/NaN|undefined/.test($('.talks').innerText)) throw Error(id);
    }
    show('offers', 'averill');
    change('[data-add="give"]', 0);
    if (!$('[data-slider]')) throw Error('Could not add term');
    $('[data-remove]').click();
    show('web', 'iron');
    change('[data-place]', 'holm');
    $('[data-mode="1"]').click();
    const body = $('#web .body');
    body.scrollTop = 206;
    step();
    if (body.scrollTop !== 206 || $('[data-pick]').value !== 'iron' || $('[data-place]').value !== 'holm')
      throw Error('Lost position');
    return ids.length;
  });
  console.log('Opened', tested, 'owners');
  await ask('Emulation.setDeviceMetricsOverride', { width: 1280, height: 840, deviceScaleFactor: 1, mobile: false });
  await run(() => tradeTest.show('web', 'meat'));
  await nap(100);
  await shot('trade/worth');
  await run(() => {
    tradeTest.show('offers');
    for (let i = 0; i < 12 && !document.querySelector('[data-decline]'); i++) tradeTest.step();
  });
  await shot('trade/mail');
  const replies = await run(() => {
    const $ = s => document.querySelector(s),
      { show, step, w } = tradeTest;
    const select = (side, label) => {
      const s = $('[data-add="' + side + '"]');
      s.value = [...s.options].find(o => o.text === label).value;
      s.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const amount = (side, x) => {
      const slider = $('[data-slider="' + side + '-0-amount"]');
      slider.value = x;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    };
    show('offers', 'averill');
    select('ask', 'Money now');
    amount('ask', 700);
    $('[data-send]').click();
    const no = $('.reply').innerText;
    select('give', 'Money each month');
    amount('give', 5);
    $('[data-send]').click();
    const counter = $('.reply').innerText;
    $('[data-take]').click();
    $('[data-send]').click();
    const yes = $('.reply').innerText;
    step();
    $('[data-leave]').click();
    $('[data-break]').click();
    return { no, counter, yes, state: w.trade.bargains.at(-1).state };
  });
  console.log(replies);
  assert.ok(
    replies.no.includes('Reply') &&
      replies.counter.includes('Counteroffer') &&
      /agree|accept|objection/.test(replies.yes) &&
      replies.state === 'we broke',
  );
  assert.ok(!browser.log.some(x => /^uncaught/.test(x)));
} finally {
  await browser.close();
}
