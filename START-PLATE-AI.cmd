@echo off
cd /d "%~dp0"
pwsh -NoProfile -File scripts\plate-preview.ps1
if errorlevel 1 pause
