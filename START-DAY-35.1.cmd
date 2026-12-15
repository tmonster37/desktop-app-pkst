@echo off
cd /d "%~dp0"
pwsh.exe -NoProfile -File "%~dp0scripts\preview351.ps1"
if errorlevel 1 pause
