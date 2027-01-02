// Every style that can be asked for. draw(sitter, width, height, pixels for each) gives a canvas with the whole object:
// card, mount, frame and all.
import { engrave } from './engraving.mjs';
import { blueprint, cabinet, halftone, onPaper, tinted } from './photo.mjs';
import { charcoal, wash } from './drawn.mjs';
import { made, medal, model } from './made.mjs';
import { miniature, oil } from './painted.mjs';
import { caricature, litho, woodcut } from './printed.mjs';
import { silhouette } from './silhouette.mjs';

const cutOn = (o) => (s, W, H, px) =>
  onPaper(engrave(s, W, H, { px, over: px > 2 ? 1.5 : px > 1 ? 2.5 : 4, pitch: (H > 200 ? (px > 1 ? 2.3 : 2.8) : H > 90 ? 2.4 : 2.25) * px, cross: H > 90, ...o }), px, { paper: [0.91, 0.875, 0.79] });
export const STYLES = {
  cabinet: { title: 'Cabinet card', draw: cabinet },
  tinted: { title: 'Photograph coloured by hand', draw: tinted },
  blueprint: { title: 'Blueprint photograph', draw: blueprint },
  halftone: { title: 'Newspaper halftone', draw: halftone },
  engraving: { title: 'Wood engraving', draw: cutOn({}) },
  charcoal: { title: 'Charcoal and white chalk', draw: charcoal },
  wash: { title: 'Pen and wash', draw: wash },
  miniature: { title: 'Miniature on ivory', draw: miniature },
  oil: { title: 'Small oil painting', draw: oil },
  woodcut: { title: 'Bold woodcut', draw: woodcut },
  cigarette: { title: 'Cigarette card', draw: litho },
  caricature: { title: 'Caricature from a weekly', draw: caricature },
  silhouette: { title: 'Cut in black paper', draw: silhouette, own: true },
  model: { title: 'Modelled and rendered', draw: model, own: true, gpu: true },
  made: { title: 'Made from parts, cut in wood', draw: made, own: true, gpu: true },
  medal: { title: 'Bronze plaquette', draw: medal, own: true, gpu: true },
};
