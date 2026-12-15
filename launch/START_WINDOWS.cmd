@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto missing
node -e "if(Number(process.versions.node.split('.')[0])<22)process.exit(1)"
if errorlevel 1 goto missing
set SHARE_LAN=0
node server\lan.js
pause
exit /b
:missing
echo Node.js 22 or later is required. Use the institution-approved installation process.
pause
exit /b 1
