/**
 * Tegner forsidekartet på forhånd. Kjøres av Vite-pluginen i
 * build/atlas-maps.ts, aldri i nettleseren — se docs/PERFORMANCE.md.
 */
import type { Feature, FeatureCollection } from 'geojson'
import { makePath, makeProjection, naturalAspect } from '../game/projection'
import type { ProjectionSpec } from '../game/types'
import { compactPath } from './compactPath'
import { LANDING_REGIONS, LANDING_W, WORLD_ANCHOR } from './landingRegions'
import type { LandingMap } from './types'

/**
 * Rutenettet punktene legges på, i tideler av en lerretsenhet. Forsidekartet
 * kan ikke zoomes og er på det meste 1,35 piksler per enhet, så 0,2 er godt
 * under en halv piksel.
 */
const GRID = 2

/** Verdenskartet tegnes alltid i Natural Earth, uansett hvilken region du ender i. */
const WORLD_PROJECTION: ProjectionSpec = { kind: 'naturalEarth' }

/**
 * M49-landkodene hver spillbare region dekker. Rekkefølgen betyr noe: et land
 * som er med i to lister (Norge ligger også i Europa, Russland i både Asia og
 * Europa) havner i den første som treffer.
 */
const EUROPE_IDS = new Set([
  8, 40, 56, 70, 100, 112, 191, 196, 203, 208, 233, 246, 250, 276, 300, 348,
  352, 372, 380, 428, 440, 442, 470, 498, 499, 528, 578, 616, 620, 642, 643,
  688, 703, 705, 724, 752, 756, 804, 807, 826,
])
const ASIA_IDS = new Set([
  4, 31, 50, 51, 64, 96, 104, 116, 144, 156, 158, 268, 356, 360, 364, 368, 376,
  392, 398, 400, 408, 410, 414, 417, 418, 422, 458, 496, 512, 524, 586, 608,
  626, 634, 643, 682, 704, 760, 762, 764, 784, 792, 795, 860, 887,
])

/*
 * Afrika, med Vest-Sahara (732) på slutten.
 *
 * 732 er ikke et svar i noen kategori — området har ingen ubestridt stat å
 * gjette på, og build-africa.mjs lar det stå utenfor datasettet. På
 * landingssida er spørsmålet et annet: alt som ikke blir klassifisert her
 * havner i «Verden» og får verdensfargen, og da hadde det ligget et gråblekt
 * hull midt i Sahara mellom Marokko og Mauritania. Her er det altså kulisse,
 * ikke svar — samme skille som `playable` gjør i verdensdatasettet.
 */
const AFRICA_IDS = new Set([
  12, 24, 72, 108, 120, 132, 140, 148, 174, 178, 180, 204, 226, 231, 232, 262,
  266, 270, 288, 324, 384, 404, 426, 430, 434, 450, 454, 466, 478, 480, 504,
  508, 516, 562, 566, 624, 646, 678, 686, 690, 694, 706, 710, 716, 728, 729,
  748, 768, 788, 800, 818, 834, 854, 894,
  732,
])
const SOUTH_AMERICA_IDS = new Set([
  32, 68, 76, 152, 170, 218, 328, 600, 604, 740, 858, 862,
])
const NORTH_AMERICA_IDS = new Set([
  28, 44, 52, 84, 124, 188, 192, 212, 214, 222, 308, 320, 332, 340, 388, 484,
  558, 591, 659, 662, 670, 780, 840, 304, 660, 533, 60, 92, 136, 531, 500,
  630, 652, 663, 666, 534, 796, 850,
])
const OCEANIA_IDS = new Set([
  36, 242, 296, 520, 554, 583, 584, 585, 598, 882, 90, 776, 798, 548,
  16, 184, 316, 540, 570, 580, 574, 258, 612, 772, 876,
])

/**
 * Hvilke landkoder hver region eier. Rekkefølgen i LANDING_REGIONS avgjør når
 * et land står i to lister: Norge sjekkes først, og Asia før Europa.
 */
const MATCH: Record<string, (code: number) => boolean> = {
  norway: (c) => c === 578,
  northAmerica: (c) => NORTH_AMERICA_IDS.has(c),
  oceania: (c) => OCEANIA_IDS.has(c),
  antarctica: (c) => c === 10,
  asia: (c) => ASIA_IDS.has(c),
  africa: (c) => AFRICA_IDS.has(c),
  southAmerica: (c) => SOUTH_AMERICA_IDS.has(c),
  europe: (c) => EUROPE_IDS.has(c),
}

/**
 * Fransk Guyana har Frankrikes ID (250), men ligger i Sør-Amerika. Andre
 * franske og nederlandske oversjøiske polygoner klassifiseres også per ring
 * når de ligger i Nord-Amerika eller Oseania.
 */
const FRENCH_GUIANA_BOX = { minLon: -55, maxLon: -51, minLat: 1, maxLat: 6 }

function classify(code: number, centre?: [number, number]): string {
  if (code === 250 && centre && inBox(centre, FRENCH_GUIANA_BOX)) return 'southAmerica'
  if ((code === 250 || code === 528) && centre) {
    if (inBox(centre, { minLon: -90, maxLon: -52, minLat: 10, maxLat: 30 })) return 'northAmerica'
    if (inBox(centre, { minLon: 110, maxLon: 180, minLat: -50, maxLat: 22 }) ||
        inBox(centre, { minLon: -180, maxLon: -125, minLat: -50, maxLat: 10 })) return 'oceania'
  }
  for (const { id } of LANDING_REGIONS) if (MATCH[id]?.(code)) return id
  return 'world'
}

function inBox([lon, lat]: [number, number], box: typeof FRENCH_GUIANA_BOX): boolean {
  return lon >= box.minLon && lon <= box.maxLon && lat >= box.minLat && lat <= box.maxLat
}

function codeOf(f: Feature): number {
  const raw = (f.properties as { id?: string | number } | null)?.id ?? f.id
  return Number(raw)
}

/** Midtpunktet i en ring — brukt til å avgjøre hvilken side av et unntak den hører til. */
function ringCentre(ring: number[][]): [number, number] {
  let lon = 0
  let lat = 0
  for (const [x, y] of ring) {
    lon += x
    lat += y
  }
  return [lon / ring.length, lat / ring.length]
}

/**
 * Kloden som én bane per region, med etikettpunktene.
 *
 * `inner` er delstats- og provinsgrensene i USA, Canada og Mexico. Alle de
 * andre store landmassene har landegrenser tegnet inn; de tre var hver sin
 * tomme flate og så ut som hull i mønsteret. Bare de *indre* grensene — kysten
 * og riksgrensene tegner verdenskartet allerede. Se
 * scripts/build-landing-borders.mjs.
 */
export function buildLanding(data: FeatureCollection, inner: FeatureCollection): LandingMap {
  const height = Math.round(LANDING_W / naturalAspect(WORLD_PROJECTION, data))
  const projection = makeProjection(WORLD_PROJECTION, data, LANDING_W, height, 4)
  const path = makePath(projection)
  const draw = (geometry: GeoJSON.Geometry) => compactPath(path(geometry), GRID)

  const shapes: Record<string, string> = {}
  const add = (region: string, d: string) => {
    if (d) shapes[region] = (shapes[region] ?? '') + d
  }
  for (const f of data.features) {
    const code = codeOf(f)
    // Frankrike og Nederland har oversjøiske ringer i andre regioner. Bare
    // de splittes per polygon; alle andre hører til én region.
    if ((code === 250 || code === 528) && f.geometry.type === 'MultiPolygon') {
      for (const polygon of f.geometry.coordinates) {
        add(classify(code, ringCentre(polygon[0])), draw({ type: 'Polygon', coordinates: polygon }))
      }
      continue
    }
    add(classify(code), draw(f.geometry))
  }

  const borders: Record<string, string> = {}
  for (const f of inner.features) {
    const region = classify(codeOf(f))
    borders[region] = (borders[region] ?? '') + draw(f.geometry)
  }

  const labels: Record<string, [number, number]> = {}
  for (const { id, anchor } of [...LANDING_REGIONS, { id: 'world', anchor: WORLD_ANCHOR }]) {
    const xy = projection(anchor)
    if (xy) labels[id] = [xy[0], xy[1]]
  }

  return { height, shapes, borders, labels }
}
