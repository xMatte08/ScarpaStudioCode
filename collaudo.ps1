# Collaudo automatico di ScarpaStudioCode (50 prove dentro l'app vera: menu, comandi, procedure guidate,
# package, classi generate che compilano, Run di Java, importazione, gcc nel PATH, impostazioni senza IA).
# L'app accetta i test solo se non e' gia' aperta: per non doverla chiudere si prova su una copia temporanea.
# Uso: powershell -ExecutionPolicy Bypass -File collaudo.ps1
# Di solito si prova la versione da installare (build\installer\..., estensioni integrate): con VSCodium 1.143 il collaudo
# non carica le estensioni installate a parte della portatile.
param([string]$App = (Join-Path $PSScriptRoot "build\installer\ScarpaStudioCode"))
$ErrorActionPreference = "Stop"
$test = Join-Path $PSScriptRoot "test-app"
$copia = Join-Path (Get-Item $env:TEMP).FullName "ssc-collaudo-app"
Write-Host "Copio l'app in $copia ..."
robocopy $App $copia /MIR /XD (Join-Path $App "data\user-data") /NFL /NDL /NJH /NJS /NP | Out-Null
New-Item -ItemType Directory -Force (Join-Path $copia "data\user-data\User") | Out-Null
# versione portatile: le sue impostazioni; versione da installare: valgono quelle predefinite dell'estensione (come per gli studenti)
foreach ($f in "settings.json", "keybindings.json") {
    $src = Join-Path $App "data\user-data\User\$f"; if (Test-Path $src) { Copy-Item $src (Join-Path $copia "data\user-data\User") -Force }
}
# profilo pulito a ogni collaudo (cache delle estensioni, cartelle aperte l'ultima volta...): restano solo le impostazioni
Get-ChildItem (Join-Path $copia "data\user-data") -Force | Where-Object Name -ne "User" | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
Get-ChildItem (Join-Path $copia "data\user-data\User") -Force | Where-Object Name -notin "settings.json", "keybindings.json" | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
$cartella = Join-Path (Get-Item $env:TEMP).FullName "collaudo-ssc-cartella"; New-Item -ItemType Directory -Force $cartella | Out-Null
$r = Join-Path $test "risultati.txt"; Remove-Item $r -ErrorAction SilentlyContinue
$p = Start-Process (Join-Path $copia "ScarpaStudioCode.exe") -PassThru -ArgumentList @(
    "--extensionDevelopmentPath=`"$test`"", "--extensionTestsPath=`"$(Join-Path $test 'index.js')`"", "`"$cartella`"")
# il primo processo può chiudersi prima: si aspetta che si chiudano tutti quelli della copia
$fine = (Get-Date).AddMinutes(15)
do { Start-Sleep 3; $vivi = @(Get-CimInstance Win32_Process -Filter "Name='ScarpaStudioCode.exe'" | Where-Object { $_.ExecutablePath -like "$copia\*" }) }
while ($vivi.Count -and (Get-Date) -lt $fine)
if ($vivi.Count) { $vivi | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Write-Host "TIMEOUT" }
if (Test-Path $r) {
    $righe = Get-Content $r -Encoding UTF8; $righe
    Write-Host ("`nOK: {0} su {1}" -f ($righe | Where-Object { $_ -like "OK*" }).Count, $righe.Count)
} else { Write-Host "nessun risultato: l'app non ha eseguito i test" }

