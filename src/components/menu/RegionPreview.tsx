import { useEffect, useState } from 'react'
import type { Region } from '../../game/types'
import { loadPreview } from '../../maps'
import { PREVIEW_H as H, PREVIEW_W as W } from '../../maps/size'

interface Props {
  region: Region
  /** fyll regionen i denne fargen, som på forsidekartet; uten tegnes et omriss */
  color?: string
}

/** Regionens omriss i dens egen projeksjon, tegnet som blekk på platen. */
export function RegionPreview({ region, color }: Props) {
  const [paths, setPaths] = useState<string[] | null>(null)

  useEffect(() => {
    let alive = true
    loadPreview(region.id).then((shapes) => {
      if (alive) setPaths(shapes)
    })
    return () => {
      alive = false
    }
  }, [region])

  if (!paths) return null

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full"
      style={{ color: color ?? 'var(--coast)' }}
      aria-hidden
    >
      {paths.map((d, i) =>
        color ? (
          <path
            key={i}
            d={d}
            fill="currentColor"
            fillOpacity={0.72 + (i % 4) * 0.09}
            stroke="var(--color-surface-elevated)"
            strokeWidth={0.8}
            strokeLinejoin="round"
          />
        ) : (
          <path
            key={i}
            d={d}
            fill="currentColor"
            fillOpacity={0.08 + (i % 5) * 0.03}
            stroke="currentColor"
            strokeOpacity={0.7}
            strokeWidth={0.8}
            strokeLinejoin="round"
          />
        ),
      )}
    </svg>
  )
}
