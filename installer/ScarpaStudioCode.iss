; Installer di ScarpaStudioCode (Inno Setup 6).
; Si compila con:  ISCC.exe ScarpaStudioCode.iss      (/DPROVA = variante senza amministratore, solo per i test)
; Installazione per TUTTI gli utenti del PC: va in Programmi con l'amministratore, icone nel menu Start e sul
; desktop comuni. Ogni utente Windows ha poi le sue preferenze in %APPDATA%\ScarpaStudioCode.
; Installazione silenziosa per i tecnici (anche su molti PC):  ScarpaStudioCode-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART
; Prende i file da ..\build\installer\ScarpaStudioCode (preparati da prepara-installer.ps1).

#define Nome "ScarpaStudioCode"
#define Versione GetVersionNumbersString("..\build\installer\ScarpaStudioCode\ScarpaStudioCode.exe")
#define Sorgente "..\build\installer\ScarpaStudioCode"

[Setup]
AppId={{6E2C9B7A-3F4D-4C1B-9A55-5C0A1E2B7D31}
AppName={#Nome}
AppVersion={#Versione}
AppVerName={#Nome} {#Versione}
AppPublisher=Matteo (xMatte08)
#ifdef PROVA
DefaultDirName={localappdata}\{#Nome}-prova
OutputBaseFilename={#Nome}-Setup-PROVA
#else
DefaultDirName={autopf}\{#Nome}
#endif
DefaultGroupName={#Nome}
DisableProgramGroupPage=yes
#ifdef PROVA
PrivilegesRequired=lowest
#else
PrivilegesRequired=admin
#endif
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\build
#ifndef PROVA
OutputBaseFilename={#Nome}-Setup
#endif
SetupIconFile=..\logo\icona.ico
UninstallDisplayIcon={app}\{#Nome}.exe
Compression=lzma2/max
SolidCompression=yes
LZMANumBlockThreads=4
WizardStyle=modern
WizardImageFile=wizard-grande.bmp
WizardSmallImageFile=wizard-piccola.bmp
CloseApplications=yes
RestartApplications=no
ShowLanguageDialog=no

[Languages]
Name: "it"; MessagesFile: "compiler:Languages\Italian.isl"

[Tasks]
Name: "desktop"; Description: "Crea un'icona sul desktop"; GroupDescription: "Icone:"
Name: "apriCon"; Description: "Aggiungi «Apri con {#Nome}» al menu del tasto destro su file e cartelle"; GroupDescription: "Integrazione con Windows:"

[InstallDelete]
; aggiornamento pulito: via le estensioni della versione precedente (anche quelle con un numero di versione diverso)
Type: filesandordirs; Name: "{app}\resources\app\extensions"

[UninstallDelete]
; file creati dopo l'installazione: la cache che il programma si fa all'avvio
Type: filesandordirs; Name: "{app}\resources\app\node-compile-cache"
Type: dirifempty; Name: "{app}"

[Files]
Source: "{#Sorgente}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#Nome}"; Filename: "{app}\{#Nome}.exe"
Name: "{group}\Disinstalla {#Nome}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#Nome}"; Filename: "{app}\{#Nome}.exe"; Tasks: desktop

[Registry]
Root: HKA; Subkey: "Software\Classes\*\shell\{#Nome}"; ValueType: string; ValueName: ""; ValueData: "Apri con {#Nome}"; Tasks: apriCon; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\*\shell\{#Nome}"; ValueType: string; ValueName: "Icon"; ValueData: "{app}\{#Nome}.exe"; Tasks: apriCon
Root: HKA; Subkey: "Software\Classes\*\shell\{#Nome}\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#Nome}.exe"" ""%1"""; Tasks: apriCon
Root: HKA; Subkey: "Software\Classes\Directory\shell\{#Nome}"; ValueType: string; ValueName: ""; ValueData: "Apri con {#Nome}"; Tasks: apriCon; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\Directory\shell\{#Nome}"; ValueType: string; ValueName: "Icon"; ValueData: "{app}\{#Nome}.exe"; Tasks: apriCon
Root: HKA; Subkey: "Software\Classes\Directory\shell\{#Nome}\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#Nome}.exe"" ""%V"""; Tasks: apriCon
Root: HKA; Subkey: "Software\Classes\Directory\Background\shell\{#Nome}"; ValueType: string; ValueName: ""; ValueData: "Apri con {#Nome}"; Tasks: apriCon; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\Directory\Background\shell\{#Nome}"; ValueType: string; ValueName: "Icon"; ValueData: "{app}\{#Nome}.exe"; Tasks: apriCon
Root: HKA; Subkey: "Software\Classes\Directory\Background\shell\{#Nome}\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#Nome}.exe"" ""%V"""; Tasks: apriCon

; Regola di sistema: nessuna estensione installabile (né da dentro il programma né a mano con un .vsix).
; Quelle di ScarpaStudioCode sono integrate e non toccate dalla regola: per aggiungerne si aggiorna il programma.
; VSCodium la legge da Software\Policies\VSCodium\<nome> (createWatcher("VSCodium", win32RegValueName));
; la variante Microsoft\<nome> è per sicurezza. Con l'amministratore va in HKLM = per tutto il PC, e gli studenti non la toccano.
Root: HKA; Subkey: "Software\Policies\VSCodium\{#Nome}"; ValueType: string; ValueName: "AllowedExtensions"; ValueData: "{{""*"": false}"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Policies\Microsoft\{#Nome}"; ValueType: string; ValueName: "AllowedExtensions"; ValueData: "{{""*"": false}"; Flags: uninsdeletekey

[Run]
Filename: "{app}\{#Nome}.exe"; Description: "Avvia {#Nome}"; Flags: nowait postinstall skipifsilent unchecked
