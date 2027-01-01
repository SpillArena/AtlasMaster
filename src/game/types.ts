import type { FeatureCollection } from 'geojson'
import type { EmblemSet } from './flags'
import type { IconName } from '../components/Icon'

/** Ett spillbart geografi-objekt (fylke, land, by, ...). */
export interface QuizFeature {
  id: string
  /** navnet som vises — på spillerens språk */
  name: string
  /** alle godtatte skrivemåter, uansett språk */
  aliases: string[]
}

/** Et sted slik datasettet har det, før språket er valgt. */
export interface QuizPlace {
  id: string
  /** norsk navn */
  no: string
  en?: string
  /** andre godtatte skrivemåter */
  aliases?: string[]
}

export type GeomKind = 'polygon' | 'point' | 'line'

/**
 * Spillmoduser.
 *
 * Kartmoduser: click = klikk riktig på kart; choice = velg navn; type = skriv navn.
 * Flaggmoduser (bare der kategorien har et flaggsett): flag = se flagget, velg
 * landet; pick = se landet, velg flagget.
 */
export type Mode = 'click' | 'choice' | 'type' | 'flag' | 'pick'

/** Standardmodusene — de som gjelder for en vanlig kartkategori. */
export const MODES: Mode[] = ['click', 'choice', 'type']

/** Flaggmodusene — vises bare for kategorier som setter dem eksplisitt. */
export const FLAG_MODES: Mode[] = ['flag', 'pick']

/** Moduser som svares med fire alternativer (mål + tre distraktorer). */
export function usesChoices(mode: Mode): boolean {
  return mode === 'choice' || mode === 'flag' || mode === 'pick'
}

/** Tempo — hvor lang tid du har per spørsmål, og hva runden er verdt. */
export type Pace = 'relaxed' | 'normal' | 'blitz'

export const PACES: Pace[] = ['relaxed', 'normal', 'blitz']

export interface PaceDefinition {
  /** sekunder per spørsmål; 0 = ingen klokke */
  seconds: number
  /** poengmultiplikator — press betaler seg */
  multiplier: number
}

export const PACE_META: Record<Pace, PaceDefinition> = {
  relaxed: { seconds: 0, multiplier: 0.8 },
  normal: { seconds: 20, multiplier: 1 },
  blitz: { seconds: 8, multiplier: 1.4 },
}

export interface Category {
  id: string
  /** i18n-nøkkel for visningsnavn */
  labelKey: string
  geom: GeomKind
  /** Water exercises draw answer polygons below the non-interactive land. */
  surface?: 'water'
  /** Category-specific map layout, for example an ocean-centred world map. */
  projection?: ProjectionSpec
  /**
   * Modusene kategorien tilbyr, om den ikke bruker standardsettet (`MODES`).
   * Flaggkategorien setter `['flag', 'pick']`; en vanlig kartkategori lar
   * dette stå tomt og får click/choice/type.
   */
  modes?: Mode[]
  /** lazy-lastet datasett (code-split per kategori) */
  load: () => Promise<FeatureCollection>
  /** valgfritt bakgrunns-omriss (f.eks. fylker bak by-punkter) */
  base?: () => Promise<FeatureCollection>
  /** ikon for flis (SVG, likt på alle enheter) */
  icon: IconName
  /** hex-farge for kart-uthevingen i flis */
  color: string
  /** tailwind-gradient for flisa (holdes hel for Tailwind JIT) */
  gradient: string
  /**
   * Merkesettet stedene i kategorien har flagg eller våpen i.
   *
   * Bare meningsfullt der en feature *er* et land eller en delstat — en
   * fjelltopp har ikke flagg. Settet, og ikke bare en av/på-bryter, fordi
   * id-ene fra to datasett kan være like uten å bety det samme: «40» er både
   * Østerrike og Oklahoma. Se game/flags.ts.
   */
  emblems?: EmblemSet
}

/**
 * Hvordan en region skal projiseres. Et land som strekker seg nord-sør og et
 * kontinent som strekker seg øst-vest tåler ikke samme projeksjon.
 *
 * `conicConformal` passer alt som ligger på midlere breddegrader — det er
 * standardvalget for både land og kontinenter. `azimuthalEqualArea` holder
 * formen på en region som spenner over et kvart jordklode i alle retninger.
 * `albersUsa` er sammensatt: den flytter Alaska og Hawaii inn i hver sin
 * innfelte rute, så alle 50 statene får plass på ett spillbart kart.
 * `naturalEarth` er der for et framtidig verdenskart.
 */
export type ProjectionSpec =
  | { kind: 'conicConformal'; parallels: [number, number]; rotate: number }
  | { kind: 'azimuthalEqualArea'; centre: [number, number] }
  | { kind: 'albersUsa' }
  | { kind: 'naturalEarth' }
  | { kind: 'equirectangular'; centre: number }

/**
 * En spillbar region — Norge, Europa, og senere ett kontinent om gangen.
 *
 * Regionen eier sin egen projeksjon, sitt eget omriss og sine egne
 * kategorier. Å legge til et kontinent skal ikke kreve endringer noe annet
 * sted enn i regionlista: legg inn datasettene, skriv en `Region`, ferdig.
 */
export interface Region {
  id: string
  /** i18n-nøkkel for visningsnavn */
  labelKey: string
  /** kort kode i regionmerket, f.eks. «NO» / «EU» */
  code: string
  /** tailwind-gradient for regionflisa (holdes hel for Tailwind JIT) */
  gradient: string
  projection: ProjectionSpec
  /**
   * Omrisset som tegnes bak alt annet — bakgrunnskart og kategori-previews.
   * Som regel samme data som den administrative kategorien.
   */
  outline: () => Promise<FeatureCollection>
  categories: Category[]
  /**
   * Regionen denne ligger under i menyen. Satt betyr at regionen ikke har
   * egen plass på landingskartet, men vises som et kort blant kategoriene til
   * forelderen — og at «tilbake» går dit, ikke helt hjem.
   */
  parent?: string
}

/**
 * Er denne flata et svar, eller bare kulisse?
 *
 * Verdenskartet tegner mer enn det spør om. Grønland, Vest-Sahara, Fransk
 * Polynesia og de andre territoriene må være der — et verdenskart med hull
 * der Grønland skal ligge er et feil verdenskart — men de er ingen å gjette
 * på; se `playable` i scripts/build-world.mjs. Alle andre datasett setter
 * ikke flagget, og da er alt et svar, slik det alltid har vært.
 */
export function isPlayable(f: FeatureCollection['features'][number]): boolean {
  return f.properties?.playable !== false
}

/** Navnene til et sted, uten geometrien. */
export function toQuizPlace(f: FeatureCollection['features'][number]): QuizPlace {
  const aliases = Array.isArray(f.properties?.aliases)
    ? f.properties.aliases.filter((alias: unknown): alias is string => typeof alias === 'string')
    : []
  return {
    id: String(f.properties?.id ?? f.id),
    no: String(f.properties?.name ?? ''),
    ...(f.properties?.nameEn ? { en: String(f.properties.nameEn) } : {}),
    ...(aliases.length ? { aliases } : {}),
  }
}

/**
 * Stedet slik runden bruker det.
 *
 * Stedsnavn er ikke egennavn på tvers av språk — Tyskland/Germany,
 * Donau/Danube. Datasettene bærer derfor `name` (norsk) og valgfritt
 * `nameEn`. Visningen følger språkvalget, mens `aliases` holder alle kjente
 * skrivemåter så skrivemodus godtar begge: ingen skal miste poeng på å svare
 * riktig på «feil» språk.
 */
export function toQuizFeature({ id, no, en, aliases = [] }: QuizPlace, lang = 'no'): QuizFeature {
  return {
    id,
    name: lang.startsWith('en') && en ? en : no,
    aliases: [...new Set([no, ...(en ? [en] : []), ...aliases])],
  }
}

/** Trekk ut spill-features fra en rå GeoJSON FeatureCollection. */
export function toQuizFeatures(fc: FeatureCollection, lang = 'no'): QuizFeature[] {
  return fc.features.filter(isPlayable).map((f) => toQuizFeature(toQuizPlace(f), lang))
}
