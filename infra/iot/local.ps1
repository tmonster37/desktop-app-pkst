$ErrorActionPreference='Stop'
if (Test-Path .runtime/iot.env) { throw 'Existing environment. Reuse it or choose a fresh workspace.' }
New-Item -ItemType Directory .runtime/iot -Force | Out-Null
function New-LocalKey { [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)) }
$gw=New-LocalKey
$mq=New-LocalKey
@("GATEWAY_PASSWORD=$gw","MQTT_PASSWORD=$mq","DEVICE_KEY=$(New-LocalKey)","ADMIN_PASSWORD=Aa!7$(New-LocalKey)","ADMIN_USERNAME=admin","DB_PASSWORD=$(New-LocalKey)","DB_USER=parking","DEVICE_STALE_SECONDS=15","PAYMENT_MODE=mock","SPRING_PROFILES_ACTIVE=dev","PUBLIC_URL=https://localhost:18443","COOKIE_SECURE=true","TRUSTED_PROXY=") | Set-Content .runtime/iot.env -Encoding ascii
"gateway:$gw","ESP32-01:$mq" | Set-Content .runtime/iot/passwords -Encoding ascii
docker run --rm -v "${PWD}/.runtime/iot:/keys" eclipse-mosquitto:2 mosquitto_passwd -U /keys/passwords
if ($LASTEXITCODE) {throw 'password hashing failed'}
& 'C:/Program Files/Git/usr/bin/openssl.exe' req -x509 -newkey rsa:2048 -nodes -days 14 -subj /CN=localhost -addext 'subjectAltName=DNS:localhost,DNS:broker,IP:127.0.0.1' -keyout .runtime/iot/server.key -out .runtime/iot/server.crt 2>$null
if ($LASTEXITCODE) {throw 'certificate failed'}
