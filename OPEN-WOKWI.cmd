@echo off
setlocal
cd /d "%~dp0"
where pwsh >nul 2>nul
if %ERRORLEVEL%==0 (
  pwsh -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\day352.ps1" -Action open-wokwi
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\day352.ps1" -Action open-wokwi
)
endlocal
