#!/usr/bin/env node
import { main } from './cli.js'

// `blockmetric … | head`: a closed pipe ends the program quietly.
process.stdout.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code === 'EPIPE' || e.code === 'EOF') process.exit(0)
  throw e
})

main().then(
  (code) => {
    process.exitCode = code
  },
  (e: unknown) => {
    process.stderr.write(`${(e as Error)?.stack ?? String(e)}
`)
    process.exitCode = 1
  },
)
