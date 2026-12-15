@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto missing
node -e "if(Number(process.versions.node.split('.')[0])<22)process.exit(1)"
if errorlevel 1 goto missing
node preflight.mjs
if errorlevel 1 goto invalid
if /i "%~1"=="--check" exit /b 0
set SHARE_LAN=0
node server\lan.js
pause
exit /b
:invalid
echo Package integrity check failed. Obtain a fresh verified package.
if /i "%~1"=="--check" exit /b 1
pause
exit /b 1
:missing
echo Node.js 22 or later is required. Use the institution-approved installation process.
if /i "%~1"=="--check" exit /b 1
pause
exit /b 1
