# Starts a Cloudflare Quick Tunnel exposing ONLY the POST-only PayOS webhook listener (127.0.0.1:8088).
param(
  [string]$LogPath = (Join-Path (Split-Path -Parent $PSScriptRoot) ".runtime\cloudflared.log")
)

$candidates = @(
  (Get-Command cloudflared -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -ErrorAction SilentlyContinue),
  "C:\Program Files (x86)\cloudflared\cloudflared.exe",
  "C:\Program Files\cloudflared\cloudflared.exe"
) | Where-Object { $_ -and (Test-Path $_) }

$exe = $candidates | Select-Object -First 1
if (-not $exe) {
  Write-Error "cloudflared is not installed. Run: winget install --id Cloudflare.cloudflared --accept-package-agreements --accept-source-agreements"
  exit 1
}

$logDir = Split-Path -Parent $LogPath
if ($logDir) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }

Write-Host "Starting PayOS webhook tunnel -> http://127.0.0.1:8088"
Write-Host "Webhook log: $LogPath"
& $exe tunnel --url http://127.0.0.1:8088 --no-autoupdate 2>&1 | Tee-Object -FilePath $LogPath
