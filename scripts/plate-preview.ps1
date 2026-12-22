param([switch]$TestImages,[switch]$CheckOnly)
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$config=Get-Content .runtime/iot.env -Raw | ConvertFrom-StringData
foreach($key in 'DEVICE_KEY','ADMIN_USERNAME','ADMIN_PASSWORD','DB_USER','DB_PASSWORD'){
  if(!$config[$key]){throw "Missing $key"}
}
if(Get-NetTCPConnection -State Listen -LocalPort 18300 -ErrorAction SilentlyContinue){throw 'Port 18300 in use. Stop previous preview first.'}
docker compose -p parking-plate-local --env-file .runtime/iot.env -f ai-service/db.yml up -d --wait
if($LASTEXITCODE){throw 'Check Docker Desktop'}
if(!$env:PLATE_LAB){$env:PLATE_LAB='D:\desktop app\plate-lab'}
$env:PLATE_TOKEN=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N')
$source='camera'
if($TestImages){
  $source='test_images'
  $env:PLATE_TEST_CONTROL="$PWD\.runtime\test-image.txt"
  'Tgmt_0368' | Set-Content $env:PLATE_TEST_CONTROL
  Write-Warning 'MÔ PHỎNG BẰNG ẢNH THỬ • Không sử dụng tại cổng thật'
}
if(Get-NetTCPConnection -State Listen -LocalPort 18357 -ErrorAction SilentlyContinue){throw 'AI worker already running'}
try {
  $worker=Start-Process "$env:PLATE_LAB\.venv\Scripts\python.exe" -ArgumentList "ai-service/$source.py" -WindowStyle Hidden -PassThru -RedirectStandardOutput .runtime/camera.log -RedirectStandardError .runtime/camera.err
  for($i=0;$i -lt 120;$i++){
    if($worker.HasExited){throw 'Camera startup failed. Check .runtime/camera.err'}
    if(Select-String -Quiet -Path .runtime/camera.log -Pattern '^READY'){break}
    Start-Sleep 1
  }
  if($i -eq 120){throw 'Model startup timed out'}
$env:PARKING_PLATE_ENABLED='true'
$env:PARKING_PLATE_TOKEN=$env:PLATE_TOKEN
$env:SERVER_PORT='18300'
$env:SERVER_ADDRESS='127.0.0.1'
$env:MANAGEMENT_SERVER_PORT='18301'
$env:DATABASE_URL='jdbc:postgresql://127.0.0.1:18358/parking'
$env:PAYMENT_MODE='mock'
$env:SPRING_PROFILES_ACTIVE='dev'
$env:PUBLIC_URL='http://127.0.0.1:18300'
foreach($key in 'DEVICE_KEY','ADMIN_USERNAME','ADMIN_PASSWORD','DB_USER','DB_PASSWORD'){
  Set-Item "Env:$key" $config[$key]
}
$server=Start-Process java -ArgumentList '-jar backend/target/parking-api-1.0.0.jar' -PassThru -WindowStyle Hidden -RedirectStandardOutput .runtime/plate-api.log -RedirectStandardError .runtime/plate-api.err
$probe=$env:PLATE_TOKEN
foreach($key in 'DEVICE_KEY','ADMIN_USERNAME','ADMIN_PASSWORD','DB_USER','DB_PASSWORD','PLATE_TOKEN','PARKING_PLATE_TOKEN'){
  Remove-Item "Env:$key"
}
for($i=0;$i -lt 100;$i++){
  if($server.HasExited){throw 'Check .runtime/plate-api.log'}
  if((curl.exe -s --max-time 2 -o NUL -w '%{http_code}' http://127.0.0.1:18300/api/v1/auth/csrf) -eq '200'){break}
  Start-Sleep 1
}
if($i -eq 100){throw 'API timeout'}
if($CheckOnly){
  $headers=@{Authorization="Bearer $probe"}
  $body=@{eventId=[guid]::NewGuid();gate='IN'}|ConvertTo-Json
  $reply=Invoke-RestMethod http://127.0.0.1:18357/scan -Method Post -Headers $headers -ContentType application/json -Body $body -TimeoutSec 5
  if($TestImages -and $reply.result -ne '30F71578'){throw 'Unexpected test recognition'}
  if($reply.result -eq 'CAMERA_UNAVAILABLE'){throw 'Webcam không trả khung hình'}
  Write-Host 'Backend and local AI responded'
  return
}
$env:PARKING_API_BASE_URL='http://127.0.0.1:18300'
Write-Host "Admin: $($config.ADMIN_USERNAME)"
if((Read-Host 'Y + Enter để sao chép mật khẩu demo') -eq 'Y'){Set-Clipboard $config.ADMIN_PASSWORD}
  Start-Process desktop/node_modules/electron/dist/electron.exe -ArgumentList ('desktop --user-data-dir="' + "$PWD\.runtime\plate-profile" + '"') -Wait
} finally {
  foreach($proc in $server,$worker){if($proc -and !$proc.HasExited){$proc.Kill($true)}}
  if(!$CheckOnly -and (Get-Clipboard -Raw) -ceq $config.ADMIN_PASSWORD){Set-Clipboard -Value ''}
}

