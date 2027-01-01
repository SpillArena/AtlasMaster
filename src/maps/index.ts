import { maps, previews } from 'virtual:atlas-maps'
import type { LandingMap, PreparedMap } from './types'

/*
 * Nettleseren husker en import() av seg selv, også en som feilet. Derfor ingen
 * egen mellomlagring her: å hente et kart på forhånd er bare å kalle samme
 * funksjon en gang for mye.
 */

export async function loadMap(categoryId: string): Promise<PreparedMap> {
  return (await maps[categoryId]()).default
}

export async function loadPreview(regionId: string): Promise<string[]> {
  return (await previews[regionId]()).default
}

export async function loadLanding(): Promise<LandingMap> {
  return (await import('virtual:atlas-maps/landing')).default
}
