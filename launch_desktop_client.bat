@echo off
title DelugeRPG Stealth Client v2.0
taskkill /f /im electron.exe >nul 2>&1
ping -n 2 127.0.0.1 >nul 2>&1
cd /d "%~dp0desktop-client"
echo Starting DelugeRPG Stealth Client v2.0...
set "ELECTRON_RUN_AS_NODE="
node start_client.js --verify-only
if errorlevel 1 (
  pause
  exit /b 1
)
if exist "node_modules\electron\dist\electron.exe" (
  start "" "node_modules\electron\dist\electron.exe" .
  exit /b 0
)
if exist "%APPDATA%\npm\node_modules\electron\dist\electron.exe" (
  start "" "%APPDATA%\npm\node_modules\electron\dist\electron.exe" .
  exit /b 0
)
npx electron .
