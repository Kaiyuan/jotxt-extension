@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0sign-extension.ps1" %*
exit /b %errorlevel%
