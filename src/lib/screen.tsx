import { lazy, useState, type ComponentType } from 'react'

/**
 * `React.lazy` som kan hentes på forhånd, og som da vises med det samme.
 *
 * En vanlig lazy-komponent viser reserven én gang selv om koden alt ligger i
 * nettleseren, og React holder en reserve framme i 300 ms når den først er
 * vist. Hvert menytrykk blinket derfor innom «Laster …». Er koden klar, tegnes
 * komponenten her direkte.
 */
export function screen<P extends object>(load: () => Promise<ComponentType<P>>) {
  let ready: ComponentType<P> | undefined
  const preload = async () => (ready = await load())
  const Lazy = lazy(async () => ({ default: await preload() })) as unknown as ComponentType<P>

  function Screen(props: P) {
    // låst ved montering: bytte fra Lazy til komponenten ville nullstilt den
    const [Component] = useState<ComponentType<P>>(() => ready ?? Lazy)
    return <Component {...props} />
  }
  return Object.assign(Screen, { preload })
}
