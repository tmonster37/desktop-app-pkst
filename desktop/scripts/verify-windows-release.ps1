param(
  [string]$ReleaseDir = 'release'
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '..')
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$directory = if ([IO.Path]::IsPathRooted($ReleaseDir)) {
  $ReleaseDir
} else {
  Join-Path (Get-Location) $ReleaseDir
}
$artifacts = @(
  "MAIN-Smart-Parking-Setup-$version-x64.exe",
  "MAIN-Smart-Parking-Portable-$version-x64.exe"
)
$binary = Join-Path $directory 'win-unpacked/MainSmartParking.exe'
$archive = Join-Path $directory 'win-unpacked/resources/app.asar'
$info = Get-Item -LiteralPath $binary
if ($info.VersionInfo.ProductVersion -notlike "$version*") {
  throw "Packaged PE has unexpected product version $($info.VersionInfo.ProductVersion)"
}
$env:ASAR_ARCHIVE_PATH = $archive
@'
const { listPackage } = require('@electron/asar')
const archive = process.env.ASAR_ARCHIVE_PATH
const files = listPackage(archive).map(line => line.replaceAll('\\', '/').replace(/^\/+/, ''))
const required = [
  'package.json',
  'out/main/index.js',
  'out/preload/index.js',
  'out/renderer/index.html',
  'resources/icon.png',
  'resources/icons/icon-32.png',
  'resources/icons/tray-icon.png'
]
for (const path of required) if (!files.includes(path)) throw new Error('Missing in ASAR: ' + path)
const outside = files.filter(path => !/^(?:out(?:\/|$)|node_modules(?:\/|$)|resources(?:\/|$)|package\.json$)/.test(path))
const forbidden = files.filter(path =>
  /(?:^|\/)(?:\.env(?:\.[^/]+)?|\.git|\.npmrc)(?:\/|$)|\.(?:pfx|p12|pem|key|sql|db|log)$/i.test(path) ||
  /^out\/.*\.map$/i.test(path) ||
  /(?:logo-original|options\.webp|electron\.svg|wavy-lines\.svg)/i.test(path)
)
if (outside.length || forbidden.length) throw new Error('Unexpected paths in ASAR: ' + [...outside, ...forbidden].slice(0, 15).join(', '))
console.log('ASAR allowlist checked, ' + files.length + ' entries')
'@ | node
Remove-Item Env:ASAR_ARCHIVE_PATH -ErrorAction SilentlyContinue
if ($LASTEXITCODE -ne 0) { throw 'ASAR validation failed' }

$metadata = foreach ($name in $artifacts) {
  $path = Join-Path $directory $name
  $item = Get-Item -LiteralPath $path
  $reader = [IO.BinaryReader]::new([IO.File]::OpenRead($path))
  try {
    if ($item.Length -lt 1MB -or $reader.ReadUInt16() -ne 0x5A4D) {
      throw "Invalid Windows executable: $name"
    }
  } finally {
    $reader.Dispose()
  }
  $signature = Get-AuthenticodeSignature -LiteralPath $path
  Write-Host "$name  $($item.Length) bytes  Authenticode=$($signature.Status)"
  $hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
  [PSCustomObject]@{ file = $name; bytes = $item.Length; sha256 = $hash; authenticode = [string]$signature.Status }
}
$metadata | ForEach-Object { "$($_.sha256)  $($_.file)" } |
  Set-Content -LiteralPath (Join-Path $directory 'SHA256SUMS.txt') -Encoding ascii
$repoRoot = (Split-Path (Get-Location) -Parent).Replace('\', '/')
$commitHash = git -c "safe.directory=$repoRoot" rev-parse HEAD
$dirty = [bool](git -c "safe.directory=$repoRoot" status --porcelain)
[ordered]@{
  productName = $info.VersionInfo.ProductName
  version = $version
  arch = 'x64'
  verifiedAtUtc = [DateTime]::UtcNow.ToString('o')
  commit = $commitHash
  workingTreeDirty = $dirty
  artifacts = @($metadata)
} | ConvertTo-Json -Depth 4 |
  Set-Content -LiteralPath (Join-Path $directory 'BUILD-INFO.json') -Encoding utf8
if (Test-Path -LiteralPath 'RELEASE-NOTES.md') {
  Copy-Item -LiteralPath 'RELEASE-NOTES.md' -Destination (Join-Path $directory 'RELEASE-NOTES.md') -Force
}
