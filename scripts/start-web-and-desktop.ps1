param([switch]$Build, [switch]$Lan)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot

function Test-WebReady {
    try {
        $null = Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/v1/auth/csrf' -TimeoutSec 2
        return $true
    } catch {
        return $false
    }
}

if (!(Test-WebReady)) {
    Write-Host 'Starting Backend + Web (http://localhost:3000)...'
    if ($Build) {
        & "$PSScriptRoot/start-local.ps1" -Lan:$Lan
    } else {
        & "$PSScriptRoot/start-local.ps1" -SkipBuild -Lan:$Lan
    }
} else {
    Write-Host 'Backend + Web already running at http://localhost:3000'
}

$desktopDir = Join-Path $projectRoot 'desktop'
if ($Build -or !(Test-Path -LiteralPath (Join-Path $desktopDir 'out/main/index.js'))) {
    Write-Host 'Building Desktop App...'
    Push-Location $desktopDir
    npm.cmd run build
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'Desktop build failed' }
    Pop-Location
}

$env:PARKING_API_BASE_URL = 'http://localhost:3000'
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$electronBin = Join-Path $desktopDir 'node_modules/electron/dist/electron.exe'
if (!(Test-Path -LiteralPath $electronBin)) {
    throw "Electron binary not found at $electronBin. Run npm install in desktop/ first."
}

$desktopProc = Start-Process -FilePath $electronBin -ArgumentList @('.') -WorkingDirectory $desktopDir -PassThru
Write-Host "Web URL: http://localhost:3000"
Write-Host "Desktop App launched (PID: $($desktopProc.Id)) -> API http://localhost:3000"
