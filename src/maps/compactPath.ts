/**
 * Skriver om en bane fra d3 til korte, relative steg.
 *
 *   M10.1,20.2L10.4,20.1L10.4,20.1L11,19Z  →  M10.1 20.2l.3-.1.6-1.1Z
 *
 * Banen er den samme: d3 har alt rundet til tideler, og her regnes alt i hele
 * tideler, så ingenting flytter seg. Punkt som rundet til det samme stedet
 * faller bort. Det er halvparten så mye tekst å laste ned og lese for
 * nettleseren, og færre punkt å tegne for hver bilderamme.
 *
 * `grid` er rutenettet punktene legges på, i tideler. Et grovere nett er
 * trygt for delte grenser på en måte forenkling ikke er: samme punkt havner
 * samme sted på begge sider, så naboland aldri glipper fra hverandre.
 *
 * Banen må være laget med `digits(1)` og bare ha `M`, `L` og `Z`.
 */
export function compactPath(d: string | null, grid = 1): string {
  if (!d) return ''
  if (/[^MLZ\d.,-]/.test(d)) throw new Error(`Unexpected path data: ${d.slice(0, 80)}`)

  let out = ''
  for (const sub of d.split('M').slice(1)) {
    const closed = sub.endsWith('Z')
    const points = sub
      .replace('Z', '')
      .split('L')
      .map((p) => p.split(',').map((n) => Math.round((Number(n) * 10) / grid) * grid))

    let [x, y] = points[0]
    let steps = ''
    for (const [px, py] of points.slice(1)) {
      if (px === x && py === y) continue
      steps = append(append(steps, px - x), py - y)
      x = px
      y = py
    }
    out += append(append('', points[0][0]), points[0][1]).replace(/^/, 'M')
    if (steps) out += `l${steps}`
    if (closed) out += 'Z'
  }
  return out
}

/** Legger til et tall i tideler, med skilletegn bare der lesingen krever det. */
function append(text: string, tenths: number): string {
  const n = String(tenths / 10).replace(/^(-?)0\./, '$1.')
  if (!text || n.startsWith('-')) return text + n
  // «.3.5» er to tall så lenge det forrige alt har et punktum
  const previous = text.slice(Math.max(text.lastIndexOf(' '), text.lastIndexOf('-')) + 1)
  return n.startsWith('.') && previous.includes('.') ? text + n : `${text} ${n}`
}
