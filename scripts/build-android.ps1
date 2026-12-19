param(
    [Parameter(Mandatory)]
    [uri]$WebOrigin
)

$ErrorActionPreference = 'Stop'

if (-not $WebOrigin.IsAbsoluteUri -or $WebOrigin.Scheme -ne 'https' -or
    -not $WebOrigin.Host -or $WebOrigin.IsLoopback -or $WebOrigin.UserInfo -or
    $WebOrigin.AbsolutePath -ne '/' -or $WebOrigin.Query -or $WebOrigin.Fragment) {
    throw 'Pass the HTTPS origin of MAIN Parking that the Android device can reach.'
}

$manifestUrl = [uri]::new($WebOrigin, '/manifest.webmanifest')
$manifest = Invoke-RestMethod -Uri $manifestUrl -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 30
if ($manifest.name -ne 'MAIN Smart Parking' -or $manifest.display -ne 'standalone' -or -not $manifest.icons) {
    throw "Expected the MAIN Smart Parking PWA manifest at $manifestUrl."
}

$projectRoot = Split-Path -Parent $PSScriptRoot
$androidDir = Join-Path $projectRoot '.runtime/android-twa'
$bubblewrap = @('--yes', '--package=@bubblewrap/cli@1.28.1', '--', 'bubblewrap')
New-Item -ItemType Directory -Force -Path $androidDir | Out-Null

Push-Location -LiteralPath $androidDir
try {
    if (Test-Path -LiteralPath 'twa-manifest.json') {
        $existing = Get-Content -LiteralPath 'twa-manifest.json' -Raw | ConvertFrom-Json
        if ($existing.host -ne $WebOrigin.Authority) {
            throw "The existing Android project targets $($existing.host). Its directory is $androidDir."
        }
    } else {
        & npx.cmd @bubblewrap init "--manifest=$manifestUrl"
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath 'twa-manifest.json')) {
            throw 'Bubblewrap could not initialize the Android project.'
        }
    }

    & npx.cmd @bubblewrap build
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath 'app-release-signed.apk')) {
        throw 'Bubblewrap could not build the signed APK.'
    }

    Write-Output (Join-Path $androidDir 'app-release-signed.apk')
} finally {
    Pop-Location
}
