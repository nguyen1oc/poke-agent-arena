#!/usr/bin/env bash
# Mở Poke Agent Arena (Linux). Cần Node.js 20+.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "[poke-arena] Chưa cài Node.js. Hãy cài Node.js 20 trở lên (https://nodejs.org) rồi chạy lại." >&2
  exit 1
fi
exec node scripts/launch.mjs "$@"
