#!/usr/bin/env bash
# Mở Poke Agent Arena (Linux). Cần Node.js 22+.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  case "${ARENA_LANG:-${LC_ALL:-${LANG:-}}}" in
    vi*) echo "[poke-arena] Chưa cài Node.js. Hãy cài Node.js 22 trở lên (https://nodejs.org) rồi chạy lại." >&2 ;;
    *) echo "[poke-arena] Node.js is not installed. Install Node.js 22 or newer (https://nodejs.org) and run again." >&2 ;;
  esac
  exit 1
fi
exec node scripts/launch.mjs "$@"
