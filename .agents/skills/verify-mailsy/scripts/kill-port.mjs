#!/usr/bin/env node
// Kill whatever listens on a TCP port, cross-platform. serve.sh cannot rely
// on the recorded pid alone on Windows: Git Bash wraps native processes, so
// the pid file names an MSYS shim whose death leaves the node server alive.
// Usage: node kill-port.mjs <port>
import { execFileSync } from 'node:child_process'

const port = process.argv[2]
if (!port || Number.isNaN(Number(port))) {
  console.error('usage: kill-port.mjs <port>')
  process.exit(2)
}

function kill(pid, label) {
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'pipe' })
    } else {
      process.kill(pid, 'SIGKILL')
    }
    console.log(`killed pid ${pid} (${label})`)
  } catch (error) {
    console.error(`kill-port: could not kill pid ${pid}: ${error.message}`)
  }
}

if (process.platform === 'win32') {
  // netstat rows look like:  TCP    127.0.0.1:4317    0.0.0.0:0    LISTENING    12345
  const out = execFileSync('netstat', ['-ano'], { encoding: 'utf8' })
  const pids = new Set()
  for (const line of out.split('\n')) {
    const cols = line.trim().split(/\s+/)
    if (cols.length >= 5 && cols[0] === 'TCP' && cols[3] === 'LISTENING' && cols[1].endsWith(`:${port}`)) {
      pids.add(Number(cols[4]))
    }
  }
  if (pids.size === 0) console.log(`nothing listens on ${port}`)
  for (const pid of pids) kill(pid, 'netstat listener')
} else {
  let out = ''
  try {
    out = execFileSync('lsof', ['-ti', `tcp:${port}`, '-s', 'tcp:listen'], { encoding: 'utf8' })
  } catch {
    console.log(`nothing listens on ${port}`)
    process.exit(0)
  }
  for (const line of out.split('\n')) {
    const pid = Number(line.trim())
    if (pid) kill(pid, 'lsof listener')
  }
}
