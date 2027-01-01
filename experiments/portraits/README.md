# Portraits

Experiments with how the heads of the departments, and whoever could take their place, are to look. Nothing here is used by the game: `prototype/page/portraits/index.mjs` still draws its stand-ins. Once a style is chosen, that file is the one place to change.

All pictures go to `experiments/prototype/out/portraits/`, which isn't in the repository. **No photograph is in the repository**, only numbers: where hair, skin and linen are, and where each photograph can be found.

## The styles

All sit in `styles/` and are asked for in the same way: `STYLES[id].draw(sitter, width, height, pixels)` gives a canvas with the whole object, mount and frame included.

| Style | File | Made from |
|---|---|---|
| `cabinet`, `tinted`, `blueprint`, `halftone` | `photo.mjs` | a photograph |
| `engraving` | `engraving.mjs`, with the lines from `lines.mjs` | a photograph or the modelled head |
| `woodcut`, `cigarette`, `caricature` | `printed.mjs` | a photograph or the modelled head |
| `charcoal`, `wash` | `drawn.mjs` | a photograph |
| `oil`, `miniature` | `painted.mjs` | a photograph |
| `silhouette` | `silhouette.mjs` | numbers only |
| `made` | `made.mjs`, head in `head.mjs` | numbers only |
| `model`, `medal` | `made.mjs` | numbers only. Dropped: a puppet, and crude |

`sitter.mjs` makes a photograph ready once: even tones, no dust, soft masks. Every style starts from there, so one photograph can be a print in the file and a cut in the newspaper.

`compose.mjs` makes people who never lived (the head, hair and dress of one photograph, the eyes, nose and mouth of another) and makes anybody older.

## A new person

1. Find a photograph. `tools/harvest.mjs` goes through the open collection of the Rijksmuseum and keeps only what the museum marks as free, 1880 to 1909, of somebody whose name isn't known. `tools/fetch.mjs` gets it in full size and writes down its source.
2. `tools/measure.swift` finds the eyes, nose, mouth and jaw and cuts the person from the ground. It uses what macOS has built in, offline. Only a Mac can do this step.
3. `tools/prepare.mjs` cuts all to one measure.
4. For a print, a halftone or an engraving that's all: `rough(key)`. For flat colours, somebody draws the areas by hand in `areas.mjs`, about fifty points on a picture with a grid.

```
node experiments/portraits/tools/try.mjs woodcut 2 finance,staff     a quick look
node experiments/portraits/tools/sheet.mjs cabinet engraving         sheets, and in place on the desk
node experiments/portraits/tools/demos.mjs overview people older     the comparisons
```

`made`, `model` and `medal` need the graphics card, so go through `prototype/gpu.mjs`. `sheet.mjs` needs the sketch of the desk (`mock.html` and `cabinet-map-1920.png`) in `prototype/out/mock-from/`.

## Where the five come from

All from the Rijksmuseum, Amsterdam, which marks each with the Public Domain Mark 1.0. They are studio portraits on card, older than 1909. The museum knows no name for any sitter. The studio's name was cut off and a made-up one put under the print.

| Here | Number | Date | Museum's title | Record |
|---|---|---|---|---|
| Finance | RP-F-F23161 | 1891 to 1908 | Portret van een onbekende man met een bril | https://id.rijksmuseum.nl/200330150 |
| Works | RP-F-F27061 | about 1884 to 1900 | Portret van een onbekende man | https://id.rijksmuseum.nl/200654847 |
| Economic Planning | RP-F-F27049 | about 1888 to 1896 | Portret van een onbekende man | https://id.rijksmuseum.nl/200654683 |
| Chief of Staff | RP-F-F23169 | 1882 to 1902 | Portret van een onbekende vrouw | https://id.rijksmuseum.nl/200330158 |
| Candidate | RP-F-F27042 | about 1888 to 1896 | Portret van een onbekende vrouw | https://id.rijksmuseum.nl/200654662 |

The donors for the composites come from the same place; `out/portraits/src/rijks/sources.json` lists them with date, number and licence.

**Look out for:** the museum dates framed pictures by their frame, and some sitters in old frames are plainly from the 1920s. Use loose cards only. A few cards carry an advertisement or a name written on them: leave those.

## What was learnt

- Lines have to be cut for the size they're shown at. A large engraving made small turns to grey dust.
- At 62 x 76 there is only room for the face. `view.mjs` comes closer as the box gets smaller.
- Thin wire glasses vanish in every drawn style, so they are drawn a little stronger for those.
- Composites work when both are turned the same way and lit from the same side. Otherwise half the face goes dark.
- Hair, collar and glasses tell people apart at the smallest size, not the features. Cast for those.
