#!/usr/bin/env node
// Kill a scaffold server by the TCP port it listens on, cross-platform.
// serve.sh cannot rely on the recorded pid alone on Windows: Git Bash wraps
// native processes, so the pid file names an MSYS shim whose death leaves
// the node server alive. The port alone is not proof of ownership though —
// the server can die and the port be reused — so a listener is killed only
// when its own command line carries the expected marker (the vite config
// path the scaffold was started with).
// Usage: node kill-port.mjs <port> <cmdline-marker>
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const [, , port, marker] = process.argv
if (!port || Number.isNaN(Number(port)) || !marker) {
  console.error('usage: kill-port.mjs <port> <cmdline-marker>')
  process.exit(2)
}

function commandLineOf(pid) {
  try {
    if (process.platform === 'win32') {
      return execFileSync(
        'powershell',
        ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`],
        { encoding: 'utf8' }
      ).trim()
    }
    if (process.platform === 'linux') {
      return readFileSync(`/proc/${pid}/cmdline`, 'utf8').replace(/\0/g, ' ')
    }
    return execFileSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

function kill(pid, label) {
  const commandLine = commandLineOf(pid)
  if (!commandLine.includes(marker)) {
    console.log(`pid ${pid} on ${port} is not the scaffold server (${commandLine.slice(0, 120) || 'command line unreadable'}) — leaving it alone`)
    return
  }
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
