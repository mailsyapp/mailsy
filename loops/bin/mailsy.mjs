#!/usr/bin/env node
process.removeAllListeners('warning')
process.on('warning', (warning) => {
  if (warning.name === 'ExperimentalWarning') return
  if (warning.code === 'MODULE_TYPELESS_PACKAGE_JSON') return
  console.warn(warning)
})
process.stdout.on('error', (error) => {
  if (error.code === 'EPIPE') process.exit(0)
  throw error
})
const { main } = await import('../cli.ts')
try {
  process.exitCode = await main(process.argv.slice(2))
} catch (error) {
  console.error(`mailsy: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
}
