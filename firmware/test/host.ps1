param([Parameter(Mandatory)][string]$ArduinoJson)
foreach($name in 'hardware','access_controller','protocol'){
  $out=".runtime/$name-host.exe"
  g++.exe -std=c++17 -I $ArduinoJson "firmware/test/${name}_test.cpp" -o $out
  if($LASTEXITCODE){throw "$name compilation"}
  & $out
  if($LASTEXITCODE){throw "$name assertions"}
}
