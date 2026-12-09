# Prepara la versione da INSTALLARE (Programmi) partendo dalla build portatile:
#  - niente cartella data\ (i dati di ogni utente vanno in %APPDATA%\ScarpaStudioCode);
#  - le estensioni diventano integrate (resources\app\extensions): non si disinstallano;
#  - le impostazioni didattiche diventano i valori predefiniti del programma (configurationDefaults
#    dell'estensione ScarpaStudioCode): uno studente non le perde cancellando un file.
# Uso: powershell -ExecutionPolicy Bypass -File prepara-installer.ps1 [-Da build\ScarpaStudioCode] [-A build\installer\ScarpaStudioCode]
param(
    [string]$Da = (Join-Path $PSScriptRoot "build\ScarpaStudioCode"),
    [string]$A  = (Join-Path $PSScriptRoot "build\installer\ScarpaStudioCode")
)
$ErrorActionPreference = "Stop"
$utf8 = New-Object System.Text.UTF8Encoding $false
if (-not (Test-Path (Join-Path $Da "ScarpaStudioCode.exe"))) { throw "Build portatile non trovata in $Da" }

Write-Host "Copio il programma (senza data\)..."
if (Test-Path $A) { Remove-Item -Recurse -Force $A }
robocopy $Da $A /E /XD (Join-Path $Da "data") /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy non è riuscito ($LASTEXITCODE)" }

Write-Host "Estensioni integrate..."
$integrate = Join-Path $A "resources\app\extensions"
$n = 0
Get-ChildItem (Join-Path $Da "data\extensions") -Directory | ForEach-Object {
    if (-not (Test-Path (Join-Path $_.FullName "package.json"))) { return }
    robocopy $_.FullName (Join-Path $integrate $_.Name) /E /NFL /NDL /NJH /NJS /NP | Out-Null
    $n++
}
Write-Host "  $n estensioni"
# residui dei test degli sviluppatori delle estensioni: inutili e con percorsi troppo lunghi per Windows
Get-ChildItem $integrate -Recurse -Directory -Force -Include ".nyc_output", "coverage", ".github" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue

Write-Host "Impostazioni come valori predefiniti..."
$impostazioni = Get-Content (Join-Path $Da "data\user-data\User\settings.json") -Raw -Encoding UTF8
$pj = Join-Path $integrate "scarpa-prof\package.json"
# JSON fatto con node: ConvertTo-Json di PowerShell 5 rovina le chiavi tipo "[html]" e i caratteri speciali
$tmp = Join-Path $env:TEMP "ssc-impostazioni.json"; [IO.File]::WriteAllText($tmp, $impostazioni, $utf8)
node -e "const fs=require('fs');const p=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));const s=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));p.contributes.configurationDefaults=Object.assign(p.contributes.configurationDefaults||{},s);fs.writeFileSync(process.argv[1],JSON.stringify(p,null,2)+'\n');console.log('  '+Object.keys(s).length+' impostazioni')" $pj $tmp
if ($LASTEXITCODE -ne 0) { throw "impostazioni non scritte" }
Remove-Item $tmp

Write-Host "Niente aggiornamenti automatici di VSCodium (li gestisce la scuola con l'installer)..."
$prod = Join-Path $A "resources\app\product.json"
node -e "const fs=require('fs');const p=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));for(const k of ['updateUrl','downloadUrl','releaseNotesUrl'])delete p[k];fs.writeFileSync(process.argv[1],JSON.stringify(p,null,'\t'))" $prod

$mb = [int]((Get-ChildItem $A -Recurse -File | Measure-Object Length -Sum).Sum / 1MB)
Write-Host "Pronto: $A ($mb MB)"
