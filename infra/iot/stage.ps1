$ErrorActionPreference='Stop'
(Get-Content infra/nginx.conf -Raw).Replace('listen 80;', 'listen 443 ssl;
    ssl_certificate /etc/nginx/server.crt;
    ssl_certificate_key /etc/nginx/server.key;
    ssl_protocols TLSv1.2 TLSv1.3;') | Set-Content .runtime/iot-nginx.conf -Encoding utf8NoBOM
docker compose -p parking-iot35 --project-directory . --env-file .runtime/iot.env -f infra/iot/broker.yaml -f infra/iot/staging.yaml config -q
if ($LASTEXITCODE) {throw 'Invalid compose configuration'}
docker compose -p parking-iot35 --project-directory . --env-file .runtime/iot.env -f infra/iot/broker.yaml -f infra/iot/staging.yaml up -d --build
if ($LASTEXITCODE) {throw 'Staging startup failed'}
docker compose -p parking-iot35 --project-directory . --env-file .runtime/iot.env -f infra/iot/broker.yaml -f infra/iot/staging.yaml restart proxy
if ($LASTEXITCODE) {throw "Proxy reload failed"}
./infra/iot/ready.ps1
