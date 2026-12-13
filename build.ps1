# ScarpaStudioCode: build per Windows x64 partendo da VSCodium (VS Code open source, licenza MIT).
# Uso, da PowerShell:   powershell -ExecutionPolicy Bypass -File build.ps1
# Risultato: build\ScarpaStudioCode\ (portatile) e build\ScarpaStudioCode-win32-x64.zip
# Facoltativo: un file icona.ico accanto a questo script; se manca ne disegna una.

param(
    [string]$Uscita = (Join-Path $PSScriptRoot "build"),
    [string]$Icona  = (Join-Path $PSScriptRoot "logo\icona.ico")
)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$utf8 = New-Object System.Text.UTF8Encoding $false
function Scrivi($file, $testo) { [IO.File]::WriteAllText($file, $testo, $utf8) }

$NOME = "ScarpaStudioCode"
# Versioni fisse con checksum: due build fatte in giorni diversi sono uguali (vedi versioni.json)
$V = Get-Content (Join-Path $PSScriptRoot "versioni.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$cache = Join-Path $Uscita "download"
New-Item -ItemType Directory -Force $cache | Out-Null
# scarica una volta sola e controlla lo SHA-256: se non coincide la build si ferma
function Scarica($voce) {
    $f = Join-Path $cache ([IO.Path]::GetFileName(([uri]$voce.url).AbsolutePath))
    if (-not (Test-Path $f)) { Write-Host "Scarico $([IO.Path]::GetFileName($f))..."; Invoke-WebRequest $voce.url -OutFile $f -Headers @{ "User-Agent" = "scarpastudiocode-build" } }
    $hash = (Get-FileHash $f -Algorithm SHA256).Hash.ToLower()
    if ($hash -ne $voce.sha256.ToLower()) { Remove-Item $f; throw "Checksum sbagliato per $($voce.url): $hash" }
    return $f
}

# ---------- 2. scarica VSCodium e gli strumenti ----------
$S = $V.strumenti
New-Item -ItemType Directory -Force $Uscita | Out-Null
$dest = Join-Path $Uscita $NOME
if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
Expand-Archive (Scarica $S.vscodium) $dest
$rcedit = Scarica $S.rcedit

# gcc portatile per il Run del C e per clangd (w64devkit, dominio pubblico)
$tools = Join-Path $dest "tools"
New-Item -ItemType Directory -Force $tools | Out-Null
Start-Process (Scarica $S.w64devkit) -ArgumentList "-o`"$tools`"", "-y" -Wait -NoNewWindow
Copy-Item -Recurse (Join-Path $PSScriptRoot "tools-scarpa") (Join-Path $tools "scarpa")   # javac con i colori
# clangd (suggerimenti ed errori del C) e clang-format (formattazione del C), versioni ufficiali LLVM:
# così il C funziona anche senza internet, senza che l'estensione chieda di scaricarli.
$ct = Join-Path $Uscita "clangd-estratto"; Remove-Item -Recurse -Force $ct -ErrorAction SilentlyContinue
Expand-Archive (Scarica $S.clangd) $ct
$llvm = Join-Path $tools "llvm"
Copy-Item (Get-ChildItem $ct -Directory | Select-Object -First 1).FullName $llvm -Recurse
Remove-Item -Recurse -Force $ct
$fw = Join-Path $Uscita "clang-format-wheel"; Remove-Item -Recurse -Force $fw -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $fw | Out-Null
Copy-Item (Scarica $S."clang-format") (Join-Path $fw "w.zip"); Expand-Archive (Join-Path $fw "w.zip") (Join-Path $fw "x")
Copy-Item (Get-ChildItem (Join-Path $fw "x") -Recurse -Filter clang-format.exe | Select-Object -First 1).FullName (Join-Path $llvm "bin")
Remove-Item -Recurse -Force $fw
# sqlite3 (Run dei file .sql), PHP (Run dei file .php) e Node (Run dei file .js): inclusi, un PC pulito non li ha
$sq = Join-Path $tools "sqlite"; Expand-Archive (Scarica $S.sqlite) $sq
$php = Join-Path $tools "php"; Expand-Archive (Scarica $S.php) $php
# php.ini con le estensioni per gli esercizi: database (MySQL della scuola e SQLite) e stringhe con gli accenti.
# extension_dir "ext" è relativo ma funziona da qualunque cartella: Windows cerca le DLL anche accanto a php.exe.
$ini = [IO.File]::ReadAllText((Join-Path $php "php.ini-development"))
foreach ($riga in 'extension_dir = "ext"', "extension=mbstring", "extension=mysqli", "extension=pdo_mysql", "extension=pdo_sqlite", "extension=sqlite3") {
    $r = "(?m)^;" + [regex]::Escape($riga) + "\s*$"
    if ($ini -notmatch $r) { throw "php.ini: non trovo la riga «;$riga» da attivare (cambiata la versione di PHP?)" }
    $ini = [regex]::Replace($ini, $r, $riga)
}
Scrivi (Join-Path $php "php.ini") $ini
# PHP è compilato con Visual C++ 2022: le sue due librerie accanto a php.exe (ridistribuibili), per i PC senza il pacchetto VC++
# Si prendono dal PC che fa la build: devono essere almeno la 14.40 (Visual Studio 2022 17.10), se no PHP 8.4 non parte
# sui PC che non le hanno. La versione finisce nel registro della build, così si sa cosa c'è nel pacchetto.
foreach ($dll in "vcruntime140.dll", "vcruntime140_1.dll") {
    $sys = Join-Path $env:WINDIR "System32\$dll"
    $vi = (Get-Item $sys).VersionInfo
    if ($vi.FileMajorPart -ne 14 -or $vi.FileMinorPart -lt 40) { throw "$dll di questo PC è la $($vi.FileVersion): serve almeno la 14.40 (installare il pacchetto Visual C++ 2015-2022 aggiornato)" }
    Write-Host "$dll $($vi.FileVersion)"
    if (-not (Test-Path (Join-Path $php $dll))) { Copy-Item $sys $php }
}
$nz = Join-Path $Uscita "node-estratto"; Remove-Item -Recurse -Force $nz -ErrorAction SilentlyContinue
Expand-Archive (Scarica $S.node) $nz
Move-Item (Get-ChildItem $nz -Directory | Select-Object -First 1).FullName (Join-Path $tools "node")
Remove-Item -Recurse -Force $nz
# ---------- 3. modalità portatile ed estensioni (prima di togliere il Marketplace) ----------
$utente = Join-Path $dest "data\user-data\User"
New-Item -ItemType Directory -Force $utente | Out-Null
$cli = Join-Path $dest "bin\codium.cmd"
$mancate = @()
Add-Type -AssemblyName System.IO.Compression.FileSystem   # per leggere il manifesto dentro i .vsix
foreach ($e in $V.estensioni) {
    Write-Host "Installo $($e.id) $($e.versione)..."
    $vsix = Scarica $e
    # niente versioni di anteprima: sono quelle che Open VSX dà come "latest" anche se non sono stabili
    $z = [IO.Compression.ZipFile]::OpenRead($vsix)
    try { $man = (New-Object IO.StreamReader ($z.GetEntry("extension.vsixmanifest").Open())).ReadToEnd() } finally { $z.Dispose() }
    if ($man -match 'Microsoft\.VisualStudio\.Code\.PreRelease"\s+Value="true"') { throw "$($e.id) $($e.versione) è una versione di anteprima: in versioni.json va messa l'ultima stabile" }
    $ErrorActionPreference = "Continue"     # gli avvisi di Node su stderr non devono fermare tutto
    & $cli --install-extension $vsix --force 2>$null | Out-Host
    $ErrorActionPreference = "Stop"
    if ($LASTEXITCODE -ne 0) { $mancate += $e.id }
}

# ---------- 4. impostazioni didattiche ----------
Scrivi (Join-Path $utente "settings.json") @'
{
  "editor.quickSuggestions": { "other": "on", "comments": "off", "strings": "off" },
  "editor.suggestOnTriggerCharacters": true,
  "editor.wordBasedSuggestions": "allDocuments",
  "editor.acceptSuggestionOnEnter": "on",
  "editor.parameterHints.enabled": true,
  "editor.inlineSuggest.enabled": false,
  "editor.snippetSuggestions": "inline",
  "editor.tabCompletion": "off",
  "editor.autoIndentOnPaste": true,
  "html.autoClosingTags": true,
  "auto-close-tag.activationOnLanguage": ["php", "xml"],
  "editor.autoClosingBrackets": "always",
  "editor.autoClosingQuotes": "always",
  "editor.linkedEditing": true,
  "editor.bracketPairColorization.enabled": true,
  "editor.guides.bracketPairs": true,
  "emmet.showExpandedAbbreviation": "never",
  "emmet.triggerExpansionOnTab": false,
  "chat.disableAIFeatures": true,
  "clangd.arguments": ["--query-driver=**/*gcc*.exe"],
  "clangd.fallbackFlags": ["--target=x86_64-w64-mingw32"],
  "clangd.checkUpdates": false,
  "clangd.detectExtensionConflicts": false,
  "php.validate.enable": false,
  "redhat.telemetry.enabled": false,
  "code-runner.enableAppInsights": false,
  "vscode-office.enableTelemetry": false,

  "extensions.ignoreRecommendations": true,
  "extensions.autoUpdate": false,
  "extensions.autoCheckUpdates": false,
  "update.mode": "none",
  "telemetry.telemetryLevel": "off",

  "workbench.colorTheme": "Dark Modern",
  "workbench.iconTheme": "material-icon-theme",
  "workbench.welcomePage.walkthroughs.openOnInstall": false,
  "files.associations": { "*.xsd": "xml" },
  "workbench.editorAssociations": {
    "*.docx": "cweijan.officeViewer", "*.dotx": "cweijan.officeViewer", "*.pptx": "cweijan.officeViewer", "*.pptm": "cweijan.officeViewer",
    "*.xls": "cweijan.officeViewer", "*.ods": "cweijan.officeViewer",
    "*.xlsx": "gc-excelviewer-excel-editor", "*.xlsm": "gc-excelviewer-excel-editor",
    "*.pdf": "pdf.preview",
    "*.md": "default", "*.markdown": "default", "*.csv": "default", "*.tsv": "default", "*.svg": "default"
  },
  "terminal.integrated.defaultProfile.windows": "Command Prompt",
  "security.workspace.trust.enabled": false,
  "terminal.integrated.enablePersistentSessions": false,
  "terminal.integrated.commandsToSkipShell": ["scarpa.socketAvvia", "scarpa.socketFerma"],

  "code-runner.showRunIconInEditorTitleMenu": true,
  "code-runner.runInTerminal": true,
  "code-runner.saveFileBeforeRun": true,
  "code-runner.executorMap": {
    "c": "cd $dir && gcc -fdiagnostics-color=always $fileName -o $fileNameWithoutExt && $dir$fileNameWithoutExt",
    "java": "java-esegui $fullFileName",
    "javascript": "node $fullFileName",
    "php": "php $fullFileName",
    "sql": "cd $dir && sqlite3 -header -column database.db < $fileName"
  },

  "[html]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "[css]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "[javascript]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "[c]": { "editor.defaultFormatter": "xaver.clang-format" }
}
'@
Scrivi (Join-Path $utente "keybindings.json") @'
[
  { "key": "ctrl+shift+x", "command": "-workbench.view.extensions" }
]
'@

# ---------- 5. estensione di ScarpaStudioCode (integrata, non disinstallabile) ----------
$prof = Join-Path $dest "resources\app\extensions\scarpa-prof"
Copy-Item -Recurse (Join-Path $PSScriptRoot "scarpa-prof") $prof

# le voci "Nuovo" e "Create Java Project" dell'estensione Microsoft aprono le procedure guidate tipo Eclipse
& (Join-Path $PSScriptRoot "patch-java-menu.ps1") -Estensioni (Join-Path $dest "data\extensions")
# "VSCodium" nei testi dell'interfaccia diventa "ScarpaStudioCode"
Get-ChildItem (Join-Path $dest "resources\app\extensions") -Recurse -Filter "package.nls*.json" | ForEach-Object {
    $x = [IO.File]::ReadAllText($_.FullName); if ($x.Contains("VSCodium")) { Scrivi $_.FullName $x.Replace("VSCodium", $NOME) }
}
Get-ChildItem (Join-Path $dest "resources\app\out") -Filter "nls.*.json" | ForEach-Object {
    $x = [IO.File]::ReadAllText($_.FullName); if ($x.Contains("VSCodium")) { Scrivi $_.FullName $x.Replace("VSCodium", $NOME) }
}
# ---------- 6. nome e Marketplace in product.json ----------
$pj = Join-Path $dest "resources\app\product.json"
$p = Get-Content $pj -Raw -Encoding UTF8 | ConvertFrom-Json
$campi = @{
    nameShort = $NOME; nameLong = $NOME; applicationName = "scarpastudiocode"
    dataFolderName = ".scarpastudiocode"; win32DirName = $NOME; win32NameVersion = $NOME
    win32RegValueName = $NOME; win32MutexName = "scarpastudiocode"; win32AppUserModelId = "Scarpa.ScarpaStudioCode"
    win32ShellNameShort = $NOME; urlProtocol = "scarpastudiocode"
}
foreach ($k in $campi.Keys) { $p | Add-Member -NotePropertyName $k -NotePropertyValue $campi[$k] -Force }
$p.PSObject.Properties.Remove("extensionsGallery")       # niente Marketplace per gli studenti
$p.PSObject.Properties.Remove("extensionRecommendations")
Scrivi $pj ($p | ConvertTo-Json -Depth 50)

# ---------- 7. eseguibile, comando e icona ----------
Rename-Item (Join-Path $dest "VSCodium.exe") "$NOME.exe"
$cmd = (Get-Content $cli -Raw) -replace 'VSCodium\.exe', "$NOME.exe"
Scrivi (Join-Path $dest "bin\scarpastudiocode.cmd") $cmd
Remove-Item $cli

if (-not (Test-Path $Icona)) {
    Add-Type -AssemblyName System.Drawing
    $bmp = New-Object Drawing.Bitmap 256, 256
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = "AntiAlias"; $g.TextRenderingHint = "AntiAliasGridFit"
    $r = 48; $gp = New-Object Drawing.Drawing2D.GraphicsPath
    $gp.AddArc(8, 8, $r, $r, 180, 90); $gp.AddArc(248 - $r, 8, $r, $r, 270, 90)
    $gp.AddArc(248 - $r, 248 - $r, $r, $r, 0, 90); $gp.AddArc(8, 248 - $r, $r, $r, 90, 90); $gp.CloseFigure()
    $g.FillPath((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(31, 111, 235))), $gp)
    $f = New-Object Drawing.Font "Segoe UI", 96, ([Drawing.FontStyle]::Bold), ([Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object Drawing.StringFormat; $sf.Alignment = "Center"; $sf.LineAlignment = "Center"
    $g.DrawString("SS", $f, [Drawing.Brushes]::White, (New-Object Drawing.RectangleF 0, 0, 256, 256), $sf)
    $ms = New-Object IO.MemoryStream; $bmp.Save($ms, [Drawing.Imaging.ImageFormat]::Png); $png = $ms.ToArray()
    $ico = New-Object IO.MemoryStream; $w = New-Object IO.BinaryWriter $ico
    $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]1)                     # intestazione ICO
    $w.Write([byte]0); $w.Write([byte]0); $w.Write([byte]0); $w.Write([byte]0)        # 256x256
    $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$png.Length); $w.Write([uint32]22)
    $w.Write($png); $w.Flush()
    $Icona = Join-Path $Uscita "icona.ico"; [IO.File]::WriteAllBytes($Icona, $ico.ToArray())
}
Copy-Item $Icona (Join-Path $dest "resources\app\resources\win32\code.ico") -Force
$esteso = Join-Path $PSScriptRoot "logo\logo-esteso.svg"
if (Test-Path $esteso) { python -I (Join-Path $PSScriptRoot "logo\applica.py") $esteso (Join-Path $dest "resources\app\out\media") }
# logo nella pagina Welcome al posto del nome scritto
[IO.File]::AppendAllText((Join-Path $dest "resources\app\out\vs\workbench\workbench.desktop.main.css"), [IO.File]::ReadAllText((Join-Path $PSScriptRoot "logo\benvenuto.css")))
# il CSS è cambiato: aggiorno il suo checksum in product.json, se no l'app dice "installazione danneggiata"
$css = Join-Path $dest "resources\app\out\vs\workbench\workbench.desktop.main.css"
$hcss = [Convert]::ToBase64String([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($css))).TrimEnd('=')
$pjf = Join-Path $dest "resources\app\product.json"
Scrivi $pjf ([regex]::Replace([IO.File]::ReadAllText($pjf), '("vs/workbench/workbench\.desktop\.main\.css"\s*:\s*")[^"]*(")', "`${1}$hcss`${2}"))
# marchio anche nella barra del titolo e nelle tessere del menu Start
Copy-Item (Join-Path $PSScriptRoot "logo\icona.svg") (Join-Path $dest "resources\app\out\media\code-icon.svg") -Force
foreach ($n in 150, 70) {
    python -I -c "from PIL import Image; Image.open(r'$PSScriptRoot\logo\icona-1024.png').convert('RGBA').resize(($n,$n), Image.LANCZOS).save(r'$dest\resources\app\resources\win32\code_$($n)x$($n).png')"
}
& $rcedit (Join-Path $dest "$NOME.exe") --set-icon $Icona `
    --set-version-string ProductName $NOME --set-version-string FileDescription $NOME `
    --set-version-string CompanyName "ScarpaStudio" --set-version-string OriginalFilename "$NOME.exe" `
    --set-file-version $V.versione --set-product-version $V.versione   # la versione di ScarpaStudioCode (anche dell'installer)

# ---------- 8. pacchetto ----------
$finale = Join-Path $Uscita "$NOME-win32-x64.zip"
if (Test-Path $finale) { Remove-Item $finale }
# Compress-Archive di PowerShell 5.1 con ~2 GB e 25.000 file fallisce a caso (OutOfMemory) e lascia uno zip troncato:
# ZipFile scrive un file alla volta e, se si ferma, lancia un'eccezione che ferma la build.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($dest, $finale, [IO.Compression.CompressionLevel]::Optimal, $false)
# Lo zip deve contenere tutti i file della cartella, con le stesse dimensioni: uno zip a metà non deve sembrare finito.
$fileCartella = @(Get-ChildItem $dest -Recurse -File -Force)
$zip = [IO.Compression.ZipFile]::OpenRead($finale)
try {
    $voci = @($zip.Entries | Where-Object { -not ($_.FullName.EndsWith("/") -or $_.FullName.EndsWith("\")) })   # le cartelle vuote non contano
    $byteZip = ($voci | Measure-Object Length -Sum).Sum
} finally { $zip.Dispose() }
$byteCartella = ($fileCartella | Measure-Object Length -Sum).Sum
if ($voci.Count -ne $fileCartella.Count -or $byteZip -ne $byteCartella) {
    Remove-Item $finale -ErrorAction SilentlyContinue
    throw "Zip incompleto: $($voci.Count) file su $($fileCartella.Count), $byteZip byte su $byteCartella"
}
Write-Host "Zip controllato: $($voci.Count) file, $([math]::Round($byteCartella / 1MB)) MB" -ForegroundColor Green

Write-Host "`nFatto: $finale" -ForegroundColor Green
if ($mancate) { throw "Estensioni non installate: $($mancate -join ', ')" }
