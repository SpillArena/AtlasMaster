# Performance pass — 2026-11-04

Measured a production build in headless Chromium with 4× CPU throttling at
1365 × 900. The same script loaded the landing page, moved the pointer over
regions, opened Norway → Counties, visited the mode and pace menus, started
a normal click round as a guest, and zoomed and dragged the map.

These are local trace comparisons, not frame-rate guarantees for every device.
Raster time sums work across raster threads and can exceed elapsed wall time.
The idle samples last three seconds; the drag repeats the same wheel event and
30 pointer moves. Startup includes dismissing the consent dialog and a fixed
two-second wait, so its wall-clock duration is not a loading-time metric.

| Measurement | Before | After | Change |
| --- | ---: | ---: | ---: |
| Landing app JavaScript, excluding geographic data, decoded bytes | 862,320 | 600,673 | −30% |
| All initial JavaScript, including geographic data, decoded bytes | 1,828,955 | 1,329,387 | −27% |
| Startup raster work | 10,715 ms | 3,260 ms | −70% |
| Zoom-and-drag raster work | 5,408 ms | 918 ms | −83% |
| Mode menu animation-frame callback work, idle | 199 ms | 3 ms | −98% |

The JavaScript sizes include shared chunks, not just the entry bundle.

## Changes

- Map gestures update a promoted SVG group's CSS transform once per frame.
  This allows compositing during drags instead of invalidating vector geometry
  on every movement. D3 still owns the zoom state and coordinate conversion.
- Map setup reuses projected path strings across scenery and answer layers.
  Serialized paths use one decimal place; bounds and hit-target placement use
  the original geographic geometry.
- Background scenery is static and omitted behind the landing map and during
  gameplay. Full-screen moving blur layers and coastline drawing animations
  are removed. HUD/menu panels are opaque paper, avoiding backdrop blur.
- Mode demos use paused CSS transform/opacity animations. They run when the
  row is hovered or keyboard-focused, and stop with reduced motion enabled.
- Category previews load when near the viewport, retain projected paths for
  return visits, and use coarse scenery paths without a blur filter.
- Gameplay, menu steps, the full leaderboard, and the profile panel load on
  demand. The landing page does not download the quiz and world flag renderer.
- Result confetti plays once and fades out, instead of looping indefinitely.
  It also respects the system reduced-motion preference.
- The landing compass is memoized so region hover updates do not rebuild it.

## Verification

Run `npm run build`, `npm run lint`, `npm run check:engine`,
`npm run check:geo`, and `npm run check:regions`. The registry checks load and
project all 41 categories and exercise every supported answer mode, bilingual
answers, ocean locations, and water/land layer ordering.

Browser checks cover desktop/mobile menus, polygon/point/line maps, flag modes,
oceans, answering, skipping, zoom/reset, and leaving rounds.

Large geography chunks remain intentionally lazy-loaded. Loading the detailed
world map still costs more than a small regional map; it is no longer part of
the landing page's app bundle.

# Map interaction pass — 2026-11-05

Hovering counties, answering and dragging the map felt laggy in Chrome and
Edge on desktop. Measured in headless Chromium at 1754 × 1184 with device
pixel ratio 2 on the Norway counties click round: 40 hover moves, 4 clicks,
and a wheel zoom followed by a 30-step drag. Raster time is summed over the
raster worker threads.

| Interaction | Raster before | Raster after | Change |
| --- | ---: | ---: | ---: |
| Hover sweep | 803 ms | 31 ms | −96% |
| Four clicks | 2,524 ms | 232 ms | −91% |
| Zoom and drag | 880 ms | 233 ms | −74% |

## Changes

- The zoom gesture no longer sets `shape-rendering` on the map layer at
  `start` and `end`. d3-zoom fires both for a plain click too, so every
  answer re-rasterised the whole map twice.
- Answer shapes have their own composited layer, separate from the land,
  shelf and coastline (over 20,000 points for Norway). A hover or answer now
  re-rasterises only the shapes in the affected tiles.
- Answer shapes have no colour transition, so a hover change rasterises once
  instead of on every frame of a 75 ms fade.

# Loading pass — 2027-01-01

Opening a map froze the page while the browser projected the geography. The
projection depends only on the dataset and the region, never on the screen, so
every player computed the same paths. They are now drawn when the site is built.

Measured on a production build in headless Chromium with 4× CPU throttling,
10 Mbit/s and 80 ms latency at 1440 × 900. The zoom test is six wheel steps and
a 40-step drag. These are local comparisons, not guarantees for every device.

| Measurement | Before | After |
| --- | ---: | ---: |
| Front page map visible | 1,620 ms | 990 ms |
| Front page longest freeze | 580 ms | 110 ms |
| Front page download | 484 kB | 369 kB |
| Click on a region → its outline is shown | 710 ms | 210 ms |
| Category → mode menu | 420 ms | 130 ms |
| Start Norway counties → map ready | 850 ms | 170 ms |
| Start World countries → map ready | 2,860 ms | 300 ms |
| World countries, longest freeze at start | 1,780 ms | 80 ms |
| Norway, longest frame while zooming | 117 ms | 17 ms |
| World, longest frame while zooming | 617 ms | 133 ms |

## Changes

- `build/atlas-maps.ts` is a Vite plugin that turns the GeoJSON and the region
  registry into ready SVG paths (`src/maps/`). They are virtual modules, so no
  generated files are checked in. The browser no longer loads `d3-geo`.
- Paths are written as short relative steps and points that round to the same
  tenth are dropped. The shapes are the same; `check:regions` compares every
  point with what d3 draws. World countries went from 549 to 213 kB gzipped.
- Categories that share an outline share one download.
- Each country in the scenery is its own path. As one path, every coastline in
  the world was stroked in every tile, also when zoomed in on one country.
- The front page map has one path per region instead of one per country. Its
  points are on a 0.2 unit grid, under half a pixel, since it cannot be zoomed.
- The next screens load while the front page is idle, and the map loads when a
  category is chosen. `src/lib/screen.tsx` shows a loaded screen at once;
  `React.lazy` shows its fallback for 300 ms even when the code is there.
- Flag images for a round load ahead of the question that shows them.
- The theme is set by a small script in `index.html` and the shared account
  styles go in before the first paint. Dark-theme players saw a light page fade
  to dark, and the header shrank from 125 to 87 pixels; layout shift is now 0.
- Nothing is loaded ahead when the browser asks to save data.

Preloading the fonts and the front page map from `index.html` was tried and
dropped: they competed with the app itself, and the title came 100–250 ms later.
