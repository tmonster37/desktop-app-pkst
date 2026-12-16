[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('start', 'stop', 'check', 'open-wokwi', 'build-firmware')]
  [string]$Action,
  [switch]$NoPrompt
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path "$PSScriptRoot\..").Path
Set-Location $Root

$EnvFile = '.runtime/iot.env'
$DesktopExe = 'desktop/release/day35.2/win-unpacked/MainSmartParking.exe'
$InstallerGlob = 'desktop/release/day35.2/MAIN-Smart-Parking-Setup-*.exe'
$PortableGlob = 'desktop/release/day35.2/MAIN-Smart-Parking-Portable-*.exe'
$FirmwareBin = 'firmware/wokwi/build/parking.bin'
$ComposeFiles = @('-f', 'infra/iot/staging.yaml', '-f', 'infra/iot/desktop.yaml', '-f', 'infra/iot/broker.yaml')

function Test-DockerReady {
  docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
  return ($LASTEXITCODE -eq 0)
}

function Get-HttpStatus([string]$Url, [string]$CaCert = '') {
  if ($CaCert -and (Test-Path $CaCert)) {
    return (curl.exe -s --max-time 3 --cacert $CaCert -o NUL -w '%{http_code}' $Url)
  }
  return (curl.exe -s --max-time 3 -o NUL -w '%{http_code}' $Url)
}

switch ($Action) {
  'start' {
    Write-Host '=== MAIN SMART PARKING - KHOI DONG DAY 35.2 ===' -ForegroundColor Cyan
    if (!(Test-Path $EnvFile)) {
      Write-Host '[LOI] Thieu tep .runtime/iot.env. Chay ./infra/iot/local.ps1 va ./infra/iot/stage.ps1 truoc.' -ForegroundColor Red
      exit 1
    }
    if (!(Test-Path $DesktopExe)) {
      Write-Host "[LOI] Chua co ban dong goi $DesktopExe. Hay build Desktop release day35.2 truoc." -ForegroundColor Red
      exit 1
    }
    if (!(Test-DockerReady)) {
      Write-Host '[HUONG DAN] Docker Desktop chua chay. Vui long mo Docker Desktop, cho trang thai "Engine running", sau do chay lai START-DAY-35.2.cmd.' -ForegroundColor Yellow
      exit 1
    }

    # Tranh xung dot cong 18443/18883 neu parking-iot35 dang bat tu phien truoc (khong xoa volume)
    $iotRunning = docker ps --filter 'name=parking-iot35-' --format '{{.Names}}'
    if ($iotRunning) {
      Write-Host 'Dang tam dung cum cu parking-iot35 (giu nguyen du lieu) de tranh trung cong...'
      docker compose -p parking-iot35 --project-directory . --env-file $EnvFile -f infra/iot/broker.yaml -f infra/iot/staging.yaml stop | Out-Null
    }

    Write-Host 'Dang khoi dong PostgreSQL, Backend, Web, Nginx Proxy, MQTT Broker va MQTT Gateway (parking-ui35)...'
    docker compose -p parking-ui35 --project-directory . --env-file $EnvFile @ComposeFiles up -d
    if ($LASTEXITCODE -ne 0) {
      Write-Host '[LOI] Khong khoi dong duoc cac container parking-ui35.' -ForegroundColor Red
      exit 1
    }

    $backendOk = $false
    for ($i = 0; $i -lt 60; $i++) {
      if ((Get-HttpStatus 'http://127.0.0.1:18300/api/v1/auth/csrf') -eq '200') {
        $backendOk = $true
        break
      }
      Start-Sleep -Seconds 2
    }
    if (!$backendOk) {
      Write-Host '[LOI] Backend http://127.0.0.1:18300 khong san sang trong thoi gian cho.' -ForegroundColor Red
      exit 1
    }

    $webCode = Get-HttpStatus 'https://127.0.0.1:18443/api/v1/auth/csrf' '.runtime/iot/server.crt'
    Write-Host "Backend HTTP  : http://127.0.0.1:18300 (HTTP 200)" -ForegroundColor Green
    Write-Host "Web HTTPS/WSS : https://localhost:18443 (HTTP $webCode)" -ForegroundColor Green

    $userData = Join-Path $Root '.runtime\desktop-preview352'
    $env:PARKING_API_BASE_URL = 'http://127.0.0.1:18300'
    Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
    Start-Process -FilePath (Resolve-Path $DesktopExe).Path -ArgumentList @("--user-data-dir=`"$userData`"") -WorkingDirectory $Root -WindowStyle Normal
    Write-Host "Desktop App   : Da mo ($DesktopExe)" -ForegroundColor Green

    $envData = Get-Content $EnvFile | ConvertFrom-StringData
    Write-Host ''
    Write-Host "Tai khoan Admin thu nghiem : $($envData.ADMIN_USERNAME)" -ForegroundColor Cyan
    Write-Host 'Luu y: Khong in mat khau ra man hinh de bao mat.'
    if (!$NoPrompt) {
      $choice = Read-Host 'Nhan Y roi Enter de sao chep mat khau Admin thu nghiem vao Clipboard (hoac Enter de bo qua)'
      if ($choice -eq 'Y' -or $choice -eq 'y') {
        Set-Clipboard -Value $envData.ADMIN_PASSWORD
        Write-Host 'Da sao chep vao Clipboard. Dan bang Ctrl+V vao o mat khau, sau do nhan Enter tai day de xoa Clipboard.'
        Read-Host | Out-Null
        if ((Get-Clipboard -Raw) -ceq $envData.ADMIN_PASSWORD) { Set-Clipboard -Value '' }
      }
    }
    Write-Host ''
    Write-Host 'Huong dan mo Wokwi ESP32 Simulator:' -ForegroundColor Cyan
    Write-Host '  1. Chay OPEN-WOKWI.cmd hoac mo thu muc firmware/wokwi trong VS Code.'
    Write-Host '  2. Nhan F1 -> chon "Wokwi: Start Simulator".'
  }

  'stop' {
    Write-Host '=== DUNG HE THONG THU NGHIEM DAY 35.2 (GIU NGUYEN DU LIEU) ===' -ForegroundColor Yellow
    if (!(Test-DockerReady)) {
      Write-Host '[CANH BAO] Docker Desktop chua chay. Khong can dung container.' -ForegroundColor Yellow
      exit 0
    }
    if (Test-Path $EnvFile) {
      docker compose -p parking-ui35 --project-directory . --env-file $EnvFile @ComposeFiles stop
    } else {
      docker compose -p parking-ui35 stop
    }
    Write-Host 'Da dung cac container cua parking-ui35 (khong xoa database hoac Docker volume).' -ForegroundColor Green
  }

  'check' {
    Write-Host '=== KIEM TRA TRANG THAI HE THONG DAY 35.2 ===' -ForegroundColor Cyan
    $dockerOk = Test-DockerReady
    Write-Host ("Docker Desktop     : " + $(if ($dockerOk) { 'OK' } else { 'CHUA CHAY' }))
    if ($dockerOk) {
      $names = @('parking-ui35-db-1', 'parking-ui35-backend-1', 'parking-ui35-frontend-1', 'parking-ui35-proxy-1', 'parking-ui35-broker-1', 'parking-ui35-gateway-1')
      foreach ($n in $names) {
        $st = docker ps --filter "name=^/$n$" --format '{{.Status}}'
        Write-Host ("Container {0,-24} : {1}" -f $n, $(if ($st) { $st } else { 'CHUA CHAY' }))
      }
    }
    $cApi = Get-HttpStatus 'http://127.0.0.1:18300/api/v1/auth/csrf'
    $cWeb = Get-HttpStatus 'https://127.0.0.1:18443/api/v1/auth/csrf' '.runtime/iot/server.crt'
    Write-Host "Backend HTTP 18300 : HTTP $cApi"
    Write-Host "Web/WSS TLS 18443  : HTTP $cWeb"

    $ports = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
      Where-Object { $_.LocalPort -in @(3000, 3100, 5440, 18300, 18443, 18883) } |
      Select-Object -ExpandProperty LocalPort -Unique | Sort-Object
    Write-Host ("Cong TCP dang mo   : " + ($ports -join ', '))

    $deskProc = Get-Process MainSmartParking -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }
    Write-Host ("Desktop dang chay  : " + $(if ($deskProc) { "CO (PID $($deskProc.Id -join ', '))" } else { 'KHONG' }))
    Write-Host ("Desktop unpacked   : " + $(if (Test-Path $DesktopExe) { 'SAN SANG' } else { 'CHUA BUILD' }))
    Write-Host ("Windows Installer  : " + $(if (Get-Item $InstallerGlob -ErrorAction SilentlyContinue) { 'SAN SANG' } else { 'CHUA BUILD' }))
    Write-Host ("Windows Portable   : " + $(if (Get-Item $PortableGlob -ErrorAction SilentlyContinue) { 'SAN SANG' } else { 'CHUA BUILD' }))
    if (Test-Path $FirmwareBin) {
      $sizeKb = [math]::Round((Get-Item $FirmwareBin).Length / 1024, 1)
      Write-Host "Firmware parking.bin: SAN SANG ($sizeKb KB)"
    } else {
      Write-Host 'Firmware parking.bin: CHUA BUILD (chay BUILD-FIRMWARE.cmd)'
    }
    if ($cApi -ne '200') {
      Write-Host '[LUU Y] Backend 18300 chua san sang. Hay chay START-DAY-35.2.cmd neu muon dung ngay.' -ForegroundColor Yellow
    }
  }

  'open-wokwi' {
    Write-Host '=== MO WOKWI SIMULATOR (VS CODE) ===' -ForegroundColor Cyan
    if (!(Test-Path $FirmwareBin)) {
      Write-Host '[CANH BAO] Chua co firmware/wokwi/build/parking.bin. Hay chay BUILD-FIRMWARE.cmd truoc.' -ForegroundColor Yellow
    } else {
      Write-Host "Firmware san sang: $FirmwareBin" -ForegroundColor Green
    }
    $codeCmd = Get-Command code -ErrorAction SilentlyContinue
    if (!$codeCmd) {
      Write-Host '[LOI] Khong tim thay lenh VS Code (code) trong PATH. Hay mo thu muc firmware/wokwi thu cong bang VS Code.' -ForegroundColor Red
      exit 1
    }
    $exts = & code --list-extensions 2>$null
    if ($exts -contains 'wokwi.wokwi-vscode') {
      Write-Host 'Extension Wokwi (wokwi.wokwi-vscode): DA CAI DAT' -ForegroundColor Green
    } else {
      Write-Host '[CANH BAO] Chua thay extension wokwi.wokwi-vscode trong VS Code. Hay cai "Wokwi Simulator" trong VS Code Extensions.' -ForegroundColor Yellow
    }
    & code (Join-Path $Root 'firmware\wokwi')
    Write-Host 'Trong VS Code vua mo: nhan F1 -> chon "Wokwi: Start Simulator".'
  }

  'build-firmware' {
    Write-Host '=== BIEN DICH FIRMWARE ESP32 (WOKWI LOCAL BACKEND) ===' -ForegroundColor Cyan
    $hasLocalCli = Test-Path '.runtime/arduino/cli/arduino-cli.exe'
    $hasGlobalCli = [bool](Get-Command arduino-cli -ErrorAction SilentlyContinue)
    if (!$hasLocalCli -and !$hasGlobalCli) {
      Write-Host '[LOI] Khong tim thay arduino-cli trong .runtime/arduino/cli hoac PATH.' -ForegroundColor Red
      exit 1
    }
    if (!(Test-Path $EnvFile)) {
      Write-Host '[LOI] Thieu .runtime/iot.env chua khoa thiet bi thu nghiem ESP32-01.' -ForegroundColor Red
      exit 1
    }
    & "$PSScriptRoot\..\firmware\wokwi\build.ps1" -LocalBackend
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    if (Test-Path $FirmwareBin) {
      $len = (Get-Item $FirmwareBin).Length
      Write-Host "Da bien dich thanh cong: $FirmwareBin ($len bytes)." -ForegroundColor Green
    }
  }
}
