@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install a supported Node.js version first.
  pause
  exit /b 1
)
node portfolio-demo.cjs
pause
