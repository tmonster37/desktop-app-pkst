param([switch]$LocalBackend)
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/../.."
$target='.runtime/wokwi351/SPS_24_Doi_Cong'
$build='firmware/wokwi/build'
New-Item -ItemType Directory -Force $target,$build | Out-Null
Copy-Item firmware/SPS_24_Doi_Cong/include $target -Recurse -Force
Copy-Item firmware/SPS_24_Doi_Cong/SPS_24_Doi_Cong.ino $target
$key=[guid]::NewGuid().ToString('N')
if($LocalBackend){
  $key=(Get-Content .runtime/iot.env | ConvertFrom-StringData).DEVICE_KEY
  if(!$key -or $key -notmatch '^[A-F0-9]{64}$'){throw 'Missing test device key'}
}
@"
#pragma once
#define PARKING_WIFI_SSID "Wokwi-GUEST"
#define PARKING_WIFI_PASSWORD ""
#define PARKING_BACKEND_IP "host.wokwi.internal"
#define PARKING_SIMULATOR_DNS
#define PARKING_BACKEND_PORT 18300
#define PARKING_DEVICE_ID "ESP32-01"
#define PARKING_DEVICE_KEY "$key"
#define PARKING_OTA_USER "simulator"
#define PARKING_OTA_PASSWORD "$([guid]::NewGuid().ToString('N'))"
#define PARKING_ENTRY_CONFIRM_IR_PIN 2
"@ | Set-Content "$target/parking_config.h" -Encoding ascii
$local=Test-Path .runtime/arduino/cli/arduino-cli.exe
if($local){
  if(Test-Path 'Q:\'){throw 'Q: already used'}
  subst Q: "$PWD/.runtime/arduino"
  if($LASTEXITCODE){throw 'Drive mapping failed'}
}
try {
  $cli='arduino-cli'
  $data="$env:LOCALAPPDATA/Arduino15"
  if($local){
    $env:ARDUINO_DIRECTORIES_DATA=$data='Q:\data'
    $env:ARDUINO_DIRECTORIES_USER='Q:\user'
    $cli='Q:\cli\arduino-cli.exe'
  }
  & $cli compile --jobs 4 --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs --output-dir $build $target
  if($LASTEXITCODE){throw 'Compilation failed'}
  $esp="$data/packages/esp32"
  & "$esp/tools/esptool_py/4.5.1/esptool.exe" --chip esp32 merge_bin -o "$build/parking.bin" 0x1000 "$build/SPS_24_Doi_Cong.ino.bootloader.bin" 0x8000 "$build/SPS_24_Doi_Cong.ino.partitions.bin" 0xe000 "$esp/hardware/esp32/2.0.17/tools/partitions/boot_app0.bin" 0x10000 "$build/SPS_24_Doi_Cong.ino.bin"
  if($LASTEXITCODE){throw 'Merge failed'}
} finally {if($local){subst Q: /D}}
