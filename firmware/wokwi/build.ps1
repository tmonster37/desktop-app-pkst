$ErrorActionPreference = 'Stop'

$cli = (Get-Command arduino-cli -CommandType Application).Source
$configJson = & $cli config dump --format json
if ($LASTEXITCODE -ne 0) { throw 'Cannot read the Arduino CLI configuration.' }
$arduinoData = ($configJson | Out-String | ConvertFrom-Json).config.directories.data
if (!$arduinoData) {
    $arduinoData = Join-Path $env:LOCALAPPDATA 'Arduino15'
}

$esp32 = Join-Path $arduinoData 'packages/esp32'
$esptool = Join-Path $esp32 'tools/esptool_py/4.5.1/esptool.exe'
$otaData = Join-Path $esp32 'hardware/esp32/2.0.17/tools/partitions/boot_app0.bin'
if (!(Test-Path -LiteralPath $esptool -PathType Leaf) -or
    !(Test-Path -LiteralPath $otaData -PathType Leaf)) {
    throw 'Install Arduino core esp32:esp32@2.0.17 with the same Arduino CLI configuration.'
}

$sketch = Join-Path $PSScriptRoot 'SmartParking'
$build = Join-Path $PSScriptRoot 'build'
& $cli compile --fqbn 'esp32:esp32:esp32:PartitionScheme=min_spiffs' --build-property 'compiler.cpp.extra_flags=-std=gnu++17' --build-path $build $sketch
if ($LASTEXITCODE -ne 0) { throw 'ESP32 firmware build failed.' }

& $esptool --chip esp32 merge_bin -o (Join-Path $build 'SmartParking.ino.merged.bin') `
    '0x1000' (Join-Path $build 'SmartParking.ino.bootloader.bin') `
    '0x8000' (Join-Path $build 'SmartParking.ino.partitions.bin') `
    '0xe000' $otaData `
    '0x10000' (Join-Path $build 'SmartParking.ino.bin')
if ($LASTEXITCODE -ne 0) { throw 'ESP32 image merge failed.' }
