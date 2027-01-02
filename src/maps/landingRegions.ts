/**
 * Regionene på forsidekartet: rekkefølge, navn og hvor etiketten står.
 *
 * Delt mellom kartet på skjermen (WorldMapPicker) og byggesteget som tegner
 * det på forhånd (landing.ts), så de to alltid er enige om lista.
 */

/** Bredden på lerretet forsidekartet tegnes i. */
export const LANDING_W = 960

/**
 * Hvor popoveren for «Verden» står. Verden har ingen flekk og derfor ingen
 * etikett å henge den på; midt i Stillehavet er det plass.
 */
export const WORLD_ANCHOR: [number, number] = [-150, -8]

export interface LandingRegion {
  id: string
  labelKey: string
  /**
   * Hvor etiketten skal stå, i lengde-/breddegrad.
   *
   * Den ble regnet ut av midtpunktet i regionens samlede omslutningsboks før,
   * med tre håndsatte piksel-dytt for å rette opp etterpå. Det holder ikke:
   * USA-boksen strekker seg fra Aleutene til Maine, altså nesten hele kartet,
   * og midtpunktet havner ute i Atlanterhavet. Russland gjør det samme med
   * Europa. Et punkt på kloden er ikke bare stabilt — det er lesbart, og det
   * flytter seg ikke når datasettet får et land til.
   */
  anchor: [number, number]
}

/**
 * USA har ingen egen flekk: landet er en del av Nord-Amerika, og delstatene
 * er et valg inne i Nord-Amerika-menyen (se `Region.parent`). Norge sjekkes
 * først; Asia kommer før Europa — se kommentaren over
 * id-listene. Fargene står i
 * components/menu/skins.ts.
 */
export const LANDING_REGIONS: LandingRegion[] = [
  // Norge-etiketten står i Norskehavet, vest for landet: fastlandet er smalt,
  // og et navn oppå det dekker halve regionen man skal kunne se og trykke på.
  {
    id: 'norway',
    labelKey: 'region.norway',
    anchor: [2, 66],
  },
  {
    id: 'northAmerica',
    labelKey: 'region.northAmerica',
    // sørlige Canada: med USA inne er dette midt i landmassen, ikke helt nord
    anchor: [-100, 52],
  },
  {
    id: 'oceania',
    labelKey: 'region.oceania',
    anchor: [147, -25],
  },
  {
    id: 'antarctica',
    labelKey: 'region.antarctica',
    anchor: [20, -78],
  },
  {
    id: 'asia',
    labelKey: 'region.asia',
    anchor: [92, 44],
  },
  // Egypt (818) ligger verken i EUROPE_IDS eller ASIA_IDS, så Afrika kan stå
  // hvor som helst i lista uten å ta et land fra noen. Plassen her, etter
  // Asia, holder oppgjøret om Russland og Norge nøyaktig som det var.
  {
    id: 'africa',
    labelKey: 'region.africa',
    // Sentral-Afrika, nord for Kongobassenget: kontinentet er bredest her, og
    // navnet får luft på begge sider uten å legge seg over Guineabukta.
    anchor: [20, 2],
  },
  {
    id: 'southAmerica',
    labelKey: 'region.southAmerica',
    // Brasils innland, sør for Amazonas — kontinentet er bredest her.
    anchor: [-58, -12],
  },
  // sør for Østersjøen, klar av både Norge-etiketten og det russiske feltet
  {
    id: 'europe',
    labelKey: 'region.europe',
    anchor: [16, 47],
  },
]
