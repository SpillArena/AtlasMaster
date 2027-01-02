/**
 * Tegner spillkartene på forhånd. Kjøres av Vite-pluginen i
 * build/atlas-maps.ts, aldri i nettleseren.
 *
 * Projeksjonen avhenger bare av datasettet og regionen, ikke av skjermen:
 * lerretet er alltid MAP_H høyt, og `viewBox` tar seg av resten. Hver spiller
 * regnet altså ut nøyaktig de samme banene, på hovedtråden, mens skjermen stod
 * stille — halvannet sekund for verdenskartet på en vanlig telefon.
 */
import { geoBounds, geoGraticule } from 'd3-geo'
import type { FeatureCollection, Point } from 'geojson'
import { OCEAN_ANCHORS } from '../game/oceanMap'
import { makeCoarsePath, makePath, makeProjection, mapFitData, naturalAspect } from '../game/projection'
import { isPlayable, toQuizPlace, type GeomKind, type ProjectionSpec } from '../game/types'
import { compactPath } from './compactPath'
import { MAP_H } from './size'
import type { MapPath, MapPoint, MapScene, PreparedMap } from './types'

/**
 * Hvor grov geometrien under sokkelstripa er, i lerretsenheter.
 *
 * Se `coarsen` i game/projection.ts. 2,5 enheter er under tre piksler på en
 * telefon ved full utzooming, og stripa som tegner dem er ni enheter bred.
 */
const SHELF_TOLERANCE = 2.5

export interface MapSource {
  projection: ProjectionSpec
  data: FeatureCollection
  /** kulissen svarene står oppå, når de ikke er hele kartet selv */
  base?: FeatureCollection
  geom: GeomKind
  surface?: 'water'
}

/** Kulissen: felles for alle kategorier med samme omriss og projeksjon. */
export function buildScene({ projection: spec, data, base, surface }: MapSource): MapScene {
  const fitData = mapFitData(data, base, surface)
  const W = mapWidth(spec, fitData)
  const projection = makeProjection(spec, fitData, W, MAP_H)
  const path = makePath(projection)
  const land = base ?? data

  const coarse = makeCoarsePath(projection, SHELF_TOLERANCE)

  /*
   * Lengde- og breddegradsnettet, klippet til regionens eget utsnitt
   * pluss litt luft. Et globalt nett ville blitt projisert langt utenfor
   * gyldig område i en kjegleprojeksjon og lagt seg som viftestreker over
   * hele lerretet. albersUsa er unntatt: de tre innfelte rutene deler
   * ikke ett sammenhengende gradnett, så nettet ville brutt opp der.
   */
  let graticule = ''
  if (spec.kind !== 'albersUsa') {
    const [[lon0, lat0], [lon1, lat1]] = geoBounds(fitData)
    const g = geoGraticule()
      .step([10, 10])
      .extent([
        [Math.max(-180, lon0 - 10), Math.max(-85, lat0 - 10)],
        [Math.min(180, lon1 + 10), Math.min(85, lat1 + 10)],
      ])
    graticule = compactPath(path(g()))
  }

  return {
    W,
    shapes: land.features.map((f) => compactPath(path(f.geometry))),
    shelf: land.features.map((f) => compactPath(coarse(f.geometry))),
    graticule,
  }
}

/** Svarene: stedene det spørres om, plassert på lerretet kulissen bruker. */
export function buildAnswers(source: MapSource): Omit<PreparedMap, 'scene'> {
  const { projection: spec, data, base, geom, surface } = source
  const fitData = mapFitData(data, base, surface)
  const W = mapWidth(spec, fitData)
  const projection = makeProjection(spec, fitData, W, MAP_H)
  const path = makePath(projection)

  const playable = data.features.filter(isPlayable)
  const places = playable.map(toQuizPlace)
  const answers = { places, paths: [] as MapPath[], points: [] as MapPoint[] }

  if (geom === 'point') {
    const placed = playable.map((f, i) => {
      const [lon, lat] = (f.geometry as Point).coordinates
      const xy = projection([lon, lat])
      return { id: places[i].id, x: xy?.[0] ?? -99, y: xy?.[1] ?? -99 }
    })
    // Halve avstanden til nærmeste nabo. Treffflata skal være så stor som
    // mulig, men aldri så stor at den stjeler klikk fra punktet ved siden av —
    // hovedstedene i Benelux ligger tettere enn et fingertupp er bredt.
    answers.points = placed.map((p) => {
      let gap = Infinity
      for (const q of placed) {
        if (q !== p) gap = Math.min(gap, Math.hypot(q.x - p.x, q.y - p.y) / 2)
      }
      return { id: p.id, x: fine(p.x), y: fine(p.y), gap: Number.isFinite(gap) ? fine(gap) : null }
    })
    return answers
  }

  /*
   * Hvor stor flata blir på lerretet, målt her fordi det bare endrer seg med
   * projeksjonen — ikke med zoomen. `measureSmall` i MapCanvas bruker tallene
   * til å avgjøre hvem som er for liten til å kunne trykkes på.
   */
  answers.paths = playable.map((f, i) => {
    const { id } = places[i]
    const anchor = surface === 'water' ? OCEAN_ANCHORS[id] : undefined
    const [cx, cy] = (anchor ? projection(anchor) : path.centroid(f.geometry)) as [number, number]
    const [[x0, y0], [x1, y1]] = path.bounds(f.geometry)
    const inView = cx >= 0 && cx <= W && cy >= 0 && cy <= MAP_H
    // en tom eller ugyldig geometri får ingen størrelse: da blir den aldri
    // regnet som for liten, og ingen usynlig flate blir lagt ut for den
    const measurable = Number.isFinite(x0) && Number.isFinite(cx) && Number.isFinite(cy)
    return {
      id,
      d: compactPath(path(f.geometry)),
      cx: fine(cx),
      cy: fine(cy),
      size:
        measurable && (surface !== 'water' || inView)
          ? fine((surface === 'water' ? Math.min : Math.max)(x1 - x0, y1 - y0))
          : null,
      bounds: Number.isFinite(x0) ? [[fine(x0), fine(y0)], [fine(x1), fine(y1)]] : null,
    }
  })
  return answers
}

/** Omrisset på kategoriskjermen: én bane per flate, i regionens projeksjon. */
export function buildPreview(projection: ProjectionSpec, data: FeatureCollection, width: number, height: number): string[] {
  const path = makeCoarsePath(makeProjection(projection, data, width, height, 18), 1)
  return data.features.map((f) => compactPath(path(f.geometry)))
}

/** Lerretshøyden er fast; bredden følger regionens eget sideforhold. */
function mapWidth(spec: ProjectionSpec, fitData: FeatureCollection): number {
  return Math.round(MAP_H * naturalAspect(spec, fitData))
}

/** Hundredeler holder: lerretet zoomes høyst åtte ganger. */
const fine = (n: number) => Math.round(n * 100) / 100
