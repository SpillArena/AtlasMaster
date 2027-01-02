/**
 * Alle de forhåndstegnede kartene, ferdige når modulen er lastet: Vite lukker
 * modulkjøreren etterpå, så datasettene må være lest innen da.
 *
 * Lastes av Vite-pluginen i build/atlas-maps.ts og av scripts/check-regions.mjs.
 * Regionregisteret er fasiten: en ny region eller kategori der får kartet sitt
 * herfra uten flere steg.
 */
import type { FeatureCollection } from 'geojson'
import borders from '../data/landing/borders.json'
import { getRegion, regions } from '../game/regions'
import type { Category, Region } from '../game/types'
import { buildLanding } from './landing'
import { buildAnswers, buildPreview, buildScene, type MapSource } from './prepare'
import { PREVIEW_H, PREVIEW_W } from './size'
import type { MapScene, PreparedMap } from './types'

const all = regions.flatMap((region) => region.categories.map((category) => ({ region, category })))

/**
 * Kategorier med samme omriss og projeksjon deler én kulisse, så den lastes
 * ned én gang: byene, elvene og fjellene i Europa står på det samme kartet som
 * landene. Navnet er den første kategorien som bruker den.
 */
function sceneOwner(region: Region, category: Category): string {
  const land = category.base ?? category.load
  return all.find(
    (other) =>
      (other.category.base ?? other.category.load) === land &&
      other.category.surface === category.surface &&
      (other.category.projection ?? other.region.projection) === (category.projection ?? region.projection),
  )!.category.id
}

/** kulissene, etter id-en til kategorien som eier dem */
export const scenes: Record<string, MapScene> = {}
export const answers: Record<string, Omit<PreparedMap, 'scene'> & { sceneId: string }> = {}
export const previews: Record<string, string[]> = {}

for (const { region, category } of all) {
  const [data, base] = await Promise.all([category.load(), category.base?.()])
  const source: MapSource = {
    projection: category.projection ?? region.projection,
    data,
    base,
    geom: category.geom,
    surface: category.surface,
  }
  const sceneId = sceneOwner(region, category)
  scenes[sceneId] ??= buildScene(source)
  answers[category.id] = { ...buildAnswers(source), sceneId }
}

for (const region of regions) {
  previews[region.id] = buildPreview(region.projection, await region.outline(), PREVIEW_W, PREVIEW_H)
}

const [world, antarctica] = await Promise.all([
  getRegion('world')!.outline(),
  getRegion('antarctica')!.outline(),
])
export const landing = buildLanding(
  { type: 'FeatureCollection', features: [...world.features, ...antarctica.features] },
  borders as unknown as FeatureCollection,
)
