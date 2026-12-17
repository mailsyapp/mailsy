#!/usr/bin/env node
// Cross-platform `timeout`: run-all.sh cannot use the shell builtin because
// Git Bash on Windows resolves `timeout` to TIMEOUT.EXE, which takes no
// command. Usage: node run-with-timeout.mjs <seconds> <command> [args...]
// Exit: the command's own code, or 124 when it outlives the budget.
import { spawn } from 'node:child_process'

const [, , seconds, command, ...args] = process.argv
if (!seconds || !command || Number.isNaN(Number(seconds))) {
  console.error('usage: run-with-timeout.mjs <seconds> <command> [args...]')
  process.exit(2)
}
const child = spawn(command, args, { stdio: 'inherit' })
let expired = false
const timer = setTimeout(() => {
  expired = true
  child.kill('SIGTERM')
  setTimeout(() => child.kill('SIGKILL'), 5000).unref()
}, Number(seconds) * 1000)
child.on('exit', (code, signal) => {
  clearTimeout(timer)
  if (expired) process.exit(124)
  if (code !== null) process.exit(code)
  process.exit(signal === 'SIGTERM' ? 143 : 1)
})
child.on('error', (error) => {
  clearTimeout(timer)
  console.error(`run-with-timeout: ${error.message}`)
  process.exit(2)
})
