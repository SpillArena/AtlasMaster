/** Modulene build/atlas-maps.ts lager. */
declare module 'virtual:atlas-maps' {
  import type { PreparedMap } from './types'
  export const maps: Record<string, () => Promise<{ default: PreparedMap }>>
  export const previews: Record<string, () => Promise<{ default: string[] }>>
}

declare module 'virtual:atlas-maps/landing' {
  import type { LandingMap } from './types'
  const landing: LandingMap
  export default landing
}
