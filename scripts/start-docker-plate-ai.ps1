param([switch]$TestImages, [switch]$NoDesktop)
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/.."

$envPath = Join-Path $PWD '.env'
if (!(Test-Path -LiteralPath $envPath)) {
  throw 'Missing .env in worktree root.'
}
$token = $null
foreach ($line in Get-Content -LiteralPath $envPath -Encoding UTF8) {
  if ($line -match '^\s*PARKING_PLATE_TOKEN\s*=\s*(.+?)\s*$') {
    $token = $Matches[1]
    break
  }
}
if (!$token -or $token -notmatch '^[a-f0-9]{64}$') {
  throw 'PARKING_PLATE_TOKEN missing or invalid in .env (expected 64 lowercase hex chars).'
}
if (!$env:PLATE_LAB) { $env:PLATE_LAB = 'D:\desktop app\plate-lab' }
$pythonExe = Join-Path $env:PLATE_LAB '.venv\Scripts\python.exe'
if (!(Test-Path -LiteralPath $pythonExe)) {
  throw "Python venv not found at $pythonExe"
}

$source = 'camera'
if ($TestImages) {
  $source = 'test_images'
  $env:PLATE_TEST_CONTROL = "$PWD\.runtime\test-image.txt"
  if (!(Test-Path -LiteralPath $env:PLATE_TEST_CONTROL)) {
    'Tgmt_0368' | Set-Content -LiteralPath $env:PLATE_TEST_CONTROL
  }
  Write-Warning 'MO PHONG BANG ANH THU - Khong su dung tai cong that'
}

if (!(Get-NetTCPConnection -State Listen -LocalPort 18357 -ErrorAction SilentlyContinue)) {
  New-Item -ItemType Directory -Force -Path "$PWD\.runtime" | Out-Null
  $env:PLATE_TOKEN = $token
  try {
    $worker = Start-Process -FilePath $pythonExe -ArgumentList "ai-service/$source.py" -WindowStyle Hidden -PassThru -RedirectStandardOutput "$PWD\.runtime\docker-camera.log" -RedirectStandardError "$PWD\.runtime\docker-camera.err"
  } finally {
    Remove-Item Env:PLATE_TOKEN -ErrorAction SilentlyContinue
  }
  for ($i = 0; $i -lt 120; $i++) {
    if ($worker.HasExited) { throw 'AI camera worker failed. Check .runtime/docker-camera.err' }
    if ((Test-Path "$PWD\.runtime\docker-camera.log") -and (Select-String -Quiet -Path "$PWD\.runtime\docker-camera.log" -Pattern '^READY')) { break }
    Start-Sleep -Seconds 1
  }
  if ($i -eq 120) { throw 'AI camera startup timed out.' }
  Write-Host "AI Camera worker READY (PID $($worker.Id), source=$source)"
} else {
  Write-Host 'AI Camera worker already listening on 127.0.0.1:18357'
}

docker compose up -d
if ($LASTEXITCODE -ne 0) { throw 'docker compose up -d failed' }

for ($i = 0; $i -lt 60; $i++) {
  try {
    $res = Invoke-WebRequest -Uri 'http://localhost:3000/api/v1/auth/csrf' -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
    if ($res.StatusCode -eq 200) { break }
  } catch {
    Start-Sleep -Seconds 1
  }
}
Write-Host 'Main Docker stack is up at http://localhost:3000'

if (!$NoDesktop) {
  $env:PARKING_API_BASE_URL = 'http://localhost:3000'
  $env:PARKING_PLATE_TOKEN = $token
  $electron = Join-Path $PWD 'desktop\node_modules\electron\dist\electron.exe'
  try {
    Start-Process -FilePath $electron -ArgumentList ('desktop --user-data-dir="' + "$PWD\.runtime\docker-desktop-profile" + '"') -Wait
  } finally {
    Remove-Item Env:PARKING_PLATE_TOKEN -ErrorAction SilentlyContinue
  }
}
