import type { QuizPlace } from '../game/types'

/** Kartet slik det er tegnet på forhånd. Alle mål er i lerretsenheter. */
export interface MapScene {
  /** bredden på lerretet; høyden er alltid MAP_H */
  W: number
  /**
   * Én bane per land, fylke eller stat i kulissen — ikke én for hele
   * landmassen. Nettleseren tegner kartet i ruter og hopper over baner som
   * ikke er innom ruta; én samlet bane er innom alle.
   */
  shapes: string[]
  /** grov kopi av de samme flatene, for den brede sokkelstripa */
  shelf: string[]
  graticule: string
}

/**
 * En flate eller elv, med det `measureSmall` i MapCanvas trenger for å måle
 * den: midtpunkt og største utstrekning.
 */
export interface MapPath {
  id: string
  d: string
  cx: number
  cy: number
  /** `null` når flata aldri skal regnes som for liten til å treffes */
  size: number | null
  bounds: [[number, number], [number, number]] | null
}

export interface MapPoint {
  id: string
  x: number
  y: number
  /** halve avstanden til nærmeste nabo, `null` når punktet er alene */
  gap: number | null
}

/** Alt en runde trenger: stedene det spørres om, og kartet de står på. */
export interface PreparedMap {
  scene: MapScene
  places: QuizPlace[]
  paths: MapPath[]
  points: MapPoint[]
}

export interface LandingMap {
  height: number
  /** én bane per region */
  shapes: Record<string, string>
  /** indre delstatsgrenser per region */
  borders: Record<string, string>
  /** midtpunkt for etikettene */
  labels: Record<string, [number, number]>
}
