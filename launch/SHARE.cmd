@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "NODE_OPTIONS="
set "NODE_PATH="
set "SHARE_LAN=0"
set "NODE_EXE=%~dp0runtime\node.exe"
if not exist "%NODE_EXE%" goto invalid
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; try {$sha=[System.Security.Cryptography.SHA256]::Create(); $stream=[System.IO.File]::OpenRead($env:NODE_EXE); try {$actual=[System.BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','')} finally {$stream.Dispose(); $sha.Dispose()}; if ($actual -ne 'f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825') {exit 1}; exit 0} catch {exit 1}"
if errorlevel 1 goto invalid
if /i "%~1"=="--check" goto check
if /i "%~1"=="--ready" goto ready
if /i "%~1"=="--no-browser" goto teststart
if not "%~1"=="" exit /b 2
"%NODE_EXE%" app\portable-start.mjs
set "SHARE_EXIT=%ERRORLEVEL%"
echo SHARE has stopped.
pause
exit /b %SHARE_EXIT%
:check
"%NODE_EXE%" app\preflight.mjs
exit /b %ERRORLEVEL%
:ready
"%NODE_EXE%" app\preflight.mjs --ready
exit /b %ERRORLEVEL%
:teststart
"%NODE_EXE%" app\portable-start.mjs --no-browser
exit /b %ERRORLEVEL%
:invalid
echo SHARE runtime missing or integrity check failed. Obtain a fresh verified package.
if not "%~1"=="" exit /b 1
pause
exit /b 1
