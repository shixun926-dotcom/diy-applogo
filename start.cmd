@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 22.15 or newer.
  pause
  exit /b 1
)
node server.mjs --open
if errorlevel 1 pause
