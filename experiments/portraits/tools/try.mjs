// A quick look while a style is being made.   node try.mjs <style> [px] [who,who] writes work/try-<style>.png
import { open } from './page.mjs';
const [id, px = '2', who = 'finance,staff'] = process.argv.slice(2);
const p = await open({ gpu: ['model', 'medal', 'made'].includes(id) });
await p.run(
  async (id, px, who) => {
    const F = '/experiments/prototype/page/fonts/';
    await Promise.all([['OS', 'OldStandard-Regular.ttf'], ['OSB', 'OldStandard-Bold.ttf'], ['OSI', 'OldStandard-Italic.ttf'], ['Petit', 'PetitFormalScript-Regular.ttf']].map(async ([n, f]) => document.fonts.add(await new FontFace(n, `url(${F}${f})`).load())));
    const { STYLES } = await import('/experiments/portraits/styles/index.mjs'),
      { sitter, ORDER, PEOPLE } = await import('/experiments/portraits/sitter.mjs'),
      st = STYLES[id],
      c = document.createElement('canvas'),
      get = (k) => (st.own ? { key: k, ...PEOPLE[k] } : sitter(k));
    c.width = Math.max(who.length * (240 * px + 10), 5 * 122 + 5 * 72);
    c.height = 300 * px + 160;
    const x = c.getContext('2d');
    x.fillStyle = '#b9a988';
    x.fillRect(0, 0, c.width, c.height);
    let X = 0;
    const T = performance.now();
    for (const k of who) (x.drawImage(await st.draw(await get(k), 240, 300, px), X, 0), (X += 240 * px + 10));
    console.log(Math.round((performance.now() - T) / who.length), 'ms for one of 240 x 300 at', px);
    X = 5;
    for (const k of ORDER) (x.drawImage(await st.draw(await get(k), 110, 140, 1), X, 300 * px + 10), (X += 122));
    for (const k of ORDER) (x.drawImage(await st.draw(await get(k), 62, 76, 1), X, 300 * px + 10), (X += 72));
    await save(`work/try-${id}.png`, c);
  },
  id,
  +px,
  who.split(','),
);
await p.close();
