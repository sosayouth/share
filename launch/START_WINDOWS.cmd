@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 goto invalid
where node >nul 2>nul
if errorlevel 1 goto missing
node -e "if(Number(process.versions.node.split('.')[0])<22)process.exit(1)"
if errorlevel 1 goto missing
if /i "%~1"=="--ready" goto ready
if /i "%~1"=="--check" goto check
if not "%~1"=="" goto usage
node preflight.mjs --ready
if errorlevel 1 goto notready
set SHARE_LAN=0
echo Starting SHARE in local-only mode. Open the address shown below.
echo Keep this window open. Do not share the presenter key.
node server\lan.js
set "SHARE_EXIT=%ERRORLEVEL%"
if not "%SHARE_EXIT%"=="0" echo SHARE could not start or stopped with an error. Check the message above and contact IT.
pause
exit /b %SHARE_EXIT%
:ready
node preflight.mjs --ready
exit /b %ERRORLEVEL%
:check
node preflight.mjs
if errorlevel 1 goto invalid
exit /b 0
:notready
echo Package or local port check failed. See the message above.
pause
exit /b 1
:invalid
echo Package integrity check failed. Obtain a fresh verified package.
if /i "%~1"=="--check" exit /b 1
if /i "%~1"=="--ready" exit /b 1
pause
exit /b 1
:missing
echo Node.js 22 or later is required. Use the institution-approved installation process.
if /i "%~1"=="--check" exit /b 1
if /i "%~1"=="--ready" exit /b 1
pause
exit /b 1
:usage
echo Usage: START_WINDOWS.cmd [--check ^| --ready]
exit /b 2
