# ScarpaStudioCode

Editor di codice per la scuola, basato su [VSCodium](https://vscodium.com/) (VS Code open source, licenza MIT).
Pronto all'uso per gli studenti: Java come in Eclipse, C con gcc e clangd già inclusi, PHP con anteprima dal vivo,
HTML/CSS/JavaScript, SQL e SQLite, senza dover installare nulla a parte.

Sviluppato da **Matteo** ([xMatte08](https://github.com/xMatte08)).

## Cosa contiene

- **Java come in Eclipse:** procedure guidate per nuovo progetto, package, classe, interfaccia, enum e record.
- **Run in alto a destra** per C, Java, JavaScript, PHP e SQL.
- **C senza internet:** gcc portatile ([w64devkit](https://github.com/skeeto/w64devkit)), clangd e clang-format di LLVM.
- **SQLite, PHP e Node inclusi:** il pulsante ▶ funziona su `.sql`, `.php` e `.js` anche su un PC dove non sono installati.
  PHP ha già attive le estensioni per i database (`mysqli`, `pdo_mysql`, `pdo_sqlite`, `sqlite3`) e `mbstring`.
- **Live PHP:** apre la pagina PHP sul server della scuola e la ricarica a ogni salvataggio.
- **Niente Marketplace per gli studenti:** le estensioni sono integrate e una regola di sistema impedisce di installarne altre.
- **Impostazioni didattiche** già pronte: niente suggerimenti di intelligenza artificiale, niente telemetria
  (spenta anche in Code Runner, Office Viewer e nel supporto Java di Red Hat; il collaudo lo controlla).

## Come si usa

Le cose fatte apposta per ScarpaStudioCode, che in un VS Code normale non ci sono.

### Java come in Eclipse

- **Nuovo progetto:** tasto destro nell'Explorer → **Nuovo (Java)** → **Nuovo progetto Java…** (oppure `Ctrl+Alt+Shift+N`).
  Crea `src`, `bin` e `lib` come Eclipse.
- **Nuova classe, interfaccia, enum, record o package:** tasto destro su una cartella del progetto → **Nuovo (Java)**
  (per la classe anche `Ctrl+Alt+Shift+J`). Il package viene proposto in base alla cartella.
- **Importa progetto:** tasto destro → **Nuovo (Java)** → **Importa progetto…**: accetta progetti di Eclipse,
  cartelle o file `.zip` (anche con più progetti dentro).
- **Eseguire:** pulsante ▶ in alto a destra. Compila e avvia dalla cartella del progetto, quindi i percorsi
  relativi come `data/file.xml` funzionano come in Eclipse. Le librerie in `lib` sono già incluse.

### Errori colorati

- **Errori di compilazione:** rosso gli errori, giallo gli avvisi, verde il segno `^` sotto il punto sbagliato.
- **Errori mentre il programma gira** (eccezioni): rosso l'eccezione, **giallo le righe del proprio codice**
  (dove guardare), grigio le righe interne di Java.

Funziona da solo col pulsante ▶ e con F5; non serve fare niente.

### Esercizi con i socket: F5

Con aperto un file Java di una cartella che contiene un server e un client, **F5** (il cursore può stare ovunque: codice, terminale, Explorer):

1. ferma il server e il client avviati prima e chiude i loro terminali (gli altri terminali restano);
2. chiude la barra laterale;
3. apre **due terminali affiancati e puliti**: a sinistra il server, a destra il client;
4. il client parte solo quando il server è in ascolto.

Server e client si riconoscono dal codice, non dal nome del file: il server è la classe con `main` che usa
`new ServerSocket(`, il client quella che usa `new Socket(`. Dopo una modifica basta ripremere **F5**.
**Shift+F5** (anche lui da qualsiasi punto, al primo colpo) li ferma tutti e due, chiude solo i terminali «Server» e «Client» e riapre la barra laterale.
Nelle altre cartelle **F5 è del debugger**, con i punti di interruzione, come in un VS Code normale.

### Live PHP

Pulsante **Live PHP** in alto a destra su un file `.php` (o tasto destro sul file → **Live PHP**). In basso a destra compare solo nelle cartelle con file `.php`.
Apre la pagina **eseguita dal server vero** (Apache della scuola) e:

- quando salvi un CSS cambia lo stile al volo, senza ricaricare (i campi dei form restano);
- quando salvi PHP, HTML o JS ricarica la pagina.

L'indirizzo lo ricava dalla cartella: `\\server\utente\public_html\progetto` → `http://server/~utente/progetto/`
(anche da un'unità di rete come `Z:`). Se non lo trova lo chiede (per cambiarlo: comando «Live PHP: cambia l'indirizzo del server»). In basso a destra compare
**Live PHP :porta**: un clic lo ferma.

### C

Pulsante ▶ su un file `.c`: compila con gcc e lo avvia. Errori a colori, suggerimenti e formattazione
funzionano senza internet.

### SQL

Pulsante ▶ su un file `.sql`: lo esegue con SQLite sul file `database.db` della stessa cartella e mostra
il risultato in tabella.

### Scrivere codice

- **Rientro automatico** anche in PHP: spostando le righe con `Alt+↑/↓` o incollando, il rientro si sistema
  da solo (graffe, tag HTML, `<?php ?>`).
- Tag HTML chiusi e rinominati in coppia, anche in PHP e XML.
- Errori scritti accanto alla riga (Error Lens), parentesi colorate a coppie.
- File `.xsd` trattati come XML.

### Altri file

Si aprono direttamente nell'editor: **PDF**, **Word**, **PowerPoint**, **Excel** (anche modificabile),
**CSV** a colori e database **SQLite**.

### Per i tecnici

- **Le estensioni non si possono aggiungere:** l'installer scrive una regola di sistema
  (`HKLM\Software\Policies`, `AllowedExtensions`) che si cambia solo da amministratore.
  Per cambiare le estensioni si rifà il Setup e lo si installa sopra.
- Niente intelligenza artificiale, niente telemetria, niente aggiornamenti automatici.

## Problemi di installazione

### «Impossibile eseguire un file nella cartella temporanea. Errore 5: Accesso negato»

È l'antivirus che blocca il Setup (probabilmente perché non è firmato). Visto con Norton 360 (versione 26.11), che non
mostra nessun avviso. L'antivirus non va spento: basta escludere una cartella per il tempo dell'installazione.
Sui PC della scuola deve farlo il tecnico.

1. Controllare che il Setup sia quello originale: il risultato deve essere uguale allo SHA-256 scritto nella
   [release](https://github.com/xMatte08/ScarpaStudioCode/releases).
   ```powershell
   Get-FileHash "$env:USERPROFILE\Downloads\ScarpaStudioCode-Setup.exe"
   ```
2. Creare la cartella `C:\SSCtmp` e copiarci il Setup.
3. Escludere `C:\SSCtmp` nell'antivirus. In Norton 360: **Impostazioni → Antivirus → Esclusioni → Aggiungi**, lasciando
   spuntate nelle opzioni avanzate «Rilevamenti di Protezione comportamentale» e «Applica a Auto-Protect».
4. Aprire PowerShell **come amministratore** e avviare il Setup usando quella cartella come temporanea:
   ```powershell
   $env:TEMP = 'C:\SSCtmp'; $env:TMP = 'C:\SSCtmp'
   & 'C:\SSCtmp\ScarpaStudioCode-Setup.exe'
   ```
5. A installazione finita **togliere l'esclusione** e cancellare `C:\SSCtmp`.

## Struttura

| Percorso | Cosa fa |
|---|---|
| `build.ps1` | Scarica VSCodium, gli strumenti e le estensioni da Open VSX e crea la versione portatile in `build\` |
| `versioni.json` | Versione di ScarpaStudioCode e versioni fisse, con checksum SHA-256, di tutto quello che la build scarica |
| `prepara-installer.ps1` | Prepara la versione da installare in Programmi |
| `installer\ScarpaStudioCode.iss` | Installer per [Inno Setup 6](https://jrsoftware.org/isinfo.php) |
| `scarpa-prof\` | Estensione integrata con i comandi di ScarpaStudioCode |
| `tools-scarpa\` | Comandi per compilare ed eseguire Java con gli errori a colori |
| `patch-java-menu.ps1` | Collega i menu del supporto Java alle procedure guidate |
| `logo\` | Icona, logo e script che li applicano |
| `test-app\`, `collaudo*.ps1` | Collaudo automatico |

## Come si costruisce

Su Windows, con PowerShell, Python (con Pillow) e Inno Setup 6:

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1
powershell -ExecutionPolicy Bypass -File prepara-installer.ps1
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" installer\ScarpaStudioCode.iss
```

Ogni download viene controllato col checksum di `versioni.json`: se non coincide la build si ferma.
L'installer finito è in `build\`; ogni versione è pubblicata anche nelle [release](https://github.com/xMatte08/ScarpaStudioCode/releases). Per installarlo su molti PC senza domande:
`ScarpaStudioCode-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART`.

## Licenze

Il codice di questo repository è sotto licenza MIT (vedi `LICENSE`).
VSCodium, le estensioni e gli strumenti inclusi nella build hanno ciascuno la propria licenza
e vengono scaricati dai loro autori durante la build. Il font Montserrat in `logo\font\` è sotto
SIL Open Font License (`logo\font\OFL.txt`).
