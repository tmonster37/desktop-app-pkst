param([string]$Project = 'parking-ui35')
# Test only. Restore into a new database with a unique name, never over parking.
$ErrorActionPreference='Stop'
$db = 'restore_' + [guid]::NewGuid().ToString('N')
$compose = 'compose','-p',$Project,'--project-directory','.','--env-file','.runtime/iot.env','-f','infra/iot/broker.yaml','-f','infra/iot/staging.yaml','exec','-T','db'
docker @compose createdb -U parking $db
if($LASTEXITCODE){throw 'create failed'}
docker @compose pg_dump -U parking -Fc -f "/tmp/$db.dump" parking
if($LASTEXITCODE){throw 'backup failed'}
docker @compose pg_restore --exit-on-error -U parking -d $db "/tmp/$db.dump"
if($LASTEXITCODE){throw 'restore failed'}
$versions = docker @compose psql -U parking -d $db -Atc "select count(*) from flyway_schema_history where success"
if($LASTEXITCODE -or [int]$versions -ne 5){throw 'restore verification failed'}
Write-Output "Restored $versions migrations into $db"
