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
$ESTENSIONI = @(
    "formulahendry.code-runner",          # Run in alto a destra: C, Java, JS, PHP, SQL
    "ritwickdey.LiveServer",              # anteprima pagine web
    "typefox.open-collaboration-tools",   # più persone sullo stesso progetto
    "tomoki1207.pdf",                     # dispense PDF nell'editor
    "cweijan.vscode-office",               # leggere Word, Excel, PowerPoint, immagini, zip
    "GrapeCity.gc-excelviewer",            # modificare i fogli Excel (.xlsx)
    "alexcvzz.vscode-sqlite",             # database SQLite
    "mechatroner.rainbow-csv",
    "usernamehw.errorlens",
    "aaron-bond.better-comments",
    "formulahendry.auto-rename-tag",
    "formulahendry.auto-close-tag",       # chiude i tag anche in PHP e XML
    "naumovs.color-highlight",
    "esbenp.prettier-vscode",
    "xaver.clang-format",
    "redhat.java",                        # suggerimenti ed errori Java (come Eclipse)
    "vscjava.vscode-java-dependency",     # progetti Java come in Eclipse: crea progetto, vista Java Projects
    "vscjava.vscode-java-debug",          # debug Java con i punti di interruzione
    "llvm-vs-code-extensions.vscode-clangd", # suggerimenti ed errori C
    "PKief.material-icon-theme"
)

# ---------- 2. scarica VSCodium e rcedit ----------
New-Item -ItemType Directory -Force $Uscita | Out-Null
$dest = Join-Path $Uscita $NOME
if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
$h = @{ "User-Agent" = "scarpastudiocode-build" }
$rel = Invoke-RestMethod "https://api.github.com/repos/VSCodium/vscodium/releases/latest" -Headers $h
$asset = $rel.assets | Where-Object { $_.name -match '^VSCodium-win32-x64-[\d.]+\.zip$' } | Select-Object -First 1
Write-Host "Scarico $($asset.name)..."
$zip = Join-Path $Uscita $asset.name
if (-not (Test-Path $zip)) { Invoke-WebRequest $asset.browser_download_url -OutFile $zip -Headers $h }
Expand-Archive $zip $dest
$rcedit = Join-Path $Uscita "rcedit-x64.exe"
if (-not (Test-Path $rcedit)) {
    Invoke-WebRequest "https://github.com/electron/rcedit/releases/latest/download/rcedit-x64.exe" -OutFile $rcedit -Headers $h
}

# gcc portatile per il Run del C e per clangd (w64devkit, dominio pubblico)
$wr = Invoke-RestMethod "https://api.github.com/repos/skeeto/w64devkit/releases/latest" -Headers $h
$wa = $wr.assets | Where-Object { $_.name -match '^w64devkit-x64-[\d.]+\.7z\.exe$' } | Select-Object -First 1
$sfx = Join-Path $Uscita $wa.name
if (-not (Test-Path $sfx)) { Invoke-WebRequest $wa.browser_download_url -OutFile $sfx -Headers $h }
$tools = Join-Path $dest "tools"
New-Item -ItemType Directory -Force $tools | Out-Null
Start-Process $sfx -ArgumentList "-o`"$tools`"", "-y" -Wait -NoNewWindow
Copy-Item -Recurse (Join-Path $PSScriptRoot "tools-scarpa") (Join-Path $tools "scarpa")   # javac con i colori
# clangd (suggerimenti ed errori del C) e clang-format (formattazione del C), versioni ufficiali LLVM:
# così il C funziona anche senza internet, senza che l'estensione chieda di scaricarli.
$cr = Invoke-RestMethod "https://api.github.com/repos/clangd/clangd/releases/latest" -Headers $h
$ca = $cr.assets | Where-Object { $_.name -match '^clangd-windows-[\d.]+\.zip$' } | Select-Object -First 1
$cz = Join-Path $Uscita $ca.name
if (-not (Test-Path $cz)) { Invoke-WebRequest $ca.browser_download_url -OutFile $cz -Headers $h }
$ct = Join-Path $Uscita "clangd-estratto"; Remove-Item -Recurse -Force $ct -ErrorAction SilentlyContinue
Expand-Archive $cz $ct
$llvm = Join-Path $tools "llvm"
Copy-Item (Get-ChildItem $ct -Directory | Select-Object -First 1).FullName $llvm -Recurse
Remove-Item -Recurse -Force $ct
$fw = Join-Path $Uscita "clang-format-wheel"; Remove-Item -Recurse -Force $fw -ErrorAction SilentlyContinue
python -m pip download clang-format --no-deps --only-binary=:all: --platform win_amd64 -d $fw | Out-Null
$whl = Get-ChildItem $fw -Filter *.whl | Select-Object -First 1
Copy-Item $whl.FullName (Join-Path $fw "w.zip"); Expand-Archive (Join-Path $fw "w.zip") (Join-Path $fw "x")
Copy-Item (Get-ChildItem (Join-Path $fw "x") -Recurse -Filter clang-format.exe | Select-Object -First 1).FullName (Join-Path $llvm "bin")
Remove-Item -Recurse -Force $fw
# ---------- 3. modalità portatile ed estensioni (prima di togliere il Marketplace) ----------
$utente = Join-Path $dest "data\user-data\User"
New-Item -ItemType Directory -Force $utente | Out-Null
$cli = Join-Path $dest "bin\codium.cmd"
$mancate = @()
foreach ($e in $ESTENSIONI) {
    Write-Host "Installo $e..."
    $ErrorActionPreference = "Continue"     # gli avvisi di Node su stderr non devono fermare tutto
    & $cli --install-extension $e --force 2>$null | Out-Host
    $ErrorActionPreference = "Stop"
    if ($LASTEXITCODE -ne 0) { $mancate += $e }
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
    --set-version-string CompanyName "ScarpaStudio" --set-version-string OriginalFilename "$NOME.exe"

# ---------- 8. pacchetto ----------
$finale = Join-Path $Uscita "$NOME-win32-x64.zip"
if (Test-Path $finale) { Remove-Item $finale }
Compress-Archive (Join-Path $dest "*") $finale

Write-Host "`nFatto: $finale" -ForegroundColor Green
if ($mancate) { Write-Host "Estensioni non installate (non trovate su Open VSX): $($mancate -join ', ')" -ForegroundColor Yellow }
