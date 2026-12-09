# Collaudo della versione da installare (build\installer), come un PC appena installato:
# utente nuovo, primo avvio per le impostazioni di sistema, poi tutte le prove.
$ErrorActionPreference = "Continue"
$root = $PSScriptRoot
$app = Join-Path $root "build\installer\ScarpaStudioCode"
$test = Join-Path $root "test-app"
$id = [guid]::NewGuid().ToString("N").Substring(0, 6)
$prof = Join-Path $env:TEMP "ssc-coll-$id"
$ext = Join-Path $env:TEMP "ssc-coll-$id-ext"
$cart = Join-Path $env:TEMP "ssc-coll-$id-cartella"
New-Item -ItemType Directory -Force $prof, $ext, $cart | Out-Null
$p = Start-Process (Join-Path $app "ScarpaStudioCode.exe") -PassThru -ArgumentList @("--user-data-dir=`"$prof`"", "--extensions-dir=`"$ext`"", "`"$cart`"")
Start-Sleep 25
Get-Process ScarpaStudioCode -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$app*" } | Stop-Process -Force
Start-Sleep 3
$r = Join-Path $test "risultati.txt"
Remove-Item $r -ErrorAction SilentlyContinue
$p = Start-Process (Join-Path $app "ScarpaStudioCode.exe") -PassThru -ArgumentList @("--user-data-dir=`"$prof`"", "--extensions-dir=`"$ext`"",
    "--extensionDevelopmentPath=`"$test`"", "--extensionTestsPath=`"$(Join-Path $test 'index.js')`"", "`"$cart`"")
if (-not $p.WaitForExit(600000)) { $p.Kill(); Write-Host "TIMEOUT" }
$righe = Get-Content $r -Encoding UTF8 -ErrorAction SilentlyContinue
if ($righe) { $righe | Where-Object { $_ -like "ERR*" }; Write-Host ("OK: {0} su {1}" -f ($righe | Where-Object { $_ -like "OK*" }).Count, $righe.Count) } else { Write-Host "nessun risultato" }
foreach ($c in $prof, $ext, $cart) { if (Test-Path $c) { [IO.Directory]::Delete($c, $true) } }
