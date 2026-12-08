@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-web-and-desktop.ps1"
if errorlevel 1 pause
