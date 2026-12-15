param([string]$Rama = (git branch --show-current))
$ErrorActionPreference = 'Stop'
git check-ref-format --branch $Rama | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Rama no válida' }
$local = git rev-parse --verify "refs/heads/$Rama"
if ($LASTEXITCODE -ne 0) { throw "Falta la rama local $Rama" }
$pendientes = @()
$configurados = @(git remote)
foreach ($remoto in 'origin','gitlab') {
    if ($remoto -notin $configurados) {
        $pendientes += "$remoto sin configurar"
        continue
    }
    $fila = git ls-remote --exit-code --heads $remoto "refs/heads/$Rama"
    if ($LASTEXITCODE -ne 0 -or !$fila) {
        $pendientes += "$remoto sin verificación"
        continue
    }
    $sha = ($fila -split '\s+')[0]
    Write-Output "$remoto $Rama $sha"
    if ($local -ne $sha) { $pendientes += "$remoto apunta a otro commit" }
}
if ($pendientes.Count) { throw ($pendientes -join ', ') }
Write-Output "Commit e historial coincidentes en ambos remotos: $local"
