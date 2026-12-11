@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo [poke-arena] Node.js is not installed. Install Node.js 22 or newer ^(https://nodejs.org^) and run again.
  echo [poke-arena] Chua cai Node.js. Hay cai Node.js 22 tro len ^(https://nodejs.org^) roi chay lai.
  pause
  exit /b 1
)
node scripts\launch.mjs %*
if errorlevel 1 pause
