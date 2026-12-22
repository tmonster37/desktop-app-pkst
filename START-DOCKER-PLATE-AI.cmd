@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\start-docker-plate-ai.ps1 %*
if errorlevel 1 pause
