# Avvia un programma Java per F5. Con $server (nome della classe server, "nessuno" se non c'è) aspetta prima che il server
# sia in ascolto (massimo 30 secondi): serve per il client.
# Finito il programma il terminale resta aperto e fermo, così i tasti (Shift+F5) vanno a ScarpaStudioCode
# e non chiudono il terminale. Lo chiude Shift+F5, o F5 che riavvia.
param([string]$server, [string]$file)
if ($server -and $server -ne "nessuno") {
    $nome = [regex]::Escape($server)
    for ($i = 0; $i -lt 150; $i++) {
        $p = Get-CimInstance Win32_Process -Filter "Name='java.exe'" | Where-Object { $_.CommandLine -match "[\s.]$nome\s*$" }
        if ($p -and (Get-NetTCPConnection -State Listen -OwningProcess $p.ProcessId -ErrorAction SilentlyContinue)) { break }
        Start-Sleep -Milliseconds 200
    }
}
& cmd /c java-esegui $file
while ($true) { Start-Sleep -Seconds 3600 }
