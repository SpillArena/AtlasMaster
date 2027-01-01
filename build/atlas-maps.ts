import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport, type Plugin } from 'vite'

/**
 * Kartene, tegnet under bygging i stedet for i nettleseren.
 *
 * GeoJSON-filene i src/data er kilden og regionregisteret (src/game/regions.ts)
 * bestemmer hva som lages. Resultatet er virtuelle moduler, så det finnes ingen
 * genererte filer å holde i takt med dataene:
 *
 *   virtual:atlas-maps                 oppslag fra kategori/region til kart
 *   virtual:atlas-maps/landing         forsidekartet
 *   virtual:atlas-maps/preview/<id>    omrisset på kategoriskjermen
 *   virtual:atlas-maps/scene/<id>      kulissen, delt mellom kategorier
 *   virtual:atlas-maps/map/<id>        svarene i én kategori, med kulissen
 */
const ID = 'virtual:atlas-maps'
const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..')

type Generator = typeof import('../src/maps/generate')

export function atlasMaps(): Plugin {
  let generator: Promise<Generator> | null = null
  const generate = () =>
    (generator ??= runnerImport<Generator>(resolve(root, 'src/maps/generate.ts'), {
      root,
      configFile: false,
      logLevel: 'error',
    }).then((result) => result.module))

  return {
    name: 'atlas-maps',

    resolveId(id) {
      if (id === ID || id.startsWith(`${ID}/`)) return `\0${id}`
    },

    async load(id) {
      if (!id.startsWith(`\0${ID}`)) return
      const [kind, name] = id.slice(ID.length + 2).split('/')
      const maps = await generate()

      switch (kind) {
        case '':
          return [
            `export const maps = {${Object.keys(maps.answers).map((c) => loader(c, `map/${c}`))}}`,
            `export const previews = {${Object.keys(maps.previews).map((r) => loader(r, `preview/${r}`))}}`,
          ].join('\n')
        case 'landing':
          return `export default ${json(maps.landing)}`
        case 'preview':
          return `export default ${json(maps.previews[name])}`
        case 'scene':
          return `export default ${json(maps.scenes[name])}`
        case 'map': {
          const { sceneId, ...answers } = maps.answers[name]
          // er svarene selve kulissen, peker de på banene der i stedet for å
          // laste dem ned to ganger
          const { shapes } = maps.scenes[sceneId]
          const index = new Map(shapes.map((d, i) => [d, i]))
          const paths = answers.paths.map((p) => ({ ...p, d: index.get(p.d) ?? p.d }))
          return [
            `import scene from ${JSON.stringify(`${ID}/scene/${sceneId}`)}`,
            `const answers = ${json({ ...answers, paths })}`,
            `for (const p of answers.paths) if (typeof p.d === 'number') p.d = scene.shapes[p.d]`,
            `export default { scene, ...answers }`,
          ].join('\n')
        }
      }
    },

    // endres et datasett eller registeret mens `npm run dev` går, tegnes alt på nytt
    hotUpdate({ file }) {
      if (!/\/src\/(data|maps)\/|\/src\/game\/(regions|projection|oceanMap|types)\.ts$/.test(file)) return
      generator = null
      for (const [id, module] of this.environment.moduleGraph.idToModuleMap) {
        if (id.startsWith(`\0${ID}`)) this.environment.moduleGraph.invalidateModule(module)
      }
      this.environment.hot.send({ type: 'full-reload' })
      return []
    },
  }
}

const loader = (key: string, path: string) =>
  `${JSON.stringify(key)}: () => import(${JSON.stringify(`${ID}/${path}`)})`

/** Som tekst til `JSON.parse`: nettleseren leser det raskere enn et objekt i koden. */
const json = (value: unknown) => `JSON.parse(${JSON.stringify(JSON.stringify(value))})`
