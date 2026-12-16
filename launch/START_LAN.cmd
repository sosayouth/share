@echo off
setlocal
cd /d "%~dp0" || exit /b 1
"%~dp0SHARE.exe" --lan
exit /b %ERRORLEVEL%
