import type { Heatmap } from './types.gen.js'

/** One price bucket of a heatmap column with liquidatable USD. */
export interface HeatmapCluster {
  /** Lower edge of the price bucket. */
  price: number
  /** Long + short USD that would be liquidated in the bucket. */
  usd: number
  longUsd: number
  shortUsd: number
  /** Signed distance from the mark, fraction (0.02 = 2 % above the mark); null without a mark. */
  distance: number | null
  /** The larger side of the bucket. */
  side: 'long' | 'short'
}

export interface HeatmapClusters {
  /** Column time (ISO 8601). */
  time: string
  /** Mark of that column (or the newest column before it that has one). */
  mark: number | null
  /** Liquidatable longs / shorts of the whole column (USD). */
  longUsd: number
  shortUsd: number
  /** Largest buckets at or above the mark (short liquidations), largest first. */
  above: HeatmapCluster[]
  /** Largest buckets below the mark (long liquidations), largest first. */
  below: HeatmapCluster[]
}

/**
 * The largest liquidation clusters of one heatmap column (default: the newest), split by side of the mark: what an
 * alert bot or a chart label needs from the `cells` grid of `GET /heatmap/{coin}`. Gap columns (`hasSnapshot` false)
 * are skipped when the newest column is requested. Returns null for a heatmap without columns.
 */
export function heatmapClusters(h: Pick<Heatmap, 'times' | 'prices' | 'longCells' | 'shortCells' | 'mark'> & { hasSnapshot?: boolean[] }, o: { top?: number; column?: number } = {}): HeatmapClusters | null {
  const top = Math.max(1, o.top ?? 5)
  let col = o.column ?? h.times.length - 1
  if (o.column === undefined && h.hasSnapshot) while (col >= 0 && h.hasSnapshot[col] === false) col--
  if (col < 0 || col >= h.times.length) return null
  let mark: number | null = null
  for (let i = col; mark === null && i >= 0; i--) mark = h.mark[i] ?? null
  const rows: HeatmapCluster[] = []
  for (let i = 0; i < h.prices.length; i++) {
    const longUsd = h.longCells[col]?.[i] ?? 0
    const shortUsd = h.shortCells[col]?.[i] ?? 0
    if (longUsd + shortUsd <= 0) continue
    const price = h.prices[i]!
    rows.push({ price, usd: longUsd + shortUsd, longUsd, shortUsd, distance: mark ? (price - mark) / mark : null, side: shortUsd > longUsd ? 'short' : 'long' })
  }
  const largest = (xs: HeatmapCluster[]) => [...xs].sort((a, b) => b.usd - a.usd).slice(0, top)
  return {
    time: h.times[col]!,
    mark,
    longUsd: rows.reduce((s, r) => s + r.longUsd, 0),
    shortUsd: rows.reduce((s, r) => s + r.shortUsd, 0),
    above: mark ? largest(rows.filter((r) => r.price >= mark)) : [],
    below: mark ? largest(rows.filter((r) => r.price < mark)) : largest(rows),
  }
}
