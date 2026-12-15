$ErrorActionPreference='Stop'
$ready=$false
foreach($attempt in 1..45){
  $code=curl.exe --silent --max-time 3 --cacert .runtime/iot/server.crt https://localhost:18443/api/v1/auth/csrf -o NUL -w "%{http_code}"
  if($LASTEXITCODE -eq 0 -and $code -eq '200'){ $ready=$true; break }
  Start-Sleep -Seconds 2
}
if(!$ready){throw 'HTTPS backend not ready'}
Write-Output 'Local API ready on https://localhost:18443'
