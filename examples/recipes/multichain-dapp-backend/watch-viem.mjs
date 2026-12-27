// Multi-chain dApp backend with Blockmetric RPC and viem: one batched HTTP client per chain for reads, and a WebSocket
// subscription to new blocks that keeps a "latest block" table up to date for your API or UI.
//
//   npm install viem
//   export BLOCKMETRIC_RPC_URL=https://YOUR_ENDPOINT    # placeholder: the endpoint address you receive with access
//   export BLOCKMETRIC_RPC_TOKEN=...                    # your endpoint token (keep it on the server)
//   ADDRESS=0x... node watch-viem.mjs
//
// WebSocket connections per account depend on the plan (RPC Free: 2), so this script opens one and reads the other
// chains over HTTP. viem resubscribes after a reconnect; blocks missed during a drop come with the next head.
import { createPublicClient, defineChain, formatEther, http, webSocket } from 'viem'
import { arbitrum, base, mainnet } from 'viem/chains'

const RPC = (process.env.BLOCKMETRIC_RPC_URL ?? '').replace(/\/+$/, '')
const TOKEN = process.env.BLOCKMETRIC_RPC_TOKEN
if (!RPC || !TOKEN) throw new Error('Set BLOCKMETRIC_RPC_URL and BLOCKMETRIC_RPC_TOKEN')
const WS = RPC.replace(/^http/, 'ws')
const ADDRESS = process.env.ADDRESS ?? '0x0000000000000000000000000000000000000000'

const hyperevm = defineChain({ id: 999, name: 'HyperEVM', nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 }, rpcUrls: { default: { http: [`${RPC}/hyperevm/${TOKEN}`] } } })

// batch: true joins the calls of one tick into one HTTP request (each call still counts as one credit).
const clients = {
  eth: createPublicClient({ chain: mainnet, transport: http(`${RPC}/eth/${TOKEN}`, { batch: true }) }),
  base: createPublicClient({ chain: base, transport: http(`${RPC}/base/${TOKEN}`, { batch: true }) }),
  arbitrum: createPublicClient({ chain: arbitrum, transport: http(`${RPC}/arbitrum/${TOKEN}`, { batch: true }) }),
  hyperevm: createPublicClient({ chain: hyperevm, transport: http(`${RPC}/hyperevm/${TOKEN}`, { batch: true }) }),
}

const latest = {}
for (const [slug, client] of Object.entries(clients)) {
  const [block, balance] = await Promise.all([client.getBlockNumber(), client.getBalance({ address: ADDRESS })])
  latest[slug] = block
  console.log(`${slug.padEnd(9)} block ${block}  balance ${formatEther(balance)} ${client.chain.nativeCurrency.symbol}`)
}

// New heads on Base over WebSocket (one eth_subscribe("newHeads") under the hood).
const ws = createPublicClient({ chain: base, transport: webSocket(`${WS}/base/${TOKEN}`, { reconnect: true }) })
const stop = ws.watchBlocks({
  onBlock: (b) => {
    latest.base = b.number
    console.log(`base      new block ${b.number}  ${b.transactions.length} transactions`)
  },
  onError: (e) => console.error(`subscription: ${e.shortMessage ?? e.message}`),
})
process.once('SIGINT', () => {
  stop()
  process.exit(0)
})
