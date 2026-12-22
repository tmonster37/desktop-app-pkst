@echo off
cd /d "%~dp0"
pwsh -NoProfile -File scripts\plate-preview.ps1 -TestImages
if errorlevel 1 pause
