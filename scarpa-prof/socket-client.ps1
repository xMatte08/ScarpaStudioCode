# Avvia il client solo quando il server Java ($server = nome della classe) è in ascolto (massimo 30 secondi).
param([string]$server, [string]$file)
$nome = [regex]::Escape($server)
for ($i = 0; $i -lt 150; $i++) {
    $p = Get-CimInstance Win32_Process -Filter "Name='java.exe'" | Where-Object { $_.CommandLine -match "[\s.]$nome\s*$" }
    if ($p -and (Get-NetTCPConnection -State Listen -OwningProcess $p.ProcessId -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 200
}
& cmd /c java-esegui $file
