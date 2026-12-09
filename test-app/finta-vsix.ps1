# Crea una finta estensione .vsix (come quella che potrebbe scaricare uno studente) in %TEMP%\finta.vsix
$cartella = Join-Path $env:TEMP "finta-vsix"
if (Test-Path $cartella) { Remove-Item -Recurse -Force $cartella }
New-Item -ItemType Directory -Force (Join-Path $cartella "extension") | Out-Null
$enc = New-Object System.Text.UTF8Encoding $false
[IO.File]::WriteAllText((Join-Path $cartella "extension\package.json"), '{"name":"finta","publisher":"studente","version":"1.0.0","engines":{"vscode":"^1.80.0"}}', $enc)
[IO.File]::WriteAllText((Join-Path $cartella "extension.vsixmanifest"), '<?xml version="1.0" encoding="utf-8"?><PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011"><Metadata><Identity Language="en-US" Id="finta" Version="1.0.0" Publisher="studente"/><DisplayName>finta</DisplayName><Description>prova</Description></Metadata><Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation><Dependencies/><Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/></Assets></PackageManifest>', $enc)
[IO.File]::WriteAllText((Join-Path $cartella "[Content_Types].xml"), '<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension=".json" ContentType="application/json"/><Default Extension=".vsixmanifest" ContentType="text/xml"/></Types>', $enc)
$zip = Join-Path $env:TEMP "finta.zip"; $vsix = Join-Path $env:TEMP "finta.vsix"
Push-Location $cartella
tar -a -cf $zip "[Content_Types].xml" extension.vsixmanifest extension
Pop-Location
Move-Item $zip $vsix -Force
Write-Host "pronta: $vsix"
