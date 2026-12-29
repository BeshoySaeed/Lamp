$ErrorActionPreference = 'Stop'
$workspace = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../../..')).Path
$cluster = Join-Path $workspace 'work/vesper-pgdata'
$launcher = Join-Path $workspace 'work/postgresql/node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe'
$log = Join-Path $workspace 'work/vesper-pgdata.log'

if (-not (Test-Path -LiteralPath $launcher) -or -not (Test-Path -LiteralPath (Join-Path $cluster 'PG_VERSION'))) {
  throw 'The workspace PostgreSQL cluster is missing. Use the database setup in README.md.'
}
& $launcher -D $cluster status
if ($LASTEXITCODE -eq 0) { exit 0 }
& $launcher -D $cluster -l $log -o '-h 127.0.0.1 -p 55439' -w start
exit $LASTEXITCODE
