param([switch]$CheckOnly)
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$exe='desktop/release/day35.1/win-unpacked/MainSmartParking.exe'
if(!(Test-Path $exe)){throw 'Build the preview first.'}
if(!(Test-Path .runtime/iot.env)){throw 'Missing isolated test environment. See docs/day-35/operations.md.'}
docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
if($LASTEXITCODE){
  docker desktop start
  if($LASTEXITCODE){throw 'Start Docker Desktop first.'}
}
docker compose -p parking-ui35 --project-directory . --env-file .runtime/iot.env -f infra/iot/staging.yaml -f infra/iot/desktop.yaml -f infra/iot/broker.yaml up -d backend
if($LASTEXITCODE){throw 'Local test server failed to start.'}
$url='http://127.0.0.1:18300'
for($i=0;$i -lt 60;$i++){
  $status=curl.exe -s --max-time 2 -o NUL -w '%{http_code}' "$url/api/v1/auth/csrf"
  if($status -eq '200'){break}
  Start-Sleep 2
}
if($status -ne '200'){throw 'Local test server unavailable.'}
if($CheckOnly){Write-Host 'Preview server ready';return}
$env:PARKING_API_BASE_URL=$url
Start-Process -FilePath (Resolve-Path $exe).Path -ArgumentList ('--user-data-dir="' + "$PWD\.runtime\desktop-preview351" + '"') -WindowStyle Normal
$data=Get-Content .runtime/iot.env | ConvertFrom-StringData
Write-Host "Tài khoản thử nghiệm: $($data.ADMIN_USERNAME)"
if((Read-Host 'Nhấn Y rồi Enter để sao chép mật khẩu thử nghiệm vào clipboard, hoặc Enter để bỏ qua') -eq 'Y'){
  Set-Clipboard -Value $data.ADMIN_PASSWORD
  Write-Host 'Dán bằng Ctrl+V vào ô mật khẩu. Sau khi đăng nhập, nhấn Enter để xóa mật khẩu khỏi clipboard hiện tại.'
  Read-Host | Out-Null
  if((Get-Clipboard -Raw) -ceq $data.ADMIN_PASSWORD){Set-Clipboard -Value ''}
}
