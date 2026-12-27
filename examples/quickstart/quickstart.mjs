// Quickstart with the TypeScript SDK: 24h liquidation totals and the largest BTC heatmap clusters.
// Run: npm install && node quickstart.mjs
// Works without a key (keyless access); set BLOCKMETRIC_API_KEY for the limits of your key.
import { Blockmetric, heatmapClusters } from 'blockmetric'

const client = new Blockmetric({ publicAccess: true }) // keyless access without the stderr hint; a key always wins
const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`

const { data: summary, meta } = await client.liquidationSummary({ hours: 24 })
console.log(`24h liquidations: ${usd(summary.totalUsd)} (longs ${usd(summary.longUsd)}, shorts ${usd(summary.shortUsd)})`)

const { data: grid } = await client.heatmap('BTC', { tf: '15m', hours: 24, cells: 'sides' })
const clusters = heatmapClusters(grid, { top: 3 })
for (const c of clusters?.above ?? []) console.log(`shorts liquidate at ${c.price} (+${(c.distance * 100).toFixed(1)} %): ${usd(c.usd)}`)
for (const c of clusters?.below ?? []) console.log(`longs liquidate at ${c.price} (${(c.distance * 100).toFixed(1)} %): ${usd(c.usd)}`)

console.log(meta.attribution?.text ?? '')
