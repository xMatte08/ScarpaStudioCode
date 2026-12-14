# Collaudo della versione da installare (build\installer), come un PC appena installato:
# utente nuovo, primo avvio per le impostazioni di sistema, poi tutte le prove.
# Uso: collaudo-installer.ps1 [-App "C:\Program Files\ScarpaStudioCode"]  (per provare il programma installato davvero)
param([string]$App = (Join-Path $PSScriptRoot "build\installer\ScarpaStudioCode"), [string]$Prova = "index.js")
$ErrorActionPreference = "Continue"
$root = $PSScriptRoot
$app = $App
$test = Join-Path $root "test-app"
$id = [guid]::NewGuid().ToString("N").Substring(0, 6)
$prof = Join-Path (Get-Item $env:TEMP).FullName "ssc-coll-$id"
$ext = Join-Path (Get-Item $env:TEMP).FullName "ssc-coll-$id-ext"
$cart = Join-Path (Get-Item $env:TEMP).FullName "ssc-coll-$id-cartella"
New-Item -ItemType Directory -Force $prof, $ext, $cart | Out-Null
$p = Start-Process (Join-Path $app "ScarpaStudioCode.exe") -PassThru -ArgumentList @("--user-data-dir=`"$prof`"", "--extensions-dir=`"$ext`"", "`"$cart`"")
Start-Sleep 25
Get-Process ScarpaStudioCode -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$app*" } | Stop-Process -Force
Start-Sleep 3
$r = Join-Path $test "risultati.txt"
Remove-Item $r -ErrorAction SilentlyContinue
$p = Start-Process (Join-Path $app "ScarpaStudioCode.exe") -PassThru -ArgumentList @("--user-data-dir=`"$prof`"", "--extensions-dir=`"$ext`"",
    "--extensionDevelopmentPath=`"$test`"", "--extensionTestsPath=`"$(Join-Path $test $Prova)`"", "`"$cart`"")
# il primo processo può chiudersi prima: si aspetta che si chiudano tutti quelli di questo profilo
$fine = (Get-Date).AddMinutes(15)
do { Start-Sleep 3; $vivi = @(Get-CimInstance Win32_Process -Filter "Name='ScarpaStudioCode.exe'" | Where-Object { $_.CommandLine -like "*$prof*" }) }
while ($vivi.Count -and (Get-Date) -lt $fine)
if ($vivi.Count) { $vivi | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Write-Host "TIMEOUT" }
$righe = @(Get-Content $r -Encoding UTF8 -ErrorAction SilentlyContinue)
$prove = @($righe | Where-Object { $_ -ne "FINE" })
$prove | Where-Object { $_ -like "ERR*" }; Write-Host ("OK: {0} su {1}" -f @($prove | Where-Object { $_ -like "OK*" }).Count, $prove.Count)
foreach ($c in $prof, $ext, $cart) { if (Test-Path $c) { [IO.Directory]::Delete($c, $true) } }
# come in collaudo.ps1: senza la riga FINE il giro si è interrotto a metà
if (-not $righe.Count -or $righe[-1] -ne "FINE") { Write-Host "COLLAUDO INTERROTTO: eseguite $($prove.Count) prove, manca la riga FINE" -ForegroundColor Red; exit 1 }
if (@($prove | Where-Object { $_ -like "ERR*" }).Count) { exit 1 }
