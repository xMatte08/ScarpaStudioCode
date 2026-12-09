# ScarpaStudioCode

Editor di codice per la scuola, basato su [VSCodium](https://vscodium.com/) (VS Code open source, licenza MIT).
Pronto all'uso per gli studenti: Java come in Eclipse, C con gcc e clangd già inclusi, PHP con anteprima dal vivo,
HTML/CSS/JavaScript, SQL e SQLite, senza dover installare nulla a parte.

Sviluppato da **Matteo** ([xMatte08](https://github.com/xMatte08)).

## Cosa contiene

- **Java come in Eclipse:** procedure guidate per nuovo progetto, package, classe, interfaccia, enum e record.
- **Run in alto a destra** per C, Java, JavaScript, PHP e SQL.
- **C senza internet:** gcc portatile ([w64devkit](https://github.com/skeeto/w64devkit)), clangd e clang-format di LLVM.
- **Live PHP:** apre la pagina PHP sul server della scuola e la ricarica a ogni salvataggio.
- **Niente Marketplace per gli studenti:** le estensioni sono integrate e una regola di sistema impedisce di installarne altre.
- **Impostazioni didattiche** già pronte: niente suggerimenti di intelligenza artificiale, niente telemetria.

## Struttura

| Percorso | Cosa fa |
|---|---|
| `build.ps1` | Scarica VSCodium, gli strumenti e le estensioni da Open VSX e crea la versione portatile in `build\` |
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

L'installer finito è in `build\`. Per installarlo su molti PC senza domande:
`ScarpaStudioCode-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART`.

## Licenze

Il codice di questo repository è sotto licenza MIT (vedi `LICENSE`).
VSCodium, le estensioni e gli strumenti inclusi nella build hanno ciascuno la propria licenza
e vengono scaricati dai loro autori durante la build. Il font Montserrat in `logo\font\` è sotto
SIL Open Font License (`logo\font\OFL.txt`).
