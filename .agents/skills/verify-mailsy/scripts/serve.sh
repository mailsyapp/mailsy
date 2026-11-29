#!/bin/bash
# Server lifecycle for verification runs. Kills only what it started.
# Usage: RUN_ID=<id> VERIFY_MAILSY_PORT=<port> ./scripts/serve.sh start|stop
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
SKILL_DIR="$(dirname "$HERE")"
if [ -n "${VERIFY_MAILSY_REPO:-}" ]; then
  REPO="$VERIFY_MAILSY_REPO"
elif REPO="$(git -C "$HERE" rev-parse --show-toplevel 2>/dev/null)"; then
  :
else
  # SKILL_DIR sits three levels under the repo root: <repo>/.agents/skills/<skill>.
  REPO="$(cd "$SKILL_DIR/../../.." && pwd)"
fi
# RUN_ID names the run dir under /tmp; refuse any value that could escape it.
if [ -n "${RUN_ID:-}" ]; then
  case "$RUN_ID" in
    *[!A-Za-z0-9._-]*)
      echo "RUN_ID may contain only letters, digits, '.', '_' and '-' (got '$RUN_ID')" >&2
      exit 2
      ;;
  esac
fi
PORT="${VERIFY_MAILSY_PORT:-4317}"
RUN_DIR="/tmp/verify-mailsy-${RUN_ID:-default}"
PID_FILE="$RUN_DIR/server.pid"
LOG_FILE="$RUN_DIR/server.log"

cmd="${1:-}"
case "$cmd" in
  start)
    mkdir -p "$RUN_DIR"
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "server already running for RUN_ID=${RUN_ID:-default} (pid $(cat "$PID_FILE"))" >&2
      exit 1
    fi
    if curl -sf -o /dev/null "http://127.0.0.1:${PORT}/" 2>/dev/null; then
      echo "port $PORT already answers and is not ours — pick another VERIFY_MAILSY_PORT" >&2
      exit 1
    fi
    # Run vite's entrypoint as the node process itself: the .bin shim is a
    # launcher whose pid would wrap the real server, and the child process
    # outlives a kill of the shim (no pgrep on Git Bash to find it).
    (cd "$REPO" && VERIFY_MAILSY_PORT="$PORT" nohup node node_modules/vite/bin/vite.js \
      -c "$SKILL_DIR/scaffold/vite.verify.config.mjs" >"$LOG_FILE" 2>&1 &
      echo $! >"$PID_FILE")
    for _ in $(seq 1 100); do
      if curl -sf -o /dev/null "http://127.0.0.1:${PORT}/" 2>/dev/null; then
        echo "READY http://127.0.0.1:${PORT}/"
        exit 0
      fi
      sleep 0.3
    done
    echo "server did not become ready in 30s; see $LOG_FILE" >&2
    "$0" stop >/dev/null 2>&1 || true
    exit 1
    ;;
  stop)
    if [ ! -f "$PID_FILE" ]; then
      echo "no server recorded for RUN_ID=${RUN_ID:-default}; nothing to stop"
      exit 0
    fi
    PID="$(cat "$PID_FILE")"
    # Kill direct children first where they can be listed (pgrep is absent
    # from Git Bash); on Windows taskkill takes the whole process tree.
    if command -v pgrep >/dev/null 2>&1; then
      for CHILD in $(pgrep -P "$PID" 2>/dev/null); do
        kill "$CHILD" 2>/dev/null || true
      done
    fi
    if command -v taskkill >/dev/null 2>&1; then
      taskkill //PID "$PID" //T //F >/dev/null 2>&1 || true
    fi
    if kill -0 "$PID" 2>/dev/null; then
      kill "$PID" 2>/dev/null || true
      for _ in $(seq 1 50); do
        kill -0 "$PID" 2>/dev/null || break
        sleep 0.2
      done
      kill -9 "$PID" 2>/dev/null || true
      echo "stopped pid $PID"
    else
      echo "pid $PID already dead"
    fi
    # The recorded pid can be an MSYS wrapper rather than the node server
    # itself, so the port is the authority: anything still listening after
    # the kill is ours to take down.
    if curl -sf -o /dev/null "http://127.0.0.1:${PORT}/" 2>/dev/null; then
      node "$HERE/kill-port.mjs" "$PORT" vite.verify.config.mjs >/dev/null 2>&1 || true
      for _ in $(seq 1 20); do
        curl -sf -o /dev/null "http://127.0.0.1:${PORT}/" 2>/dev/null || break
        sleep 0.2
      done
      if curl -sf -o /dev/null "http://127.0.0.1:${PORT}/" 2>/dev/null; then
        echo "warning: port $PORT still answers after stop" >&2
      fi
    fi
    rm -rf "$RUN_DIR"
    ;;
  *)
    echo "usage: RUN_ID=<id> VERIFY_MAILSY_PORT=<port> serve.sh start|stop" >&2
    exit 2
    ;;
esac
