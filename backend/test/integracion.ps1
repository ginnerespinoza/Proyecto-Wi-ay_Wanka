param([string]$PgBin = (Split-Path (Get-Command psql.exe -ErrorAction Stop).Source))
$ErrorActionPreference = 'Stop'
$base = [IO.Path]::GetTempPath()
$root = Join-Path $base ("ww-pruebas-" + [guid]::NewGuid().ToString('N'))
$data = Join-Path $root 'cluster'
$started = $false
function Invoke-Pg([string]$program, [string[]]$arguments) {
    & (Join-Path $PgBin "$program.exe") @arguments
    if ($LASTEXITCODE -ne 0) { throw "$program terminó con código $LASTEXITCODE" }
}
New-Item -ItemType Directory -Path $root | Out-Null
try {
    $env:PGPASSWORD = [guid]::NewGuid().ToString('N')
    $pwfile = Join-Path $root 'clave-temporal'
    Set-Content -LiteralPath $pwfile -Value $env:PGPASSWORD -Encoding ascii
    Invoke-Pg initdb @('-D',$data,'-U','wwtester','-A','scram-sha-256',"--pwfile=$pwfile",'-E','UTF8','--no-locale','--no-sync','--set=max_connections=10','--set=shared_buffers=400kB')
    Remove-Item -LiteralPath $pwfile
    $port = Get-Random -Minimum 49152 -Maximum 65000
    Invoke-Pg pg_ctl @('-D',$data,'-l',(Join-Path $root 'postgres.log'),'-o',"-h 127.0.0.1 -p $port",'-w','start')
    $started = $true
    $env:PGHOST = $env:DB_HOST = '127.0.0.1'
    $env:PGPORT = $env:DB_PORT = "$port"
    $env:PGUSER = $env:DB_USER = 'wwtester'
    $env:DB_PASSWORD = $env:PGPASSWORD
    $env:PGDATABASE = $env:DB_NAME = 'ww_pruebas'
    $env:JWT_SECRET = [guid]::NewGuid().ToString()
    Invoke-Pg createdb @('ww_pruebas')
    Invoke-Pg psql @('-X','-q','-f',(Join-Path $PSScriptRoot '../migrations/instalar.sql'))
    Invoke-Pg psql @('-X','-q','-v','ON_ERROR_STOP=1','-f',(Join-Path $PSScriptRoot 'esquema.sql'))
    $env:WW_CLUSTER_TEMPORAL = '1'
    & node --test (Join-Path $PSScriptRoot 'integracion.test.js')
    if ($LASTEXITCODE -ne 0) { throw 'Fallaron las pruebas de integración' }
} finally {
    if ($started) { Invoke-Pg pg_ctl @('-D',$data,'-m','fast','-w','stop') }
    $resolved = (Resolve-Path -LiteralPath $root).Path
    if ((Split-Path $resolved) -eq $base.TrimEnd('\') -and (Split-Path $resolved -Leaf) -match '^ww-pruebas-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
