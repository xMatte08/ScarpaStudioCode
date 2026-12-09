# Prova da AMMINISTRATORE della regola che blocca le estensioni (quella che scrive l'installer).
# 1. scrive la regola in HKLM  2. prova a installare la finta estensione (deve fallire)
# 3. collaudo completo sulla versione installabile (le estensioni integrate devono restare attive)
# 4. TOGLIE la regola. Risultati in test-app\risultati-regola.txt
$ErrorActionPreference = "Continue"
$root = Split-Path $PSScriptRoot -Parent
$app = Join-Path $root "build\installer\ScarpaStudioCode"
$test = Join-Path $root "test-app"
$esito = Join-Path $test "risultati-regola.txt"
$righe = New-Object System.Collections.Generic.List[string]
$chiavi = "HKLM:\Software\Policies\VSCodium\ScarpaStudioCode", "HKLM:\Software\Policies\Microsoft\ScarpaStudioCode"
try {
    foreach ($k in $chiavi) {
        New-Item -Path $k -Force | Out-Null
        New-ItemProperty -Path $k -Name AllowedExtensions -Value '{"*": false}' -PropertyType String -Force | Out-Null
    }
    $righe.Add("regola scritta: " + (($chiavi | ForEach-Object { [bool](Get-ItemProperty $_ -ErrorAction SilentlyContinue).AllowedExtensions }) -join ", "))

    # 2. la finta estensione dello studente
    $u = Join-Path $env:TEMP ("ssc-regola-" + [guid]::NewGuid().ToString("N").Substring(0, 6))
    $out = & (Join-Path $app "bin\scarpastudiocode.cmd") --user-data-dir "$u" --extensions-dir "$u-ext" --install-extension (Join-Path $env:TEMP "finta.vsix") 2>&1 | ForEach-Object { "$_" }
    $installata = [bool](Get-ChildItem "$u-ext" -Directory -ErrorAction SilentlyContinue | Where-Object Name -like "studente.finta*")
    $righe.Add("finta estensione installata (deve essere False): $installata")
    $righe.Add("messaggio: " + (($out | Select-Object -Last 2) -join " / "))

    # 3. collaudo completo: primo avvio (impostazioni di sistema) e poi le prove
    $prof = "$u-profilo"; $cart = Join-Path $env:TEMP "collaudo-ssc-cartella"
    New-Item -ItemType Directory -Force $prof, $cart | Out-Null
    Get-ChildItem $cart -Force -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force
    $p = Start-Process (Join-Path $app "ScarpaStudioCode.exe") -PassThru -ArgumentList @("--user-data-dir=`"$prof`"", "--extensions-dir=`"$u-ext2`"", "`"$cart`"")
    Start-Sleep 25
    Get-Process ScarpaStudioCode -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$app*" } | Stop-Process -Force
    Start-Sleep 3
    Remove-Item (Join-Path $test "risultati.txt") -ErrorAction SilentlyContinue
    $p = Start-Process (Join-Path $app "ScarpaStudioCode.exe") -PassThru -ArgumentList @("--user-data-dir=`"$prof`"", "--extensions-dir=`"$u-ext2`"",
        "--extensionDevelopmentPath=`"$test`"", "--extensionTestsPath=`"$(Join-Path $test 'index.js')`"", "`"$cart`"")
    if (-not $p.WaitForExit(600000)) { $p.Kill(); $righe.Add("collaudo: TIMEOUT") }
    $r = Get-Content (Join-Path $test "risultati.txt") -Encoding UTF8 -ErrorAction SilentlyContinue
    if ($r) {
        $righe.Add("collaudo con la regola attiva: OK " + ($r | Where-Object { $_ -like "OK*" }).Count + " su " + $r.Count)
        $r | Where-Object { $_ -like "ERR*" } | ForEach-Object { $righe.Add($_) }
    } else { $righe.Add("collaudo: nessun risultato") }
    Remove-Item -Recurse -Force $u, "$u-ext", "$u-ext2", $prof -ErrorAction SilentlyContinue
}
finally {
    # 4. il PC torna com'era
    foreach ($k in $chiavi) { Remove-Item -Path $k -Recurse -Force -ErrorAction SilentlyContinue }
    Remove-Item "HKLM:\Software\Policies\VSCodium" -ErrorAction SilentlyContinue   # solo se vuota
    $righe.Add("regola tolta: " + (($chiavi | ForEach-Object { -not (Test-Path $_) }) -join ", "))
    [IO.File]::WriteAllLines($esito, $righe, (New-Object System.Text.UTF8Encoding $false))
}
