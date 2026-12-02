@echo off
setlocal
cd /d "%~dp0"
node scripts\build-gui.js --open
if errorlevel 1 (
  echo GUI build failed.
  pause
  exit /b 1
)
endlocal
