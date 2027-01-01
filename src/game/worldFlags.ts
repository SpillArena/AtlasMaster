/**
 * Verdensflaggene — bildesettet for verdensregionen.
 *
 * De andre flaggene i spillet tegnes fra en geometrisk beskrivelse
 * (game/flags.ts): de fleste europeiske flagg *er* to-tre bånd. Hele verden
 * er ikke det — våpenskjold, segl og silhuetter kan ikke beskrives i noen få
 * tall — så verdensregionen bruker et ekte flaggsett kopiert inn under
 * src/data/world/flags/ av scripts/build-world.mjs. Det er de eneste
 * bilde-flaggene i prosjektet, og de hentes fra egne filer, ikke fra en
 * fremmed tjener mens noen spiller.
 *
 * Denne modulen er skilt fra game/flags.ts fordi `import.meta.glob` er
 * Vite-spesifikk og ikke finnes når scripts/check-geo.mjs laster flags.ts
 * under node.
 *
 * `eager` bygger bare URL-strengene ved lasting — billig. Selve SVG-ene er
 * separate filer nettleseren først henter når et `<img>` faktisk tegnes, og
 * verdens-datasettet er uansett code-split.
 */

import { whenIdle } from '../lib/idle'
import worldFlagCodes from '../data/world/flags.json'

const worldFlagUrls = import.meta.glob('../data/world/flags/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** URL-en til et lands flaggbilde i verdenssettet, eller null. */
export function flagImageFor(featureId: string): string | null {
  const code = (worldFlagCodes as Record<string, string>)[featureId]
  if (!code) return null
  return worldFlagUrls[`../data/world/flags/${code}.svg`] ?? null
}

/** Holder på bildene, så nettleseren ikke kaster et ferdig lest flagg før det vises. */
const warmed = new Map<string, HTMLImageElement>()

/**
 * Henter flaggene en runde kommer til å vise, ett om gangen og i den
 * rekkefølgen de blir spurt om. Uten dette dukket de største flaggene opp en
 * stund etter spørsmålet, mens klokka gikk. Små flagg ligger alt i koden.
 */
export function warmFlags(featureIds: string[]): () => void {
  let stopped = false
  const cancel = whenIdle(async () => {
    for (const id of featureIds) {
      const src = flagImageFor(id)
      if (!src || src.startsWith('data:') || warmed.has(src)) continue
      if (stopped) return
      const image = new Image()
      image.src = src
      await image.decode().then(() => warmed.set(src, image), () => {})
    }
  })
  return () => {
    stopped = true
    cancel()
  }
}
