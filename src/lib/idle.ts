/**
 * Kjører noe som kan vente til nettleseren har ledig tid. Gjør ingenting når
 * spilleren har bedt om å spare data. Gir tilbake en funksjon som avlyser.
 */
export function whenIdle(task: () => Promise<unknown>): () => void {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (connection?.saveData) return () => {}

  // å hente noe på forhånd er en bonus; feiler det, hentes det igjen når det trengs
  const run = () => void task().catch(() => {})

  // Safari har ikke requestIdleCallback
  if (!('requestIdleCallback' in window)) {
    const id = setTimeout(run, 1500)
    return () => clearTimeout(id)
  }
  const id = requestIdleCallback(run, { timeout: 4000 })
  return () => cancelIdleCallback(id)
}
