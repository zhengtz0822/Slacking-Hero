@echo off
chcp 65001 >nul
title Moyu Coop Server

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERROR] Node.js not found.
  echo Please install Node.js 18+ and add node to PATH.
  echo https://nodejs.org/
  echo.
  pause
  exit /b 1
)

if not defined PORT set "PORT=8787"
set "NODE_ENV=production"

echo.
echo ==========================================
echo   Moyu Coop Server
echo ==========================================
echo   Port: %PORT%
echo   Dir : %~dp0
echo.
echo   Keep this window open while serving.
echo   Players open the URL printed below.
echo   Stop: Ctrl+C.
echo ==========================================
echo.

node server.js

echo.
echo [INFO] Server exited. Exit code: %errorlevel%
echo If this was not intentional, check the error above.
echo.
pause
