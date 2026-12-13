# Le voci "Nuovo" dell'estensione Microsoft (Project Manager for Java) aprono le procedure guidate di ScarpaStudioCode.
param([string]$Estensioni)
$enc = New-Object System.Text.UTF8Encoding $false
$jd = Get-ChildItem $Estensioni -Directory | Where-Object Name -like "vscjava.vscode-java-dependency*" | Select-Object -First 1
if (-not $jd) { throw "Project Manager for Java non trovato" }
$mappa = @{
    "java.view.package.newJavaClass" = "scarpa.nuovaClasse"; "java.view.menus.file.newJavaClass" = "scarpa.nuovaClasse"
    "java.view.package.newJavaAbstractClass" = "scarpa.nuovaClasseAstratta"; "java.view.package.newJavaInterface" = "scarpa.nuovaInterfaccia"
    "java.view.package.newJavaEnum" = "scarpa.nuovoEnum"; "java.view.package.newJavaRecord" = "scarpa.nuovoRecord"
    "java.view.package.newPackage" = "scarpa.nuovoPackage"; "java.view.fileExplorer.newPackage" = "scarpa.nuovoPackage"
    "_java.project.create.from.menus.file" = "scarpa.nuovoProgetto"; "_java.project.create.from.fileexplorer.menu" = "scarpa.nuovoProgetto"
    "_java.project.create.from.javaprojectexplorer" = "scarpa.nuovoProgetto"
}
$f = Join-Path $jd.FullName "package.json"
$p = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json
$trovati = @{}
foreach ($menu in $p.contributes.menus.PSObject.Properties) {
    if ($menu.Name -eq "commandPalette") { continue }
    foreach ($voce in $menu.Value) { if ($voce.command -and $mappa.ContainsKey($voce.command)) { $trovati[$voce.command] = 1; $voce.command = $mappa[$voce.command] } }
}
# usa comandi interni dell'estensione Microsoft: se una versione nuova li cambia, la build si ferma qui invece di uscire a metà
$spariti = $mappa.Keys | Where-Object { -not $trovati.ContainsKey($_) }
if ($spariti) { throw "Project Manager for Java $($jd.Name): comandi non trovati, aggiornare patch-java-menu.ps1: $($spariti -join ', ')" }
# nel menu dell'Explorer c'è il nostro "Nuovo ▸" in cima: via i doppioni di Microsoft
$p.contributes.menus."explorer/context" = @($p.contributes.menus."explorer/context" | Where-Object {
    -not ($_.submenu -eq "javaProject.newJavaFile" -or $_.command -in @("scarpa.nuovoPackage", "scarpa.nuovoProgetto")) })# il comando di Microsoft per creare progetti non compare in F1
if (-not ($p.contributes.menus.commandPalette | Where-Object { $_.command -eq "java.project.create" -and $_.when -eq "false" })) {
    $p.contributes.menus.commandPalette += [pscustomobject]@{ command = "java.project.create"; when = "false" }
}
[IO.File]::WriteAllText($f, ($p | ConvertTo-Json -Depth 50), $enc)
# pulsanti "Create Java Project" nelle pagine di benvenuto
Get-ChildItem $jd.FullName -Filter "package.nls*.json" | ForEach-Object {
    [IO.File]::WriteAllText($_.FullName, [regex]::Replace([IO.File]::ReadAllText($_.FullName), 'command:_java\.project\.create\.from\.[a-z.]+', 'command:scarpa.nuovoProgetto'), $enc)
}
Write-Host "menu Java reindirizzati"
