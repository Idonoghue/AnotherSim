# 06 Eras and art

## History as a price

You want no gamey unlocks, and you want 150 years of change. Both work if three things are kept apart.

| Kind | Example | Rule |
|---|---|---|
| **Institutions** | Zoning, civil service, a health board | Always available. Price and staff quality depend on the date |
| **Technology** | Electric light, motor traffic, antibiotics | Arrives from the Outside at a rough date, costs money to adopt, and keeps working only while parts and skilled staff can be had |
| **Scale** | Bigger buildings, more services | Never gated. Demand and finance decide |

Founding an institution before its time:

```
mandate cost = base × (1 + years early / 15)
staff skill  = normal × max(0.4, 1 − years early / 60)
```

Real first dates anchor "on time". They are US dates, used only for tuning. The game never mentions them.

| Institution | Anchor |
|---|---|
| Fully paid fire department | Cincinnati, 1853 |
| Permanent city planning commission | Hartford, 1907 |
| Appointed city manager | Staunton, 1908 |
| Comprehensive zoning code | New York City, 1916 |
| State programme of bonds and tax breaks to lure factories | Mississippi, 1936 |

**Zoning from the first minute.** The brush is always there. In 1900 it marks plats and deed covenants, which are cheap and easily ignored. Founding a zoning code makes the same brush binding.

## Start years

The start year decides which fates are plausible, so it works as a campaign selector.

| Start | Runs to about | Character | Fates that fit |
|---|---|---|---|
| 1850 | 1930 | Rail boom, epidemics, panics | Pandemic, Long Winter, Fracture |
| **1900 (v1)** | **1980** | **Streetcars, cars, postwar boom, factory closures** | **Pandemic, Long Winter, Fracture, Exchange** |
| 1950 | 2030 | Suburbs, highways, decline | Exchange, Long Summer, Fracture |
| 2000 | 2080 | Mature region, services, automation | Quiet End, Long Summer, Pandemic |

"Runs to about" covers the first cycle. After that the region carries on without a calendar limit, and technology levels off in a near-future state. In v1 the first break stops new technology arriving, so everything afterwards is built, patched or salvaged from the same kits. See [10](10-the-long-game.md).

1900 to 1980 ships first. It holds the best visual range for the SimCity 4 style, and the boom and the bill fall in the right order. Selling a free choice of any year would mean building all four rows at once.

## What makes the SimCity 4 look

- **Fixed camera.** Buildings were modelled in detail, rendered to sprites, and placed on simple geometry. Its building tool renders each model from 4 rotations at 5 zoom levels, day and night: 40 images.
- **Detail on detail.** Artist Ocean Quigley described the approach as piling up detail so there is something to see at every zoom.
- **Rooftops do the work.** From above, tanks, vents, skylights and signs give character.
- **Grime and warm light.** Muted, slightly dirty materials, strong shadows, and a night view worth waiting for.
- **Mixed generations.** Old brick next to new glass, because buildings persist.

## Procedural pipeline

Generate detailed 3D buildings with rules, then render them to sprites on the player's machine. The result keeps the fixed-camera look and allows endless variety and new states.

1. **Plot.** Blocks are divided into lots by era and land value.
2. **Mass.** A shape grammar picks form and height from use, class, era and floor area.
3. **Facade.** Walls split into floors, bays and openings, filled from a kit of parts.
4. **Roof and clutter.** Tanks, stairs, signs, washing lines, yards.
5. **Age and state.** Weathering, extensions, boarded windows, burns, snow, barricades.
6. **Bake.** Render colour, normals, depth and night lights into an atlas at the current rotation.

Shape grammars for buildings have been established since Müller and colleagues' 2006 paper, so this is proven ground. Recent neural work is better suited to helping author kits offline than to running in the game. If AI-made assets ship, check Steam's disclosure rules.

**Step 5 is the best reason to go procedural.** With authored sprites, showing a decaying or frozen region means redrawing everything. With rules, every building already has those versions, so the art supports the turn.

### Memory

At 256 × 384 pixels, one building at one rotation takes about 0.33 MB with compressed lighting data.

| Case | Memory |
|---|---|
| 300 buildings on screen at closest zoom | about 100 MB |
| 4,000 variants, one rotation | about 1.3 GB |
| 4,000 variants, all four rotations | about 5.2 GB |

So bake on demand, keep only the current rotation, and stream by zoom.

### Procedural is not free

A kit covers one use, one class and one era. The full 1900 to 1980 range needs about 4 uses × 3 classes × 3 eras = 36 kits. At a guessed 30 parts each, that is around 1,000 parts. Version 1 ships one era: 12 kits, about 360 parts.

Since agents will build this, parts should be code (parametric windows, cornices, tanks), not modelled files. That suits the pipeline, but taste is the risk: agents can check that a part renders, not that a street looks right. Expect to judge many contact sheets yourself.

The second risk is sameness: endless buildings that are all different and all alike. Defences:

- **Streets, not buildings, are the unit.** Rules act on whole block faces: rows, corners, gaps.
- **About 40 authored landmarks.** Stations, town halls, mills, bridges. Players navigate by these.
- **Company marks.** Hallam Steel's buildings look like Hallam Steel's.
- **Neighborhood identity.** Each neighborhood limits its palette and materials when founded.

## How the acts look

| | Act I | Act II | Act III |
|---|---|---|---|
| Light | Warm, long shadows | Flatter | Set by the fate |
| Buildings | New, scaffolds, bright signs | Faded paint, patched roofs, vacant lots | Boarded, burned, buried, fortified |
| Streets | Filling | Busy or empty by district | Mostly empty |
| Night | Lights spreading | Gaps appearing | Islands of light |

The night view is the emotional chart of the game. A player should be able to flick through 80 years of night views and understand the whole story.

## Interface

- **Three depths.** Glance (map and seven lifelines), Brief (one panel per department), Ledger (every number and its causes). Nothing requires the Ledger, and nothing is hidden from it.
- **Decisions are paper files.** A plan, petition or rule is a file with directors' and members' notes clipped to it, and it stays in the drawer of the street it concerns. Budgets, sliders and map layers stay plain. See [17](17-planning-and-building.md).
- **Era styling without cost to clarity.** Paper and type change by period; layout never does.
- **Colour is never the only signal.** Use patterns and labels on every overlay.
- **Large text and scaling from the first build.** The interface is the leading complaint about Citystate Metropolis and a common one about Shadow Empire.
